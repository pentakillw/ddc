import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const createCouponSchema = z.object({
  action: z.literal('create').optional().default('create'),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,40}$/, 'Usa solo letras, números, guiones o guion bajo (3-40 caracteres).'),
  description: z.string().trim().max(300).optional().default(''),
  discountType: z.enum(['percent', 'fixed_mxn']),
  discountValue: z.coerce.number().positive('El valor del descuento debe ser mayor a 0.'),
  maxRedemptions: z.coerce.number().int().positive().nullable().optional(),
  durationMonths: z.coerce.number().int().positive().nullable().optional(),
  validUntil: z.string().trim().optional().nullable(),
  appliesToPlans: z
    .array(z.enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo']))
    .min(1)
    .optional()
    .default(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo']),
});

const redeemCouponSchema = z.object({
  action: z.literal('redeem'),
  couponId: z.string().uuid(),
  tenantId: z.string().uuid(),
  notes: z.string().trim().max(300).optional().default(''),
});

const patchCouponSchema = z.object({
  couponId: z.string().uuid(),
  isActive: z.boolean(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: coupons, error }, { data: redemptions }, { data: orgs }] = await Promise.all([
    adminClient.from('coupons').select('*').order('created_at', { ascending: false }),
    adminClient
      .from('coupon_redemptions')
      .select('id, coupon_id, tenant_id, applied_by_email, notes, redeemed_at')
      .order('redeemed_at', { ascending: false })
      .limit(100),
    adminClient.from('organizations').select('id, name'),
  ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron consultar los cupones.' },
      { status: 500 }
    );
  }

  const orgNameById = new Map<string, string>();
  for (const o of orgs ?? []) orgNameById.set(String(o.id), String(o.name));

  const couponCodeById = new Map<string, string>();
  for (const c of coupons ?? []) couponCodeById.set(String(c.id), String(c.code));

  return NextResponse.json({
    coupons: coupons ?? [],
    redemptions: (redemptions ?? []).map((r) => ({
      ...r,
      tenant_name: orgNameById.get(String(r.tenant_id)) ?? 'Organización',
      coupon_code: couponCodeById.get(String(r.coupon_id)) ?? 'CUPÓN',
    })),
  });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const { admin, adminClient } = auth;

  if (body && typeof body === 'object' && (body as { action?: string }).action === 'redeem') {
    const parsed = redeemCouponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
        { status: 400 }
      );
    }

    const { couponId, tenantId, notes } = parsed.data;
    const { data: coupon } = await adminClient
      .from('coupons')
      .select('id, code, is_active, max_redemptions, times_redeemed, valid_until')
      .eq('id', couponId)
      .maybeSingle();

    if (!coupon || !coupon.is_active) {
      return NextResponse.json({ error: 'Cupón inactivo o no encontrado.' }, { status: 400 });
    }
    if (coupon.valid_until && new Date(coupon.valid_until).getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'Este cupón ya expiró y no puede aplicarse.' },
        { status: 409 }
      );
    }
    if (
      coupon.max_redemptions !== null &&
      Number(coupon.times_redeemed) >= Number(coupon.max_redemptions)
    ) {
      return NextResponse.json(
        { error: 'Este cupón ya alcanzó su límite máximo de usos.' },
        { status: 409 }
      );
    }

    const { error: insertErr } = await adminClient.from('coupon_redemptions').insert({
      coupon_id: couponId,
      tenant_id: tenantId,
      applied_by_email: admin.email,
      notes: notes || null,
    });

    if (insertErr) {
      return NextResponse.json(
        {
          error: insertErr.message.includes('uq_coupon_redemptions')
            ? 'Este cupón ya fue aplicado anteriormente a esa organización.'
            : insertErr.message,
        },
        { status: 400 }
      );
    }

    await adminClient
      .from('coupons')
      .update({ times_redeemed: Number(coupon.times_redeemed) + 1 })
      .eq('id', couponId);

    await recordPlatformAuditLog({
      actorUserId: admin.userId,
      actorEmail: admin.email,
      targetType: 'coupon_redemption',
      targetId: tenantId,
      action: 'coupon_applied_to_tenant',
      reason: notes || `Cupón ${coupon.code}`,
      afterData: { coupon_id: couponId, coupon_code: coupon.code, tenant_id: tenantId },
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const parsed = createCouponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos del cupón inválidos.' },
      { status: 400 }
    );
  }

  if (parsed.data.discountType === 'percent' && parsed.data.discountValue > 100) {
    return NextResponse.json(
      { error: 'Un descuento porcentual no puede superar el 100%.' },
      { status: 400 }
    );
  }

  let validUntilIso: string | null = null;
  if (parsed.data.validUntil) {
    const rawDate = parsed.data.validUntil.trim();
    const dateObj = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? new Date(`${rawDate}T23:59:59-06:00`)
      : new Date(rawDate);
    if (Number.isNaN(dateObj.getTime())) {
      return NextResponse.json(
        { error: 'Fecha de vencimiento inválida para el cupón.' },
        { status: 400 }
      );
    }
    validUntilIso = dateObj.toISOString();
  }

  const { data: created, error } = await adminClient
    .from('coupons')
    .insert({
      code: parsed.data.code,
      description: parsed.data.description || null,
      discount_type: parsed.data.discountType,
      discount_value: parsed.data.discountValue,
      max_redemptions: parsed.data.maxRedemptions ?? null,
      duration_months: parsed.data.durationMonths ?? null,
      valid_until: validUntilIso,
      applies_to_plans: parsed.data.appliesToPlans,
      is_active: true,
      created_by: admin.userId,
    })
    .select('*')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo crear el cupón.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'coupon',
    targetId: String(created.id),
    action: 'coupon_created',
    afterData: {
      code: created.code,
      discount_type: created.discount_type,
      discount_value: created.discount_value,
    },
  });

  return NextResponse.json({ ok: true, coupon: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchCouponSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const { error } = await adminClient
    .from('coupons')
    .update({ is_active: parsed.data.isActive })
    .eq('id', parsed.data.couponId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'coupon',
    targetId: parsed.data.couponId,
    action: parsed.data.isActive ? 'coupon_activated' : 'coupon_deactivated',
    afterData: { is_active: parsed.data.isActive },
  });

  return NextResponse.json({ ok: true });
}
