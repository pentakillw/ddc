import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const replySchema = z.object({
  ticketId: z.string().uuid(),
  body: z.string().trim().min(1, 'Escribe una respuesta.').max(4000),
  nextStatus: z
    .enum(['open', 'waiting_support', 'resolved', 'closed'])
    .optional(),
});

const statusSchema = z.object({
  ticketId: z.string().uuid(),
  status: z.enum(['open', 'waiting_support', 'resolved', 'closed']),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: tickets, error }, { data: messages }, { data: orgs }, { data: projects }] =
    await Promise.all([
      adminClient
        .from('support_tickets')
        .select(
          'id, tenant_id, created_by, project_id, route_path, subject, status, priority, error_summary, created_at, updated_at'
        )
        .order('updated_at', { ascending: false })
        .limit(150),
      adminClient
        .from('support_messages')
        .select('id, ticket_id, tenant_id, sender_type, sender_id, body, attachment_path, created_at')
        .order('created_at', { ascending: true }),
      adminClient.from('organizations').select('id, name'),
      adminClient.from('projects').select('id, name'),
    ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron consultar tickets de soporte.' },
      { status: 500 }
    );
  }

  const orgMap = new Map((orgs ?? []).map((o) => [o.id as string, o.name as string]));
  const projMap = new Map((projects ?? []).map((p) => [p.id as string, p.name as string]));
  const msgByTicket = new Map<string, Array<Record<string, unknown>>>();

  for (const m of messages ?? []) {
    const tid = m.ticket_id as string;
    const list = msgByTicket.get(tid) ?? [];
    list.push(m as Record<string, unknown>);
    msgByTicket.set(tid, list);
  }

  const items = (tickets ?? []).map((t) => ({
    id: t.id as string,
    tenant_id: t.tenant_id as string,
    tenant_name: orgMap.get(t.tenant_id as string) ?? 'Organización',
    project_id: (t.project_id as string | null) ?? null,
    project_name: t.project_id ? projMap.get(t.project_id as string) ?? null : null,
    route_path: t.route_path as string,
    subject: t.subject as string,
    status: t.status as 'open' | 'waiting_support' | 'resolved' | 'closed',
    priority: t.priority as 'low' | 'normal' | 'high' | 'urgent',
    error_summary: (t.error_summary as string | null) ?? null,
    created_at: t.created_at as string,
    updated_at: t.updated_at as string,
    messages: msgByTicket.get(t.id as string) ?? [],
  }));

  return NextResponse.json({ tickets: items });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = replySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const { ticketId, body, nextStatus } = parsed.data;

  const { data: ticket } = await adminClient
    .from('support_tickets')
    .select('id, tenant_id, status')
    .eq('id', ticketId)
    .maybeSingle();

  if (!ticket) {
    return NextResponse.json({ error: 'Ticket no encontrado.' }, { status: 404 });
  }

  const { error: msgError } = await adminClient.from('support_messages').insert({
    ticket_id: ticketId,
    tenant_id: ticket.tenant_id,
    sender_type: 'support',
    sender_id: null,
    body,
  });

  if (msgError) {
    return NextResponse.json({ error: msgError.message }, { status: 400 });
  }

  const targetStatus = nextStatus ?? (ticket.status === 'waiting_support' ? 'open' : ticket.status);
  await adminClient
    .from('support_tickets')
    .update({ status: targetStatus })
    .eq('id', ticketId);

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'support_ticket',
    targetId: ticketId,
    action: 'support_reply_sent',
    afterData: { status: targetStatus },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = statusSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const { ticketId, status, priority } = parsed.data;

  const updates: Record<string, unknown> = { status };
  if (priority) updates.priority = priority;

  const { error } = await adminClient
    .from('support_tickets')
    .update(updates)
    .eq('id', ticketId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'support_ticket',
    targetId: ticketId,
    action: 'support_ticket_status_updated',
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}
