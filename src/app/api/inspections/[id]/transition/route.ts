import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { canTransitionSampleStatus } from '@/lib/domain/qc-calculations';
import type { SampleStatus } from '@/lib/domain/types';

const transitionSchema = z.object({
  next_status: z.enum(['draft', 'sampled', 'testing', 'pending_review', 'certified']),
  verdict: z.enum(['pending', 'approved', 'approved_with_observations', 'rejected']).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantUser(['admin', 'field_tech', 'lab_tech', 'technical_manager']);
  if ('error' in auth) return auth.error;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = transitionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Datos de transición inválidos', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const { data: current, error: fetchError } = await supabase
    .from('samples')
    .select('*')
    .eq('id', id)
    .single();

  if (fetchError || !current) {
    return NextResponse.json({ error: 'Inspección no encontrada' }, { status: 404 });
  }

  if (parsed.data.next_status === 'certified') {
    return NextResponse.json(
      {
        error:
          'Para certificar este muestreo debes emitir su certificado oficial SHA-256 desde el módulo de Certificados.',
      },
      { status: 409 }
    );
  }

  const check = canTransitionSampleStatus(
    current.status as SampleStatus,
    parsed.data.next_status,
    profile.role
  );

  if (!check.allowed) {
    return NextResponse.json({ error: check.reason }, { status: 409 });
  }

  const { data: updated, error: updateError } = await supabase
    .from('samples')
    .update({
      status: parsed.data.next_status,
      verdict: parsed.data.verdict ?? current.verdict,
      notes: parsed.data.notes ?? current.notes,
    })
    .eq('id', id)
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'sample',
    entity_id: id,
    action: `transition:${current.status}->${parsed.data.next_status}`,
    before_data: { status: current.status, verdict: current.verdict },
    after_data: { status: updated.status, verdict: updated.verdict },
  });

  return NextResponse.json({ data: updated });
}
