import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import {
  calculateCylinderAreaCm2,
  generateConcreteBreakSchedule,
} from '@/lib/domain/qc-calculations';

const createInspectionSchema = z.object({
  project_id: z.string().uuid(),
  front_id: z.string().uuid().optional().nullable(),
  folio: z.string().trim().min(3).max(40).optional(),
  type: z.enum(['concrete', 'soil', 'general']),
  element_name: z.string().trim().min(2).max(160),
  control_type: z.string().trim().min(2).max(120).default('Control de Calidad'),
  location_detail: z.string().trim().max(200).optional().nullable(),
  delivery_ticket: z.string().trim().max(80).optional().nullable(),
  supplier_name: z.string().trim().max(120).optional().nullable(),
  slump_cm: z.coerce.number().min(0).max(40).optional().nullable(),
  temperature_c: z.coerce.number().min(-10).max(80).optional().nullable(),
  gps_lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  gps_lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  accuracy_m: z.coerce.number().min(0).optional().nullable(),
  location_source: z.enum(['gps', 'manual_pin', 'project_default']).optional().nullable(),
  geofence_radius_m: z.coerce.number().positive().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  auto_schedule_concrete: z.boolean().optional().default(true),
  target_fc_kg_cm2: z.coerce.number().positive().optional().default(250),
});

const relocateInspectionSchema = z.object({
  id: z.string().uuid(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  accuracy_m: z.coerce.number().min(0).optional().nullable(),
  location_source: z.enum(['gps', 'manual_pin', 'project_default']).default('manual_pin'),
});

export async function POST(request: Request) {
  const auth = await requireTenantUser(['admin', 'field_tech', 'lab_tech', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createInspectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de inspección inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const { auto_schedule_concrete, target_fc_kg_cm2, ...sampleInput } = parsed.data;
  const nowIso = new Date().toISOString();
  const folio =
    sampleInput.folio ||
    `DDC-${nowIso.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const resolvedLat = sampleInput.lat ?? sampleInput.gps_lat ?? null;
  const resolvedLng = sampleInput.lng ?? sampleInput.gps_lng ?? null;

  const basePayload = {
    tenant_id: profile.tenant_id,
    project_id: sampleInput.project_id,
    front_id: sampleInput.front_id || null,
    folio,
    type: sampleInput.type,
    element_name: sampleInput.element_name,
    control_type: sampleInput.control_type,
    location_detail: sampleInput.location_detail || null,
    status: 'draft',
    verdict: 'pending',
    sampled_at: nowIso,
    delivery_ticket: sampleInput.delivery_ticket || null,
    supplier_name: sampleInput.supplier_name || null,
    slump_cm: sampleInput.slump_cm ?? null,
    temperature_c: sampleInput.temperature_c ?? null,
    gps_lat: resolvedLat,
    gps_lng: resolvedLng,
    notes: sampleInput.notes || null,
    inspector_id: profile.id,
    inspector_name: profile.full_name,
    created_by: profile.id,
  };

  let { data: sample, error } = await supabase
    .from('samples')
    .insert({
      ...basePayload,
      lat: resolvedLat,
      lng: resolvedLng,
      accuracy_m: sampleInput.accuracy_m ?? null,
      location_source:
        sampleInput.location_source ?? (resolvedLat !== null && resolvedLng !== null ? 'gps' : null),
      geofence_radius_m: sampleInput.geofence_radius_m ?? null,
    })
    .select()
    .single();

  if (error && /column .* does not exist/i.test(error.message)) {
    const fallback = await supabase.from('samples').insert(basePayload).select().single();
    sample = fallback.data;
    error = fallback.error;
  }

  if (error || !sample) {
    return NextResponse.json({ error: error?.message ?? 'Error al registrar inspección' }, { status: 400 });
  }

  if (sampleInput.type === 'concrete' && auto_schedule_concrete) {
    const schedule = generateConcreteBreakSchedule(nowIso, [7, 14, 28]);
    const areaCm2 = calculateCylinderAreaCm2(15);
    await supabase.from('concrete_specimens').insert(
      schedule.map((item) => ({
        tenant_id: profile.tenant_id,
        sample_id: sample.id,
        specimen_code: `${folio}-C${item.ageDays}D`,
        age_days: item.ageDays,
        scheduled_break_date: item.scheduledBreakDate,
        diameter_cm: 15,
        area_cm2: areaCm2,
        target_fc_kg_cm2,
      }))
    );
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'sample',
    entity_id: sample.id,
    action: 'created',
    after_data: sample,
  });

  return NextResponse.json({ data: sample }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireTenantUser(['admin', 'field_tech', 'lab_tech', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = relocateInspectionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Coordenadas inválidas', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const { id, lat, lng, accuracy_m, location_source } = parsed.data;

  const { data: current } = await supabase
    .from('samples')
    .select('id, status')
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id)
    .single();

  if (!current) {
    return NextResponse.json({ error: 'Inspección no encontrada' }, { status: 404 });
  }
  if (current.status === 'certified') {
    return NextResponse.json(
      { error: 'La inspección está certificada y bloqueada contra edición.' },
      { status: 409 }
    );
  }

  let { data, error } = await supabase
    .from('samples')
    .update({
      gps_lat: lat,
      gps_lng: lng,
      lat,
      lng,
      accuracy_m: accuracy_m ?? null,
      location_source,
    })
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id)
    .select()
    .single();

  if (error && /column .* does not exist/i.test(error.message)) {
    const fallback = await supabase
      .from('samples')
      .update({ gps_lat: lat, gps_lng: lng })
      .eq('id', id)
      .eq('tenant_id', profile.tenant_id)
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
