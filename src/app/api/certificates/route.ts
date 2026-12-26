import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  computeSha256Hex,
  generateVerifyToken,
  type CanonicalCertificatePayload,
} from '@/lib/domain/crypto-cert';

const issueCertSchema = z.object({
  sample_id: z.string().uuid(),
  verdict: z.enum(['approved', 'approved_with_observations', 'rejected']),
  parent_certificate_id: z.string().uuid().optional().nullable(),
});

export async function POST(request: Request) {
  const auth = await requireTenantUser(['admin', 'technical_manager']);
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
    .select('*, projects(name, location), project_fronts(name)')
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

  const [{ data: concreteRows }, { data: soilRows }, { data: existingCerts }] = await Promise.all([
    supabase
      .from('concrete_specimens')
      .select('id, specimen_code, age_days, target_fc_kg_cm2, result_fc_kg_cm2, result_pct_fc, pass')
      .eq('sample_id', sample_id)
      .order('id', { ascending: true }),
    supabase
      .from('soil_tests')
      .select('id, layer_name, pvsm_lab_kg_m3, field_pvs_kg_m3, compaction_pct, min_compaction_pct, pass')
      .eq('sample_id', sample_id)
      .order('id', { ascending: true }),
    supabase
      .from('certificates')
      .select('id, version')
      .eq('sample_id', sample_id)
      .order('version', { ascending: false }),
  ]);

  const latestCert = existingCerts?.[0] ?? null;
  const nextVersion = latestCert ? Number(latestCert.version) + 1 : 1;
  const verifyToken = generateVerifyToken();
  const certificateCode = `CERT-${sample.folio}-V${nextVersion}`;
  const issuedAt = new Date().toISOString();

  const proj = sample.projects as { name?: string } | Array<{ name?: string }> | null | undefined;
  const front = sample.project_fronts as { name?: string } | Array<{ name?: string }> | null | undefined;
  const projectName = (Array.isArray(proj) ? proj[0]?.name : proj?.name) ?? 'Proyecto';
  const frontName = (Array.isArray(front) ? front[0]?.name : front?.name) ?? null;

  const results: Array<Record<string, unknown>> = [
    ...(concreteRows ?? []).map((r) => ({ kind: 'concrete', ...r })),
    ...(soilRows ?? []).map((r) => ({ kind: 'soil', ...r })),
  ];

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
    issued_by_name: profile.full_name,
    issued_at: issuedAt,
  };

  const sha256Hash = computeSha256Hex(canonicalPayload as unknown as Record<string, unknown>);

  const { data: cert, error } = await supabase
    .from('certificates')
    .insert({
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
    })
    .select()
    .single();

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
    after_data: { certificate_code: certificateCode, sha256_hash: sha256Hash, verify_token: verifyToken },
  });

  return NextResponse.json({ data: { ...cert, project_name: projectName } }, { status: 201 });
}
