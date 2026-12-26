import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';

export const dynamic = 'force-dynamic';

const addMessageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, 'Escribe un mensaje antes de enviar.')
    .max(4000),
  attachmentPath: z.string().trim().max(500).nullable().optional().default(null),
});

export async function POST(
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

  const parsed = addMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Mensaje inválido.' },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const data = parsed.data;

  if (
    data.attachmentPath &&
    (!data.attachmentPath.startsWith(`${profile.tenant_id}/`) ||
      data.attachmentPath.includes('..'))
  ) {
    return NextResponse.json(
      { error: 'La ruta del archivo adjunto no pertenece a tu organización.' },
      { status: 403 }
    );
  }

  const { data: ticket } = await supabase
    .from('support_tickets')
    .select('id, status')
    .eq('id', ticketId)
    .eq('tenant_id', profile.tenant_id)
    .maybeSingle();

  if (!ticket) {
    return NextResponse.json(
      { error: 'Ticket no encontrado en tu organización.' },
      { status: 404 }
    );
  }

  if (ticket.status === 'closed') {
    return NextResponse.json(
      { error: 'Este ticket está cerrado. Abre un nuevo ticket si requieres seguimiento.' },
      { status: 409 }
    );
  }

  const { data: message, error: msgError } = await supabase
    .from('support_messages')
    .insert({
      ticket_id: ticketId,
      tenant_id: profile.tenant_id,
      sender_type: 'user',
      sender_id: profile.id,
      body: data.body,
      attachment_path: data.attachmentPath || null,
    })
    .select('id, ticket_id, tenant_id, sender_type, sender_id, body, attachment_path, created_at')
    .single();

  if (msgError || !message) {
    return NextResponse.json(
      { error: 'No se pudo registrar el mensaje en el ticket.' },
      { status: 500 }
    );
  }

  await supabase
    .from('support_tickets')
    .update({ status: 'waiting_support' })
    .eq('id', ticketId)
    .eq('tenant_id', profile.tenant_id);

  const schedule = await getSupportScheduleStatusServer();
  return NextResponse.json({ ok: true, message, schedule }, { status: 201 });
}
