import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const createBannerSchema = z.object({
  title: z.string().trim().min(2, 'Título requerido.').max(140),
  message: z.string().trim().min(3, 'Mensaje requerido.').max(500),
  variant: z.enum(['info', 'warning', 'success', 'critical', 'promo']).default('info'),
  placement: z.enum(['all', 'public', 'workspace']).default('all'),
  ctaLabel: z.string().trim().max(60).optional().default(''),
  ctaHref: z
    .string()
    .trim()
    .max(300)
    .refine(
      (val) => !val || val.startsWith('/') || /^https?:\/\//i.test(val),
      'El enlace CTA debe iniciar con "/", "http://" o "https://".'
    )
    .optional()
    .default(''),
  isActive: z.boolean().optional().default(true),
  dismissible: z.boolean().optional().default(true),
  priority: z.coerce.number().int().min(1).max(100).optional().default(10),
});

const patchBannerSchema = z.object({
  bannerId: z.string().uuid(),
  isActive: z.boolean().optional(),
  title: z.string().trim().min(2).max(140).optional(),
  message: z.string().trim().min(3).max(500).optional(),
  variant: z.enum(['info', 'warning', 'success', 'critical', 'promo']).optional(),
  placement: z.enum(['all', 'public', 'workspace']).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;
  const { data: banners, error } = await adminClient
    .from('site_banners')
    .select('*')
    .order('priority', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudieron consultar los banners.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ banners: banners ?? [] });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createBannerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de banner inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  const { data: created, error } = await adminClient
    .from('site_banners')
    .insert({
      title: d.title,
      message: d.message,
      variant: d.variant,
      placement: d.placement,
      cta_label: d.ctaLabel || null,
      cta_href: d.ctaHref || null,
      is_active: d.isActive,
      dismissible: d.dismissible,
      priority: d.priority,
      updated_by_email: admin.email,
    })
    .select('*')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo crear el banner.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'site_banner',
    targetId: String(created.id),
    action: 'banner_created',
    afterData: { title: d.title, placement: d.placement, variant: d.variant },
  });

  return NextResponse.json({ ok: true, banner: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchBannerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const updates: Record<string, unknown> = { updated_by_email: admin.email };
  if (typeof parsed.data.isActive === 'boolean') updates.is_active = parsed.data.isActive;
  if (parsed.data.title) updates.title = parsed.data.title;
  if (parsed.data.message) updates.message = parsed.data.message;
  if (parsed.data.variant) updates.variant = parsed.data.variant;
  if (parsed.data.placement) updates.placement = parsed.data.placement;

  const { error } = await adminClient
    .from('site_banners')
    .update(updates)
    .eq('id', parsed.data.bannerId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'site_banner',
    targetId: parsed.data.bannerId,
    action: 'banner_updated',
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const bannerId = searchParams.get('id');
  if (!bannerId) {
    return NextResponse.json({ error: 'Falta el id del banner.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const { error } = await adminClient.from('site_banners').delete().eq('id', bannerId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'site_banner',
    targetId: bannerId,
    action: 'banner_deleted',
  });

  return NextResponse.json({ ok: true });
}
