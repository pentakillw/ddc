import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { calculateConcreteCompression } from '@/lib/domain/qc-calculations';

const concreteTestSchema = z.object({
  sample_id: z.string().uuid(),
  specimen_code: z.string().trim().min(2).max(40),
  age_days: z.coerce.number().refine((v) => [3, 7, 14, 28, 56].includes(v), {
    message: 'Edad permitida: 3, 7, 14, 28 o 56 días',
  }),
  diameter_cm: z.coerce.number().positive().default(15),
  target_fc_kg_cm2: z.coerce.number().positive(),
  load_kn: z.coerce.number().min(0),
  machine_id: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  auto_open_rnc_on_fail: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  const auth = await requireTenantUser(['admin', 'lab_tech', 'technical_manager']);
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

  const calc = calculateConcreteCompression({
    loadKn: input.load_kn,
    diameterCm: input.diameter_cm,
    targetFcKgCm2: input.target_fc_kg_cm2,
    ageDays: input.age_days,
  });

  const nowIso = new Date().toISOString();

  // Preserve original scheduled_break_date when recording results on an existing scheduled cylinder
  const { data: existingSpecimen } = await supabase
    .from('concrete_specimens')
    .select('scheduled_break_date')
    .eq('sample_id', input.sample_id)
    .eq('specimen_code', input.specimen_code)
    .maybeSingle();

  const { data: specimen, error } = await supabase
    .from('concrete_specimens')
    .upsert(
      {
        tenant_id: profile.tenant_id,
        sample_id: input.sample_id,
        specimen_code: input.specimen_code,
        age_days: input.age_days,
        scheduled_break_date: existingSpecimen?.scheduled_break_date ?? nowIso.slice(0, 10),
        tested_at: nowIso,
        diameter_cm: input.diameter_cm,
        target_fc_kg_cm2: input.target_fc_kg_cm2,
        load_kn: input.load_kn,
        area_cm2: calc.areaCm2,
        result_fc_kg_cm2: calc.resultFcKgCm2,
        result_pct_fc: calc.resultPctFc,
        pass: calc.pass,
        machine_id: input.machine_id || null,
        notes: input.notes || null,
        tested_by: profile.id,
      },
      { onConflict: 'sample_id,specimen_code' }
    )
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
        title: `Resistencia insuficiente en concreto (${input.specimen_code})`,
        description: `Ensayo a ${input.age_days} días obtuvo ${calc.resultFcKgCm2} kg/cm² (${calc.resultPctFc}% de f'c=${input.target_fc_kg_cm2} kg/cm²), por debajo del criterio mínimo (${calc.requiredPctForAge}%).`,
        severity: input.age_days >= 28 ? 'critical' : 'high',
        status: 'open',
        opened_by: profile.id,
      })
      .select()
      .single();
    autoRnc = createdRnc;
  }

  return NextResponse.json({ data: specimen, calculation: calc, auto_rnc: autoRnc }, { status: 201 });
}
