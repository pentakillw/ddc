import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';
import {
  buildImmutableRulesSnapshot,
  evaluateConcreteTest,
  resolveConcreteCriteria,
  type ConcreteCriteriaConfig,
  type ProjectStandardRecord,
} from '@/lib/qc-engine';

const concreteTestSchema = z.object({
  sample_id: z.string().uuid(),
  specimen_code: z.string().trim().min(2).max(40),
  age_days: z.coerce.number().refine((v) => [3, 7, 14, 28, 56].includes(v), {
    message: 'Edad permitida: 3, 7, 14, 28 o 56 días',
  }),
  geometry: z.enum(['cylinder', 'cube', 'prism']).optional().default('cylinder'),
  diameter_cm: z.coerce.number().positive().default(15),
  diameter_unit: z.enum(['cm', 'mm', 'in']).optional().default('cm'),
  target_fc_kg_cm2: z.coerce.number().positive(),
  target_fc_unit: z.enum(['kg/cm2', 'MPa', 'psi']).optional().default('kg/cm2'),
  load_kn: z.coerce.number().min(0),
  load_unit: z.enum(['kN', 'kgf', 'lbf', 'kip']).optional().default('kN'),
  machine_id: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  auto_open_rnc_on_fail: z.boolean().optional().default(false),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  accuracy_m: z.coerce.number().min(0).optional().nullable(),
  location_source: z.enum(['gps', 'manual_pin', 'project_default']).optional().nullable(),
  geofence_radius_m: z.coerce.number().positive().optional().nullable(),
});

