import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';
import type { SupportMessageRecord, SupportTicketRecord } from '@/lib/domain/types';

export const dynamic = 'force-dynamic';

const createTicketSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, 'El asunto debe tener al menos 3 caracteres.')
    .max(200),
  body: z
    .string()
    .trim()
    .min(5, 'Describe la incidencia o consulta (mínimo 5 caracteres).')
    .max(4000),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  routePath: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(/^\/[a-zA-Z0-9/_-]*$/, 'Ruta de pantalla inválida.'),
  projectId: z.string().uuid().nullable().optional().default(null),
  errorSummary: z.string().trim().max(1000).nullable().optional().default(null),
  attachmentPath: z.string().trim().max(500).nullable().optional().default(null),
  contextConfirmed: z.literal(true, {
    errorMap: () => ({
      message:
        'Debes confirmar el envío del contexto técnico (organización, usuario y ruta actual) antes de crear el ticket.',
    }),
  }),
});

export async function GET() {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;

  const { data: ticketsData, error: ticketsError } = await supabase
    .from('support_tickets')
    .select(
      'id, tenant_id, created_by, project_id, route_path, subject, status, priority, error_summary, created_at, updated_at, projects(name)'
    )
    .eq('tenant_id', profile.tenant_id)
    .order('updated_at', { ascending: false })
    .limit(50);

  if (ticketsError) {
    return NextResponse.json(
      {
        error:
          'No se pudieron cargar los tickets de soporte. Verifica que la migración 0003 esté aplicada en Supabase.',
      },
      { status: 500 }
    );
  }

  const ticketIds = (ticketsData ?? []).map((t) => t.id as string);
  let messagesByTicket = new Map<string, SupportMessageRecord[]>();

  if (ticketIds.length > 0) {
    const { data: messagesData } = await supabase
      .from('support_messages')
      .select('id, ticket_id, tenant_id, sender_type, sender_id, body, attachment_path, created_at')
      .eq('tenant_id', profile.tenant_id)
      .in('ticket_id', ticketIds)
      .order('created_at', { ascending: true });

    messagesByTicket = new Map<string, SupportMessageRecord[]>();
    for (const row of messagesData ?? []) {
      const list = messagesByTicket.get(row.ticket_id as string) ?? [];
      list.push(row as SupportMessageRecord);
      messagesByTicket.set(row.ticket_id as string, list);
    }
  }

  const tickets: SupportTicketRecord[] = (ticketsData ?? []).map((row) => {
    const proj = row.projects as { name?: string } | Array<{ name?: string }> | null | undefined;
    const projectName = Array.isArray(proj) ? proj[0]?.name ?? null : proj?.name ?? null;
    return {
      id: row.id as string,
      tenant_id: row.tenant_id as string,
      created_by: row.created_by as string,
      project_id: (row.project_id as string | null) ?? null,
      project_name: projectName,
      route_path: row.route_path as string,
      subject: row.subject as string,
      status: row.status as SupportTicketRecord['status'],
      priority: row.priority as SupportTicketRecord['priority'],
      error_summary: (row.error_summary as string | null) ?? null,
      created_at: row.created_at as string,
      updated_at: row.updated_at as string,
      messages: messagesByTicket.get(row.id as string) ?? [],
    };
  });

  const schedule = await getSupportScheduleStatusServer();
  return NextResponse.json({ tickets, schedule });
}

export async function POST(request: Request) {
  const auth = await requireTenantUser();
  if ('error' in auth) return auth.error;

  const { supabase, profile } = auth;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'El cuerpo de la solicitud debe ser JSON válido.' },
      { status: 400 }
    );
  }

  const parsed = createTicketSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? 'Datos inválidos para crear el ticket.',
      },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Validate attachment path belongs strictly to this tenant folder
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

  // Validate project belongs to tenant if provided
  if (data.projectId) {
    const { data: projectRow } = await supabase
      .from('projects')
      .select('id')
      .eq('id', data.projectId)
      .eq('tenant_id', profile.tenant_id)
      .maybeSingle();

    if (!projectRow) {
      return NextResponse.json(
        { error: 'El proyecto seleccionado no pertenece a tu organización.' },
        { status: 403 }
      );
    }
  }

  const schedule = await getSupportScheduleStatusServer();

  const { data: ticket, error: ticketError } = await supabase
    .from('support_tickets')
    .insert({
      tenant_id: profile.tenant_id,
      created_by: profile.id,
      project_id: data.projectId,
      route_path: data.routePath,
      subject: data.subject,
      status: 'waiting_support',
      priority: data.priority,
      error_summary: data.errorSummary || null,
    })
    .select(
      'id, tenant_id, created_by, project_id, route_path, subject, status, priority, error_summary, created_at, updated_at'
    )
    .single();

  if (ticketError || !ticket) {
    return NextResponse.json(
      {
        error:
          'No se pudo crear el ticket de soporte. Verifica que la migración 0003 esté aplicada.',
      },
      { status: 500 }
    );
  }

  const { data: message, error: msgError } = await supabase
    .from('support_messages')
    .insert({
      ticket_id: ticket.id,
      tenant_id: profile.tenant_id,
      sender_type: 'user',
      sender_id: profile.id,
      body: data.body,
      attachment_path: data.attachmentPath || null,
    })
    .select('id, ticket_id, tenant_id, sender_type, sender_id, body, attachment_path, created_at')
    .single();

  if (msgError) {
    return NextResponse.json(
      { error: 'El ticket se creó, pero no se pudo guardar el mensaje inicial.' },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      ticket: {
        ...ticket,
        messages: message ? [message] : [],
      },
      schedule,
    },
    { status: 201 }
  );
}
