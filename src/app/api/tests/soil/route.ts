import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';
import {
  buildImmutableRulesSnapshot,
  evaluateSoilTest,
  resolveSoilCriteria,
  type ProjectStandardRecord,
  type SoilCriteriaConfig,
} from '@/lib/qc-engine';

const soilTestSchema = z.object({
  sample_id: z.string().uuid(),
  layer_name: z.string().trim().min(1).max(120),
  station_chainage: z.string().trim().max(80).optional().nullable(),
  proctor_ref_code: z.string().trim().max(80).optional().nullable(),
  pvsm_lab_kg_m3: z.coerce.number().positive(),
  field_pvs_kg_m3: z.coerce.number().positive(),
  density_unit: z.enum(['kg/m3', 'g/cm3', 'pcf']).optional().default('kg/m3'),
  optimal_moisture_pct: z.coerce.number().min(0).max(100).optional().nullable(),
  field_moisture_pct: z.coerce.number().min(0).max(100).optional().nullable(),
  min_compaction_pct: z.coerce.number().positive().max(100).default(95),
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
  const parsed = soilTestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de ensayo de terracerías inválidos', details: parsed.error.flatten() },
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

  // Load organization-configured project standard for soil
  let activeProjectStandard: Partial<ProjectStandardRecord> | null = null;
  const { data: psRow, error: psError } = await supabase
    .from('project_standards')
    .select(
      'id, tenant_id, project_id, standard_id, category, region, custom_reference_label, edition_year, unit_system, criteria_source, criteria_json, standards_catalog(code)'
    )
    .eq('project_id', sample.project_id)
    .eq('category', 'soil')
    .maybeSingle();

  if (!psError && psRow) {
    const cat = psRow.standards_catalog as
      | { code?: string }
      | Array<{ code?: string }>
      | null
      | undefined;
    activeProjectStandard = {
      ...psRow,
      standard_code: (Array.isArray(cat) ? cat[0]?.code : cat?.code) ?? 'CUSTOM-SOIL',
      criteria_json: (psRow.criteria_json ?? {}) as Record<string, unknown>,
    };
  }

  const resolvedCriteria = resolveSoilCriteria(
    activeProjectStandard?.criteria_json as Partial<SoilCriteriaConfig> | undefined
  );

  const computed = evaluateSoilTest({
    gammaDMaxValue: input.pvsm_lab_kg_m3,
    fieldPvsValue: input.field_pvs_kg_m3,
    densityUnit: input.density_unit,
    minCompactionPct: input.min_compaction_pct,
    optimalMoisturePct: input.optimal_moisture_pct ?? resolvedCriteria.optimal_moisture_pct,
    fieldMoisturePct: input.field_moisture_pct ?? null,
    criteria: resolvedCriteria,
  });

  const nowIso = new Date().toISOString();
  const rulesSnapshot = buildImmutableRulesSnapshot({
    projectStandard: activeProjectStandard,
    category: 'soil',
    criteria: {
      ...resolvedCriteria,
      min_compaction_pct: computed.min_compaction_pct,
      gamma_d_max_kg_m3: computed.gamma_d_max_kg_m3,
      optimal_moisture_pct: computed.optimal_moisture_pct,
    },
    frozenAtIso: nowIso,
  });

  const basePayload = {
    tenant_id: profile.tenant_id,
    sample_id: input.sample_id,
    layer_name: input.layer_name,
    station_chainage: input.station_chainage || null,
    proctor_ref_code: input.proctor_ref_code || null,
    pvsm_lab_kg_m3: computed.gamma_d_max_kg_m3,
    optimal_moisture_pct: computed.optimal_moisture_pct,
    field_pvs_kg_m3: computed.field_pvs_kg_m3,
    field_moisture_pct: computed.field_moisture_pct,
    min_compaction_pct: computed.min_compaction_pct,
    compaction_pct: computed.compaction_pct,
    pass: computed.pass,
    tested_at: nowIso,
    tested_by: profile.id,
    notes: input.notes || null,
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

  let { data: soilTest, error } = await supabase
    .from('soil_tests')
    .insert(extendedPayload)
    .select()
    .single();

  if (error && /column .* does not exist/i.test(error.message)) {
    const fallback = await supabase
      .from('soil_tests')
      .insert(basePayload)
      .select()
      .single();
    soilTest = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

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
        title: `Compactación por debajo de criterio en ${input.layer_name}`,
        description: `Grado de compactación medido: ${computed.compaction_pct}% (mínimo configurado: ${computed.min_compaction_pct}%). PVSM lab: ${computed.gamma_d_max_kg_m3} kg/m³ (${computed.gamma_d_max_pcf} pcf), PVS campo: ${computed.field_pvs_kg_m3} kg/m³. Requiere revisión humana.`,
        severity: 'high',
        status: 'open',
        opened_by: profile.id,
      })
      .select()
      .single();
    autoRnc = createdRnc;
  }

  return NextResponse.json(
    {
      data: soilTest,
      calculation: computed,
      rules_snapshot: rulesSnapshot,
      requires_human_review: computed.requires_human_review,
      suggest_rnc: computed.suggest_rnc,
      auto_rnc: autoRnc,
    },
    { status: 201 }
  );
}
