import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';

const createProjectSchema = z.object({
  kind: z.literal('project'),
  code: z.string().trim().min(2).max(32),
  client_name: z.string().trim().min(2).max(120),
  name: z.string().trim().min(2).max(160),
  location: z.string().trim().min(2).max(200),
  target_fc_kg_cm2: z.coerce.number().positive().default(250),
  min_compaction_pct: z.coerce.number().positive().max(100).default(95),
  target_quality_index_pct: z.coerce.number().positive().max(100).default(95),
});

const createFrontSchema = z.object({
  kind: z.literal('front'),
  project_id: z.string().uuid(),
  code: z.string().trim().min(1).max(32),
  name: z.string().trim().min(2).max(120),
  sector: z.string().trim().max(120).optional().nullable(),
  responsible_name: z.string().trim().max(120).optional().nullable(),
});

const payloadSchema = z.discriminatedUnion('kind', [createProjectSchema, createFrontSchema]);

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
    } = parsed.data;
    const { data, error } = await supabase
      .from('projects')
      .insert({
        code,
        client_name,
        name,
        location,
        target_fc_kg_cm2,
        min_compaction_pct,
        target_quality_index_pct,
        tenant_id: profile.tenant_id,
        created_by: profile.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ data }, { status: 201 });
  }

  const { project_id, code, name, sector, responsible_name } = parsed.data;
  const { data, error } = await supabase
    .from('project_fronts')
    .insert({
      project_id,
      code,
      name,
      sector,
      responsible_name,
      tenant_id: profile.tenant_id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ data }, { status: 201 });
}
