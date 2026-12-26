import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { calculateSoilCompaction } from '@/lib/domain/qc-calculations';

const soilTestSchema = z.object({
  sample_id: z.string().uuid(),
  layer_name: z.string().trim().min(1).max(120),
  station_chainage: z.string().trim().max(80).optional().nullable(),
  proctor_ref_code: z.string().trim().max(80).optional().nullable(),
  pvsm_lab_kg_m3: z.coerce.number().positive(),
  optimal_moisture_pct: z.coerce.number().min(0).max(100).optional().nullable(),
  field_pvs_kg_m3: z.coerce.number().positive(),
  field_moisture_pct: z.coerce.number().min(0).max(100).optional().nullable(),
  min_compaction_pct: z.coerce.number().positive().max(100).default(95),
  notes: z.string().trim().max(500).optional().nullable(),
  auto_open_rnc_on_fail: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  const auth = await requireTenantUser(['admin', 'field_tech', 'lab_tech', 'technical_manager']);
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

  const calc = calculateSoilCompaction({
    pvsmLabKgM3: input.pvsm_lab_kg_m3,
    fieldPvsKgM3: input.field_pvs_kg_m3,
    minCompactionPct: input.min_compaction_pct,
  });

  const nowIso = new Date().toISOString();
  const { data: soilTest, error } = await supabase
    .from('soil_tests')
    .insert({
      tenant_id: profile.tenant_id,
      sample_id: input.sample_id,
      layer_name: input.layer_name,
      station_chainage: input.station_chainage || null,
      proctor_ref_code: input.proctor_ref_code || null,
      pvsm_lab_kg_m3: input.pvsm_lab_kg_m3,
      optimal_moisture_pct: input.optimal_moisture_pct ?? null,
      field_pvs_kg_m3: input.field_pvs_kg_m3,
      field_moisture_pct: input.field_moisture_pct ?? null,
      min_compaction_pct: calc.minCompactionPct,
      compaction_pct: calc.compactionPct,
      pass: calc.pass,
      tested_at: nowIso,
      tested_by: profile.id,
      notes: input.notes || null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  let autoRnc = null;
  if (!calc.pass && input.auto_open_rnc_on_fail) {
    const rncCode = `RNC-${nowIso.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { data: createdRnc } = await supabase
      .from('non_conformities')
      .insert({
        tenant_id: profile.tenant_id,
        project_id: sample.project_id,
        front_id: sample.front_id,
        sample_id: sample.id,
        code: rncCode,
        title: `Compactación deficiente en ${input.layer_name}`,
        description: `Grado de compactación medido: ${calc.compactionPct}% (mínimo requerido: ${calc.minCompactionPct}%). PVSM lab: ${input.pvsm_lab_kg_m3} kg/m³, PVS campo: ${input.field_pvs_kg_m3} kg/m³.`,
        severity: 'high',
        status: 'open',
        opened_by: profile.id,
      })
      .select()
      .single();
    autoRnc = createdRnc;
  }

  return NextResponse.json({ data: soilTest, calculation: calc, auto_rnc: autoRnc }, { status: 201 });
}
