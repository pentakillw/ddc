import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { canCloseRnc } from '@/lib/domain/qc-calculations';
import type { RncStatus } from '@/lib/domain/types';

const createRncSchema = z.object({
  project_id: z.string().uuid(),
  front_id: z.string().uuid().optional().nullable(),
  sample_id: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(1200),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assigned_to: z.string().trim().max(120).optional().nullable(),
});

const updateRncSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['open', 'in_progress', 'in_review', 'closed']),
  root_cause: z.string().trim().max(1000).optional().nullable(),
  corrective_action: z.string().trim().max(1000).optional().nullable(),
  closure_evidence_url: z.string().trim().url().optional().nullable().or(z.literal('')),
});

export async function POST(request: Request) {
  const auth = await requireTenantUser(['admin', 'field_tech', 'lab_tech', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createRncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de RNC inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const nowIso = new Date().toISOString();
  const code = `RNC-${nowIso.slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const { data, error } = await supabase
    .from('non_conformities')
    .insert({
      tenant_id: profile.tenant_id,
      project_id: parsed.data.project_id,
      front_id: parsed.data.front_id || null,
      sample_id: parsed.data.sample_id || null,
      code,
      title: parsed.data.title,
      description: parsed.data.description,
      severity: parsed.data.severity,
      status: 'open',
      assigned_to: parsed.data.assigned_to || null,
      opened_by: profile.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireTenantUser(['admin', 'lab_tech', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = updateRncSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Actualización de RNC inválida', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const { id, status, root_cause, corrective_action, closure_evidence_url } = parsed.data;

  const { data: current } = await supabase
    .from('non_conformities')
    .select('*')
    .eq('id', id)
    .single();

  if (!current) {
    return NextResponse.json({ error: 'RNC no encontrada' }, { status: 404 });
  }

  if (current.status === 'closed' && status !== 'closed') {
    return NextResponse.json(
      { error: 'Una No Conformidad cerrada es inmutable y no puede reabrirse.' },
      { status: 409 }
    );
  }

  const nextRootCause = root_cause ?? current.root_cause;
  const nextCorrectiveAction = corrective_action ?? current.corrective_action;

  if (status === 'closed') {
    const check = canCloseRnc(current.status as RncStatus, nextRootCause, nextCorrectiveAction);
    if (!check.allowed) {
      return NextResponse.json({ error: check.reason }, { status: 400 });
    }
  }

  const { data: updated, error } = await supabase
    .from('non_conformities')
    .update({
      status,
      root_cause: nextRootCause,
      corrective_action: nextCorrectiveAction,
      closure_evidence_url: closure_evidence_url || current.closure_evidence_url,
      closed_by: status === 'closed' ? profile.id : current.closed_by,
      closed_at: status === 'closed' ? new Date().toISOString() : current.closed_at,
    })
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'non_conformity',
    entity_id: id,
    action: `status:${current.status}->${status}`,
    before_data: { status: current.status },
    after_data: { status: updated.status, closed_at: updated.closed_at },
  });

  return NextResponse.json({ data: updated });
}