export async function POST(request: Request) {
  const auth = await requireTenantPermission('tests', 'create');
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = concreteTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de ensayo de concreto inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const input = parsed.data;

  const { data: sample } = await supabase
    .from('samples')
    .select('id, project_id, front_id, folio, status')
    .eq('id', input.sample_id)
    .single();

  if (!sample) {
    return NextResponse.json({ error: 'Muestreo no encontrado' }, { status: 404 });
  }
  if (sample.status === 'certified') {
    return NextResponse.json(
      { error: 'El muestreo ya está certificado y bloqueado contra edición.' },
      { status: 409 }
    );
  }

  // Load organization-configured project standard for concrete (graceful fallback if not yet set)
  let activeProjectStandard: Partial<ProjectStandardRecord> | null = null;
  const { data: psRow, error: psError } = await supabase
    .from('project_standards')
    .select(
      'id, tenant_id, project_id, standard_id, category, region, custom_reference_label, edition_year, unit_system, criteria_source, criteria_json, standards_catalog(code)'
    )
    .eq('project_id', sample.project_id)
    .eq('category', 'concrete')
    .maybeSingle();

  if (!psError && psRow) {
    const cat = psRow.standards_catalog as
      | { code?: string }
      | Array<{ code?: string }>
      | null
      | undefined;
    activeProjectStandard = {
      ...psRow,
      standard_code: (Array.isArray(cat) ? cat[0]?.code : cat?.code) ?? 'CUSTOM-CONCRETE',
      criteria_json: (psRow.criteria_json ?? {}) as Record<string, unknown>,
    };
  }

  const resolvedCriteria = resolveConcreteCriteria({
    ...(activeProjectStandard?.criteria_json as Partial<ConcreteCriteriaConfig> | undefined),
    geometry: input.geometry,
  });

  const computed = evaluateConcreteTest({
    loadValue: input.load_kn,
    loadUnit: input.load_unit,
    diameterValue: input.diameter_cm,
    diameterUnit: input.diameter_unit,
    targetFcValue: input.target_fc_kg_cm2,
    targetFcUnit: input.target_fc_unit,
    ageDays: input.age_days,
    geometry: input.geometry,
    criteria: resolvedCriteria,
  });

  const nowIso = new Date().toISOString();
  const rulesSnapshot = buildImmutableRulesSnapshot({
    projectStandard: activeProjectStandard,
    category: 'concrete',
    criteria: {
      ...resolvedCriteria,
      target_fc_kg_cm2: computed.target_fc_kg_cm2,
    },
    frozenAtIso: nowIso,
  });

  // Preserve original scheduled_break_date when recording results on an existing scheduled cylinder
  const { data: existingSpecimen } = await supabase
    .from('concrete_specimens')
    .select('scheduled_break_date')
    .eq('sample_id', input.sample_id)
    .eq('specimen_code', input.specimen_code)
    .maybeSingle();

  const basePayload = {
    tenant_id: profile.tenant_id,
    sample_id: input.sample_id,
    specimen_code: input.specimen_code,
    age_days: input.age_days,
    scheduled_break_date: existingSpecimen?.scheduled_break_date ?? nowIso.slice(0, 10),
    tested_at: nowIso,
    diameter_cm: computed.diameter_cm,
    target_fc_kg_cm2: computed.target_fc_kg_cm2,
    load_kn: computed.load_kn,
    area_cm2: computed.area_cm2,
    result_fc_kg_cm2: computed.result_fc_kg_cm2,
    result_pct_fc: computed.result_pct_fc,
    pass: computed.pass,
    machine_id: input.machine_id || null,
    notes: input.notes || null,
    tested_by: profile.id,
  };

  const extendedPayload = {
    ...basePayload,
    standard_code: rulesSnapshot.standard_code,
    edition_year: rulesSnapshot.edition_year,
    unit_system: rulesSnapshot.unit_system,
    rules_snapshot: rulesSnapshot,
    computed_values: computed,
    preliminary_verdict: computed.preliminary_verdict,
    requires_human_review: computed.requires_human_review,
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    accuracy_m: input.accuracy_m ?? null,
    location_source: input.location_source ?? (input.lat != null && input.lng != null ? 'manual_pin' : null),
    geofence_radius_m: input.geofence_radius_m ?? null,
  };

  let { data: specimen, error } = await supabase
    .from('concrete_specimens')
    .upsert(extendedPayload, { onConflict: 'sample_id,specimen_code' })
    .select()
    .single();

  // Zero-downtime fallback if migration 0007 has not been applied yet on target DB
  if (error && /column .* does not exist/i.test(error.message)) {
    const fallback = await supabase
      .from('concrete_specimens')
      .upsert(basePayload, { onConflict: 'sample_id,specimen_code' })
      .select()
      .single();
    specimen = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Operational safety: never auto-reject sample or close structures.
  // Only open a draft/open RNC if explicitly requested; otherwise return suggest_rnc + requires_human_review.
  let autoRnc = null;
  if (!computed.pass && input.auto_open_rnc_on_fail) {
    const rncCode = `RNC-${nowIso.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { data: createdRnc } = await supabase
      .from('non_conformities')
      .insert({
        tenant_id: profile.tenant_id,
        project_id: sample.project_id,
        front_id: sample.front_id,
        sample_id: sample.id,
        code: rncCode,
        title: `Resistencia por debajo de criterio en concreto (${input.specimen_code})`,
        description: `Ensayo a ${input.age_days} días obtuvo ${computed.result_fc_kg_cm2} kg/cm² (${computed.result_fc_psi} psi / ${computed.result_pct_fc}% de f'c=${computed.target_fc_kg_cm2} kg/cm²), por debajo del criterio configurado (${computed.required_pct_for_age}%). Requiere revisión humana y dictamen técnico.`,
        severity: input.age_days >= 28 ? 'critical' : 'high',
        status: 'open',
        opened_by: profile.id,
      })
      .select()
      .single();
    autoRnc = createdRnc;
  }

  return NextResponse.json(
    {
      data: specimen,
      calculation: computed,
      rules_snapshot: rulesSnapshot,
      requires_human_review: computed.requires_human_review,
      suggest_rnc: computed.suggest_rnc,
      auto_rnc: autoRnc,
    },
    { status: 201 }
  );
}
