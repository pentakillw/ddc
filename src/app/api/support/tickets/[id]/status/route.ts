import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';

export const dynamic = 'force-dynamic';

const statusSchema = z.object({
  status: z.enum(['open', 'waiting_support', 'resolved', 'closed']),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;

  const { id: ticketId } = await context.params;
  if (!z.string().uuid().safeParse(ticketId).success) {
    return NextResponse.json({ error: 'Identificador de ticket inválido.' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'El cuerpo de la solicitud debe ser JSON válido.' },
      { status: 400 }
    );
  }

  const parsed = statusSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Estado de ticket inválido.' }, { status: 400 });
  }

  const { supabase, profile } = auth;
  const { data: updated, error } = await supabase
    .from('support_tickets')
    .update({ status: parsed.data.status })
    .eq('id', ticketId)
    .eq('tenant_id', profile.tenant_id)
    .select('id, status, updated_at')
    .maybeSingle();

  if (error || !updated) {
    return NextResponse.json(
      { error: 'No se pudo actualizar el estado del ticket.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, ticket: updated });
}
