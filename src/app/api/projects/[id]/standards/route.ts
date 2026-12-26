import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';
import {
  CRITERIA_SOURCE_LABEL,
  resolveConcreteCriteria,
  resolveSoilCriteria,
} from '@/lib/qc-engine';

const upsertProjectStandardSchema = z.object({
  category: z.enum(['concrete', 'soil']),
  standard_id: z.string().uuid().optional().nullable(),
  region: z.enum(['MX', 'US', 'BOTH']),
  unit_system: z.enum(['metric', 'imperial']),
  custom_reference_label: z.string().trim().max(120).optional().nullable(),
  edition_year: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
  criteria_json: z.record(z.unknown()),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantPermission('projects', 'read');
  if ('error' in auth) return auth.error;

  const { id: projectId } = await context.params;
  const { supabase, profile } = auth;

  const { data, error } = await supabase
    .from('project_standards')
    .select(
      'id, tenant_id, project_id, standard_id, category, region, custom_reference_label, edition_year, unit_system, criteria_source, criteria_json, updated_by, updated_at, standards_catalog(code)'
    )
    .eq('tenant_id', profile.tenant_id)
    .eq('project_id', projectId)
    .order('category', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  const mapped = (data ?? []).map((row) => {
    const cat = row.standards_catalog as
      | { code?: string }
      | Array<{ code?: string }>
      | null
      | undefined;
    const standardCode = Array.isArray(cat) ? cat[0]?.code : cat?.code;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      project_id: row.project_id,
      standard_id: row.standard_id,
      standard_code: standardCode ?? (row.category === 'concrete' ? 'CUSTOM-CONCRETE' : 'CUSTOM-SOIL'),
      category: row.category,
      region: row.region,
      custom_reference_label: row.custom_reference_label,
      edition_year: row.edition_year,
      unit_system: row.unit_system,
      criteria_source: row.criteria_source || CRITERIA_SOURCE_LABEL,
      criteria_json: (row.criteria_json ?? {}) as Record<string, unknown>,
      updated_by: row.updated_by,
      updated_at: row.updated_at,
    };
  });

  return NextResponse.json({ data: mapped });
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantPermission('projects', 'update');
  if ('error' in auth) return auth.error;

  const { id: projectId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = upsertProjectStandardSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Criterios de proyecto inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const input = parsed.data;

  // Verify project belongs to tenant
  const { data: project } = await supabase
    .from('projects')
    .select('id, name, tenant_id')
    .eq('id', projectId)
    .eq('tenant_id', profile.tenant_id)
    .maybeSingle();

  if (!project) {
    return NextResponse.json({ error: 'Proyecto no encontrado en tu organización.' }, { status: 404 });
  }

  const normalizedCriteria =
    input.category === 'concrete'
      ? resolveConcreteCriteria(input.criteria_json)
      : resolveSoilCriteria(input.criteria_json);

  const { data: saved, error } = await supabase
    .from('project_standards')
    .upsert(
      {
        tenant_id: profile.tenant_id,
        project_id: projectId,
        standard_id: input.standard_id || null,
        category: input.category,
        region: input.region,
        custom_reference_label: input.custom_reference_label || null,
        edition_year: input.edition_year ?? null,
        unit_system: input.unit_system,
        criteria_source: CRITERIA_SOURCE_LABEL,
        criteria_json: normalizedCriteria,
        updated_by: profile.id,
      },
      { onConflict: 'project_id,category' }
    )
    .select(
      'id, tenant_id, project_id, standard_id, category, region, custom_reference_label, edition_year, unit_system, criteria_source, criteria_json, updated_by, updated_at, standards_catalog(code)'
    )
    .single();

  if (error || !saved) {
    return NextResponse.json(
      { error: error?.message ?? 'No se pudieron guardar los criterios del proyecto.' },
      { status: 400 }
    );
  }

  // Sync base project summary columns (for future tests only; NEVER alters issued certificates)
  if (input.category === 'concrete' && 'target_fc_kg_cm2' in normalizedCriteria) {
    await supabase
      .from('projects')
      .update({ target_fc_kg_cm2: normalizedCriteria.target_fc_kg_cm2 })
      .eq('id', projectId)
      .eq('tenant_id', profile.tenant_id);
  } else if (input.category === 'soil' && 'min_compaction_pct' in normalizedCriteria) {
    await supabase
      .from('projects')
      .update({ min_compaction_pct: normalizedCriteria.min_compaction_pct })
      .eq('id', projectId)
      .eq('tenant_id', profile.tenant_id);
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'project_standard',
    entity_id: saved.id,
    action: `upsert:${input.category}`,
    after_data: {
      project_id: projectId,
      category: input.category,
      region: input.region,
      unit_system: input.unit_system,
      edition_year: input.edition_year ?? null,
      criteria_source: CRITERIA_SOURCE_LABEL,
      criteria_json: normalizedCriteria,
    },
  });

  const cat = saved.standards_catalog as
    | { code?: string }
    | Array<{ code?: string }>
    | null
    | undefined;
  const standardCode = Array.isArray(cat) ? cat[0]?.code : cat?.code;

  return NextResponse.json({
    data: {
      id: saved.id,
      tenant_id: saved.tenant_id,
      project_id: saved.project_id,
      standard_id: saved.standard_id,
      standard_code:
        standardCode ?? (saved.category === 'concrete' ? 'CUSTOM-CONCRETE' : 'CUSTOM-SOIL'),
      category: saved.category,
      region: saved.region,
      custom_reference_label: saved.custom_reference_label,
      edition_year: saved.edition_year,
      unit_system: saved.unit_system,
      criteria_source: saved.criteria_source || CRITERIA_SOURCE_LABEL,
      criteria_json: saved.criteria_json,
      updated_by: saved.updated_by,
      updated_at: saved.updated_at,
    },
    notice:
      'Criterios actualizados únicamente para ensayos futuros. Los certificados ya sellados con SHA-256 conservan su snapshot inmutable.',
  });
}
