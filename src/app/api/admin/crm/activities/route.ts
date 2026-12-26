import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const createActivitySchema = z.object({
  activityType: z.enum(['call', 'email', 'meeting', 'whatsapp', 'note', 'task']).default('task'),
  subject: z.string().trim().min(2, 'Asunto requerido.').max(200),
  description: z.string().trim().max(2000).optional().default(''),
  status: z.enum(['pending', 'completed']).default('pending'),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  dueAt: z.string().trim().optional().nullable(),
  dealId: z.string().uuid().optional().nullable(),
  tenantId: z.string().uuid().optional().nullable(),
});

const patchActivitySchema = z.object({
  activityId: z.string().uuid(),
  status: z.enum(['pending', 'completed', 'canceled']),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;
  const [{ data: activities, error }, { data: deals }, { data: orgs }] = await Promise.all([
    adminClient
      .from('crm_activities')
      .select('*')
      .order('status', { ascending: false }) // pending first
      .order('due_at', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(250),
    adminClient.from('crm_deals').select('id, title, company_name'),
    adminClient.from('organizations').select('id, name'),
  ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron consultar las actividades.' },
      { status: 500 }
    );
  }

  const dealMap = new Map<string, string>();
  for (const d of deals ?? []) {
    dealMap.set(String(d.id), `${d.company_name} — ${d.title}`);
  }
  const orgMap = new Map<string, string>();
  for (const o of orgs ?? []) {
    orgMap.set(String(o.id), String(o.name));
  }

  return NextResponse.json({
    activities: (activities ?? []).map((a) => ({
      ...a,
      deal_label: a.deal_id ? dealMap.get(String(a.deal_id)) ?? null : null,
      tenant_name: a.tenant_id ? orgMap.get(String(a.tenant_id)) ?? null : null,
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createActivitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de actividad inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  let dueAtIso: string | null = null;
  if (d.dueAt) {
    const rawDue = d.dueAt.trim();
    // Treat timezone-naive datetime-local values as America/Mexico_City (-06:00)
    const dueDate = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(rawDue)
      ? new Date(`${rawDue}-06:00`)
      : new Date(rawDue);
    if (Number.isNaN(dueDate.getTime())) {
      return NextResponse.json(
        { error: 'Fecha límite inválida. Selecciona una fecha y hora válidas.' },
        { status: 400 }
      );
    }
    dueAtIso = dueDate.toISOString();
  }

  const { data: created, error } = await adminClient
    .from('crm_activities')
    .insert({
      activity_type: d.activityType,
      subject: d.subject,
      description: d.description || null,
      status: d.status,
      priority: d.priority,
      due_at: dueAtIso,
      completed_at: d.status === 'completed' ? new Date().toISOString() : null,
      deal_id: d.dealId || null,
      tenant_id: d.tenantId || null,
      owner_email: admin.email,
      created_by_email: admin.email,
    })
    .select('*')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo registrar la actividad.' },
      { status: 400 }
    );
  }

  // Update last_contact_at on csm_accounts if linked to a tenant
  if (d.tenantId && d.activityType !== 'task') {
    await adminClient.from('csm_accounts').upsert(
      {
        tenant_id: d.tenantId,
        last_contact_at: new Date().toISOString(),
        updated_by_email: admin.email,
      },
      { onConflict: 'tenant_id' }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'crm_activity',
    targetId: String(created.id),
    action: `crm_activity_${d.activityType}_created`,
    reason: d.subject,
  });

  return NextResponse.json({ ok: true, activity: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchActivitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const updates: Record<string, unknown> = {
    status: parsed.data.status,
    completed_at: parsed.data.status === 'completed' ? new Date().toISOString() : null,
  };

  const { error } = await adminClient
    .from('crm_activities')
    .update(updates)
    .eq('id', parsed.data.activityId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'crm_activity',
    targetId: parsed.data.activityId,
    action: `crm_activity_${parsed.data.status}`,
  });

  return NextResponse.json({ ok: true });
}
