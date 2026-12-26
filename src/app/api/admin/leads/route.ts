import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const updateLeadSchema = z.object({
  source: z.enum(['contact', 'public_chat']),
  id: z.string().uuid(),
  status: z.enum(['nuevo', 'contactado', 'cerrado']),
});

function mapPublicLeadStatusToCanonical(status: string): 'nuevo' | 'contactado' | 'cerrado' {
  if (status === 'contacted') return 'contactado';
  if (status === 'archived') return 'cerrado';
  return 'nuevo';
}

function mapCanonicalToPublicLeadStatus(status: 'nuevo' | 'contactado' | 'cerrado'): string {
  if (status === 'contactado') return 'contacted';
  if (status === 'cerrado') return 'archived';
  return 'new';
}

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: contactRows }, { data: chatRows }] = await Promise.all([
    adminClient
      .from('contact_requests')
      .select(
        'id, reference_id, full_name, organization, email, phone, request_type, message, status, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(200),
    adminClient
      .from('support_public_leads')
      .select(
        'id, reference_code, full_name, organization, email, phone, inquiry_type, message, source_route, status, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  const leads = [
    ...(contactRows ?? []).map((r) => ({
      id: r.id as string,
      source: 'contact' as const,
      reference: r.reference_id as string,
      full_name: r.full_name as string,
      organization: (r.organization as string | null) ?? '',
      email: r.email as string,
      phone: (r.phone as string | null) ?? '',
      category: r.request_type as string,
      message: r.message as string,
      source_route: '/contacto',
      status: (r.status as 'nuevo' | 'contactado' | 'cerrado') ?? 'nuevo',
      created_at: r.created_at as string,
    })),
    ...(chatRows ?? []).map((r) => ({
      id: r.id as string,
      source: 'public_chat' as const,
      reference: r.reference_code as string,
      full_name: r.full_name as string,
      organization: (r.organization as string | null) ?? '',
      email: r.email as string,
      phone: (r.phone as string | null) ?? '',
      category: r.inquiry_type as string,
      message: r.message as string,
      source_route: (r.source_route as string) || '/',
      status: mapPublicLeadStatusToCanonical(String(r.status ?? 'new')),
      created_at: r.created_at as string,
    })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return NextResponse.json({ leads });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const { source, id, status } = parsed.data;

  if (source === 'contact') {
    const { error } = await adminClient
      .from('contact_requests')
      .update({ status })
      .eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  } else {
    const { error } = await adminClient
      .from('support_public_leads')
      .update({ status: mapCanonicalToPublicLeadStatus(status) })
      .eq('id', id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: source === 'contact' ? 'contact_request' : 'support_public_lead',
    targetId: id,
    action: 'lead_status_updated',
    afterData: { status },
  });

  return NextResponse.json({ ok: true });
}
