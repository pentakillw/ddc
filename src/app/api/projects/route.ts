import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';

const geoFieldsSchema = {
  lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  accuracy_m: z.coerce.number().min(0).optional().nullable(),
  location_source: z.enum(['gps', 'manual_pin', 'project_default']).optional().nullable(),
  geofence_radius_m: z.coerce.number().positive().max(100000).optional().nullable(),
  zone_reference: z.string().trim().max(200).optional().nullable(),
};

const createProjectSchema = z.object({
  kind: z.literal('project'),
  code: z.string().trim().min(2).max(32),
  client_name: z.string().trim().min(2).max(120),
  name: z.string().trim().min(2).max(160),
  location: z.string().trim().min(2).max(200),
  target_fc_kg_cm2: z.coerce.number().positive().default(250),
  min_compaction_pct: z.coerce.number().positive().max(100).default(95),
  target_quality_index_pct: z.coerce.number().positive().max(100).default(95),
  ...geoFieldsSchema,
});

const createFrontSchema = z.object({
  kind: z.literal('front'),
  project_id: z.string().uuid(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(2).max(120),
  sector: z.string().trim().max(120).optional().nullable(),
  responsible_name: z.string().trim().max(120).optional().nullable(),
  ...geoFieldsSchema,
});

const payloadSchema = z.discriminatedUnion('kind', [createProjectSchema, createFrontSchema]);

const updateLocationSchema = z.object({
  kind: z.enum(['project', 'front']),
  id: z.string().uuid(),
  ...geoFieldsSchema,
});

export async function POST(request: Request) {
  const auth = await requireTenantUser(['admin', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;

  if (parsed.data.kind === 'project') {
    const {
      code,
      client_name,
      name,
      location,
      target_fc_kg_cm2,
      min_compaction_pct,
      target_quality_index_pct,
      lat,
      lng,
      accuracy_m,
      location_source,
      geofence_radius_m,
      zone_reference,
    } = parsed.data;

    const baseInsert = {
      code,
      client_name,
      name,
      location,
      target_fc_kg_cm2,
      min_compaction_pct,
      target_quality_index_pct,
      tenant_id: profile.tenant_id,
      created_by: profile.id,
    };

    let { data, error } = await supabase
      .from('projects')
      .insert({
        ...baseInsert,
        lat: lat ?? null,
        lng: lng ?? null,
        accuracy_m: accuracy_m ?? null,
        location_source: location_source ?? (lat != null && lng != null ? 'manual_pin' : null),
        geofence_radius_m: geofence_radius_m ?? null,
        zone_reference: zone_reference || null,
      })
      .select()
      .single();

    if (error && /column .* does not exist/i.test(error.message)) {
      const fallback = await supabase.from('projects').insert(baseInsert).select().single();
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ data }, { status: 201 });
  }

  const {
    project_id,
    code,
    name,
    sector,
    responsible_name,
    lat,
    lng,
    accuracy_m,
    location_source,
    geofence_radius_m,
    zone_reference,
  } = parsed.data;

  const baseFrontInsert = {
    project_id,
    code,
    name,
    sector,
    responsible_name,
    tenant_id: profile.tenant_id,
  };

  let { data, error } = await supabase
    .from('project_fronts')
    .insert({
      ...baseFrontInsert,
      lat: lat ?? null,
      lng: lng ?? null,
      accuracy_m: accuracy_m ?? null,
      location_source: location_source ?? (lat != null && lng != null ? 'manual_pin' : null),
      geofence_radius_m: geofence_radius_m ?? null,
      zone_reference: zone_reference || null,
    })
    .select()
    .single();

  if (error && /column .* does not exist/i.test(error.message)) {
    const fallback = await supabase
      .from('project_fronts')
      .insert(baseFrontInsert)
      .select()
      .single();
    data = fallback.data;
    error = fallback.error;
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireTenantUser(['admin', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = updateLocationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de ubicación inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const { kind, id, lat, lng, accuracy_m, location_source, geofence_radius_m, zone_reference } =
    parsed.data;

  const table = kind === 'project' ? 'projects' : 'project_fronts';

  const { data, error } = await supabase
    .from(table)
    .update({
      lat: lat ?? null,
      lng: lng ?? null,
      accuracy_m: accuracy_m ?? null,
      location_source: location_source ?? (lat != null && lng != null ? 'manual_pin' : null),
      geofence_radius_m: geofence_radius_m ?? null,
      zone_reference: zone_reference ?? null,
    })
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ data });
}
