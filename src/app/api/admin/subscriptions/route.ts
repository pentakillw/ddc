import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const updateSubSchema = z.object({
  subscriptionId: z.string().uuid(),
  status: z.enum(['trialing', 'active', 'past_due', 'paused', 'canceled']).optional(),
  billingCycle: z.enum(['monthly', 'annual']).optional(),
  planSlug: z
    .enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'])
    .optional(),
  currentPeriodEnd: z.string().datetime().optional(),
  notes: z.string().trim().max(500).optional(),
  reason: z.string().trim().min(3, 'Indica un motivo para auditar el cambio manual.').max(300),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: subs, error }, { data: orgs }, { data: plans }] = await Promise.all([
    adminClient
      .from('subscriptions')
      .select(
        'id, tenant_id, plan_id, status, billing_cycle, provider, current_period_start, current_period_end, cancel_at_period_end, notes, updated_at'
      )
      .order('updated_at', { ascending: false }),
    adminClient.from('organizations').select('id, name'),
    adminClient.from('plans').select('id, slug, name, monthly_price_mxn, annual_price_mxn'),
  ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron consultar suscripciones.' },
      { status: 500 }
    );
  }

  const orgMap = new Map((orgs ?? []).map((o) => [o.id as string, o.name as string]));
  const planMap = new Map(
    (plans ?? []).map((p) => [
      p.id as string,
      {
        slug: p.slug as string,
        name: p.name as string,
        monthlyPriceMxn: Number(p.monthly_price_mxn),
        annualPriceMxn: Number(p.annual_price_mxn),
      },
    ])
  );

  const items = (subs ?? []).map((s) => {
    const plan = planMap.get(s.plan_id as string);
    return {
      id: s.id as string,
      tenant_id: s.tenant_id as string,
      tenant_name: orgMap.get(s.tenant_id as string) ?? 'Organización',
      plan_slug: plan?.slug ?? '',
      plan_name: plan?.name ?? 'Plan',
      status: s.status as string,
      billing_cycle: s.billing_cycle as 'monthly' | 'annual',
      provider: s.provider as string,
      current_period_start: s.current_period_start as string,
      current_period_end: s.current_period_end as string,
      notes: (s.notes as string | null) ?? null,
    };
  });

  return NextResponse.json({ subscriptions: items });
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

  const parsed = updateSubSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const { subscriptionId, status, billingCycle, planSlug, currentPeriodEnd, notes, reason } =
    parsed.data;

  const { data: existing } = await adminClient
    .from('subscriptions')
    .select('id, tenant_id, plan_id, status, billing_cycle, current_period_end, notes')
    .eq('id', subscriptionId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Suscripción no encontrada.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (status) updates.status = status;
  if (billingCycle) updates.billing_cycle = billingCycle;
  if (currentPeriodEnd) updates.current_period_end = currentPeriodEnd;
  if (notes !== undefined) updates.notes = notes || null;

  if (planSlug) {
    const { data: planRow } = await adminClient
      .from('plans')
      .select('id')
      .eq('slug', planSlug)
      .maybeSingle();
    if (planRow?.id) {
      updates.plan_id = planRow.id;
    }
  }

  const { error: updError } = await adminClient
    .from('subscriptions')
    .update(updates)
    .eq('id', subscriptionId);

  if (updError) {
    return NextResponse.json(
      { error: updError.message || 'No se pudo actualizar la suscripción.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'subscription',
    targetId: subscriptionId,
    action: 'subscription_manual_update',
    reason,
    beforeData: existing as Record<string, unknown>,
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}
