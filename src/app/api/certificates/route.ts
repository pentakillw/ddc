import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  computeSha256Hex,
  generateVerifyToken,
  type CanonicalCertificatePayload,
} from '@/lib/domain/crypto-cert';
import {
  buildImmutableRulesSnapshot,
  CRITERIA_SOURCE_LABEL,
  LEGAL_DISCLAIMER_TEXT,
  resolveConcreteCriteria,
  resolveSoilCriteria,
  type ProjectStandardRecord,
} from '@/lib/qc-engine';

const issueCertSchema = z.object({
  sample_id: z.string().uuid(),
  verdict: z.enum(['approved', 'approved_with_observations', 'rejected']),
  parent_certificate_id: z.string().uuid().optional().nullable(),
});

export async function POST(request: Request) {
  const auth = await requireTenantPermission('certificates', 'issue');
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = issueCertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de certificación inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const { sample_id, verdict, parent_certificate_id } = parsed.data;

  // Enforce paid subscription requirement: QR certificate issuance is disabled during the 7-day free trial
  // Founders (organization.is_founder or profile.is_founder) bypass subscription restrictions completely.
  const subReader = createSupabaseAdminClient() ?? supabase;
  const [{ data: latestSub }, { data: orgFounder }, { data: profileFounder }] = await Promise.all([
    subReader
      .from('subscriptions')
      .select('status, current_period_end')
      .eq('tenant_id', profile.tenant_id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    subReader
      .from('organizations')
      .select('is_founder')
      .eq('id', profile.tenant_id)
      .maybeSingle(),
    subReader
      .from('profiles')
      .select('is_founder')
      .eq('id', profile.id)
      .maybeSingle(),
  ]);

  const isFounder = Boolean(
    (orgFounder as { is_founder?: boolean } | null)?.is_founder ||
      (profileFounder as { is_founder?: boolean } | null)?.is_founder
  );

  if (!isFounder && (!latestSub || latestSub.status !== 'active')) {
    return NextResponse.json(
      {
        error:
          'La emisión de Certificados SHA-256 con QR no está disponible durante la prueba gratuita de 7 días. Activa un plan de pago dentro del sistema para emitir certificaciones oficiales.',
        code: 'TRIAL_QR_BLOCKED',
      },
      { status: 402 }
    );
  }

  const { data: sample } = await supabase
    .from('samples')
    .select('*, projects(name, location, target_fc_kg_cm2, min_compaction_pct), project_fronts(name)')
    .eq('id', sample_id)
    .single();

  if (!sample) {
    return NextResponse.json({ error: 'Muestreo no encontrado' }, { status: 404 });
  }

  if (sample.status !== 'pending_review' && !parent_certificate_id) {
    return NextResponse.json(
      {
        error:
          'Solo se puede emitir el certificado inicial cuando el muestreo está en "Pendiente de Revisión". Para enmiendas, selecciona una revisión trazable.',
      },
      { status: 409 }
    );
  }

  const [{ data: concreteRows }, { data: soilRows }, { data: existingCerts }, { data: projectStandardRow }] =
    await Promise.all([
      supabase
        .from('concrete_specimens')
        .select('*')
        .eq('sample_id', sample_id)
        .order('id', { ascending: true }),
      supabase
        .from('soil_tests')
        .select('*')
        .eq('sample_id', sample_id)
        .order('id', { ascending: true }),
      supabase
        .from('certificates')
        .select('id, version')
        .eq('sample_id', sample_id)
        .order('version', { ascending: false }),
      supabase
        .from('project_standards')
        .select(
          'id, tenant_id, project_id, standard_id, category, region, custom_reference_label, edition_year, unit_system, criteria_source, criteria_json, standards_catalog(code)'
        )
        .eq('project_id', sample.project_id)
        .eq('category', sample.type === 'soil' ? 'soil' : 'concrete')
        .maybeSingle(),
    ]);

  const latestCert = existingCerts?.[0] ?? null;
  const nextVersion = latestCert ? Number(latestCert.version) + 1 : 1;
  const verifyToken = generateVerifyToken();
  const certificateCode = `CERT-${sample.folio}-V${nextVersion}`;
  const issuedAt = new Date().toISOString();

  const proj = sample.projects as
    | { name?: string; target_fc_kg_cm2?: number; min_compaction_pct?: number }
    | Array<{ name?: string; target_fc_kg_cm2?: number; min_compaction_pct?: number }>
    | null
    | undefined;
  const projObj = Array.isArray(proj) ? proj[0] : proj;
  const front = sample.project_fronts as { name?: string } | Array<{ name?: string }> | null | undefined;
  const projectName = projObj?.name ?? 'Proyecto';
  const frontName = (Array.isArray(front) ? front[0]?.name : front?.name) ?? null;

  const concreteList = concreteRows ?? [];
  const soilList = soilRows ?? [];

  // Query linked evidence_attachments (inspection + related concrete/soil tests) for cryptographic traceability
  const linkedEntityIds = [
    sample.id,
    ...concreteList.map((r) => r.id),
    ...soilList.map((r) => r.id),
  ];

  const { data: evidenceRows } = await supabase
    .from('evidence_attachments')
    .select('id, entity_type, entity_id, sha256_hex, captured_at, lat, lng, accuracy_m, location_source')
    .eq('tenant_id', profile.tenant_id)
    .in('entity_id', linkedEntityIds)
    .order('id', { ascending: true });

  const evidenceHashes = (evidenceRows ?? []).map((ev) => ({
    id: ev.id,
    entity_type: ev.entity_type,
    entity_id: ev.entity_id,
    sha256_hex: ev.sha256_hex,
    captured_at: ev.captured_at,
    lat: ev.lat !== null ? Number(ev.lat) : null,
    lng: ev.lng !== null ? Number(ev.lng) : null,
    accuracy_m: ev.accuracy_m !== null ? Number(ev.accuracy_m) : null,
    location_source: ev.location_source,
  }));

  const results: Array<Record<string, unknown>> = [
    ...concreteList.map((r) => ({
      kind: 'concrete',
      id: r.id,
      specimen_code: r.specimen_code,
      age_days: r.age_days,
      target_fc_kg_cm2: r.target_fc_kg_cm2,
      result_fc_kg_cm2: r.result_fc_kg_cm2,
      result_pct_fc: r.result_pct_fc,
      pass: r.pass,
      preliminary_verdict: (r as Record<string, unknown>).preliminary_verdict ?? null,
      requires_human_review: Boolean((r as Record<string, unknown>).requires_human_review ?? false),
    })),
    ...soilList.map((r) => ({
      kind: 'soil',
      id: r.id,
      layer_name: r.layer_name,
      pvsm_lab_kg_m3: r.pvsm_lab_kg_m3,
      field_pvs_kg_m3: r.field_pvs_kg_m3,
      compaction_pct: r.compaction_pct,
      min_compaction_pct: r.min_compaction_pct,
      pass: r.pass,
      preliminary_verdict: (r as Record<string, unknown>).preliminary_verdict ?? null,
      requires_human_review: Boolean((r as Record<string, unknown>).requires_human_review ?? false),
    })),
  ];

  // Freeze rules_snapshot & computed_values immutably into the certificate SHA-256 payload
  const existingTestSnapshot =
    (concreteList.find((r) => (r as Record<string, unknown>).rules_snapshot)?.rules_snapshot as
      | Record<string, unknown>
      | undefined) ??
    (soilList.find((r) => (r as Record<string, unknown>).rules_snapshot)?.rules_snapshot as
      | Record<string, unknown>
      | undefined);

  let activeProjectStandard: Partial<ProjectStandardRecord> | null = null;
  if (projectStandardRow) {
    const cat = projectStandardRow.standards_catalog as
      | { code?: string }
      | Array<{ code?: string }>
      | null
      | undefined;
    activeProjectStandard = {
      ...projectStandardRow,
      standard_code:
        (Array.isArray(cat) ? cat[0]?.code : cat?.code) ??
        (sample.type === 'soil' ? 'CUSTOM-SOIL' : 'CUSTOM-CONCRETE'),
      criteria_json: (projectStandardRow.criteria_json ?? {}) as Record<string, unknown>,
    };
  }

  const frozenRulesSnapshot: Record<string, unknown> =
    existingTestSnapshot && Object.keys(existingTestSnapshot).length > 0
      ? existingTestSnapshot
      : (buildImmutableRulesSnapshot({
          projectStandard: activeProjectStandard,
          category: sample.type,
          criteria:
            sample.type === 'soil'
              ? resolveSoilCriteria({
                  min_compaction_pct: projObj?.min_compaction_pct ?? 95,
                  ...(activeProjectStandard?.criteria_json ?? {}),
                })
              : resolveConcreteCriteria({
                  target_fc_kg_cm2: projObj?.target_fc_kg_cm2 ?? 250,
                  ...(activeProjectStandard?.criteria_json ?? {}),
                }),
          frozenAtIso: issuedAt,
        }) as unknown as Record<string, unknown>);

  const frozenComputedValues: Record<string, unknown> = {
    total_tests: results.length,
    concrete: concreteList.map((r) => ({
      specimen_code: r.specimen_code,
      computed_values: (r as Record<string, unknown>).computed_values ?? {
        result_fc_kg_cm2: r.result_fc_kg_cm2,
        result_pct_fc: r.result_pct_fc,
        pass: r.pass,
      },
    })),
    soil: soilList.map((r) => ({
      layer_name: r.layer_name,
      computed_values: (r as Record<string, unknown>).computed_values ?? {
        compaction_pct: r.compaction_pct,
        min_compaction_pct: r.min_compaction_pct,
        pass: r.pass,
      },
    })),
  };

  const canonicalPayload: CanonicalCertificatePayload = {
    certificate_code: certificateCode,
    version: nextVersion,
    parent_certificate_id: parent_certificate_id ?? latestCert?.id ?? null,
    organization_id: profile.tenant_id,
    organization_name: profile.organization_name,
    project_id: sample.project_id,
    project_name: projectName,
    front_name: frontName,
    sample_id: sample.id,
    folio: sample.folio,
    sample_type: sample.type,
    sampled_at: sample.sampled_at,
    verdict,
    results,
    evidence_hashes: evidenceHashes,
    rules_snapshot: frozenRulesSnapshot,
    computed_values: frozenComputedValues,
    criteria_source: CRITERIA_SOURCE_LABEL,
    legal_notice: LEGAL_DISCLAIMER_TEXT,
    issued_by_name: profile.full_name,
    issued_at: issuedAt,
  };

  const sha256Hash = computeSha256Hex(canonicalPayload as unknown as Record<string, unknown>);

  const baseInsert = {
    tenant_id: profile.tenant_id,
    project_id: sample.project_id,
    sample_id: sample.id,
    certificate_code: certificateCode,
    version: nextVersion,
    parent_certificate_id: parent_certificate_id ?? latestCert?.id ?? null,
    verdict,
    canonical_payload: canonicalPayload,
    sha256_hash: sha256Hash,
    verify_token: verifyToken,
    status: 'valid',
    issued_by: profile.id,
    issued_by_name: profile.full_name,
    issued_at: issuedAt,
  };

  let { data: cert, error } = await supabase
    .from('certificates')
    .insert({
      ...baseInsert,
      rules_snapshot: frozenRulesSnapshot,
      computed_values: frozenComputedValues,
      criteria_source: CRITERIA_SOURCE_LABEL,
    })
    .select()
    .single();

  if (error && /column .* does not exist/i.test(error.message)) {
    const fallback = await supabase
      .from('certificates')
      .insert(baseInsert)
      .select()
      .single();
    cert = fallback.data;
    error = fallback.error;
  }

  if (error || !cert) {
    return NextResponse.json({ error: error?.message ?? 'Error al emitir certificado' }, { status: 400 });
  }

  if (latestCert) {
    await supabase
      .from('certificates')
      .update({ status: 'superseded', superseded_by_id: cert.id })
      .eq('id', latestCert.id);
  }

  if (sample.status !== 'certified') {
    await supabase
      .from('samples')
      .update({ status: 'certified', verdict })
      .eq('id', sample.id);
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'certificate',
    entity_id: cert.id,
    action: `issued:v${nextVersion}`,
    after_data: {
      certificate_code: certificateCode,
      sha256_hash: sha256Hash,
      verify_token: verifyToken,
      standard_code: frozenRulesSnapshot.standard_code ?? null,
      criteria_source: CRITERIA_SOURCE_LABEL,
    },
  });

  return NextResponse.json({ data: { ...cert, project_name: projectName } }, { status: 201 });
}
