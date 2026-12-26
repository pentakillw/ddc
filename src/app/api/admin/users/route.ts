import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  isFounder: z.boolean().optional(),
  founderNote: z.string().trim().max(400).optional(),
  isActive: z.boolean().optional(),
});

const managePlatformAdminSchema = z.object({
  email: z.string().trim().email('Correo inválido.'),
  fullName: z.string().trim().max(120).optional().default(''),
  role: z.enum(['super_admin', 'platform_admin', 'support_agent']).default('support_agent'),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: profiles }, { data: orgs }, { data: platformAdmins }, authListRes] =
    await Promise.all([
      adminClient
        .from('profiles')
        .select('id, tenant_id, full_name, role, phone, is_active, is_founder, founder_granted_at, founder_note, created_at')
        .order('created_at', { ascending: false }),
      adminClient.from('organizations').select('id, name, is_founder'),
      adminClient
        .from('platform_admins')
        .select('user_id, email, full_name, role, is_active, created_at')
        .order('created_at', { ascending: false }),
      adminClient.auth.admin.listUsers({ page: 1, perPage: 500 }),
    ]);

  const orgMap = new Map<string, { name: string; isFounder: boolean }>();
  for (const o of orgs ?? []) {
    orgMap.set(String(o.id), { name: String(o.name), isFounder: Boolean(o.is_founder) });
  }

  const emailByUserId = new Map<string, { email: string; lastSignInAt: string | null }>();
  for (const u of authListRes.data?.users ?? []) {
    emailByUserId.set(u.id, {
      email: u.email ?? '',
      lastSignInAt: u.last_sign_in_at ?? null,
    });
  }

  const users = (profiles ?? []).map((p) => {
    const org = orgMap.get(String(p.tenant_id));
    const authUser = emailByUserId.get(String(p.id));
    return {
      id: String(p.id),
      tenant_id: String(p.tenant_id),
      organization_name: org?.name ?? 'Sin organización',
      organization_is_founder: org?.isFounder ?? false,
      email: authUser?.email ?? '',
      last_sign_in_at: authUser?.lastSignInAt ?? null,
      full_name: String(p.full_name ?? ''),
      role: String(p.role ?? 'viewer'),
      phone: (p.phone as string | null) ?? null,
      is_active: Boolean(p.is_active),
      is_founder: Boolean(p.is_founder),
      founder_granted_at: (p.founder_granted_at as string | null) ?? null,
      founder_note: (p.founder_note as string | null) ?? null,
      created_at: String(p.created_at),
    };
  });

  return NextResponse.json({
    users,
    platformAdmins: platformAdmins ?? [],
  });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const { userId, isFounder, founderNote, isActive } = parsed.data;

  const { data: before } = await adminClient
    .from('profiles')
    .select('id, full_name, is_active, is_founder, founder_note')
    .eq('id', userId)
    .maybeSingle();

  if (!before) {
    return NextResponse.json({ error: 'Usuario no encontrado.' }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof isFounder === 'boolean') {
    updates.is_founder = isFounder;
    updates.founder_granted_at = isFounder ? new Date().toISOString() : null;
    updates.founder_note = isFounder ? founderNote?.trim() || 'Miembro Fundador DDC' : null;
  }
  if (typeof isActive === 'boolean') {
    updates.is_active = isActive;
  }

  if (Object.keys(updates).length > 0) {
    const { error } = await adminClient.from('profiles').update(updates).eq('id', userId);
    if (error) {
      return NextResponse.json(
        { error: error.message || 'No se pudo actualizar el usuario.' },
        { status: 400 }
      );
    }
  }

  const action =
    typeof isFounder === 'boolean'
      ? isFounder
        ? 'user_founder_granted'
        : 'user_founder_revoked'
      : isActive === false
        ? 'user_deactivated'
        : 'user_activated';

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'profile',
    targetId: userId,
    action,
    reason: founderNote || null,
    beforeData: before as Record<string, unknown>,
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  if (auth.admin.role !== 'super_admin' && auth.admin.role !== 'platform_admin') {
    return NextResponse.json(
      { error: 'Solo super_admin o platform_admin pueden gestionar operadores de /admin.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = managePlatformAdminSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const emailLower = parsed.data.email.toLowerCase();

  const { data: authUsers } = await adminClient.auth.admin.listUsers({ page: 1, perPage: 500 });
  const targetUser = (authUsers?.users ?? []).find(
    (u) => (u.email ?? '').toLowerCase() === emailLower
  );

  if (!targetUser) {
    return NextResponse.json(
      {
        error:
          'No existe una cuenta registrada en Auth con ese correo. El usuario debe registrarse primero.',
      },
      { status: 404 }
    );
  }

  const { error } = await adminClient.from('platform_admins').upsert(
    {
      user_id: targetUser.id,
      email: emailLower,
      full_name: parsed.data.fullName || targetUser.user_metadata?.full_name || emailLower,
      role: parsed.data.role,
      is_active: parsed.data.isActive,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudo guardar el administrador de plataforma.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'platform_admin',
    targetId: targetUser.id,
    action: parsed.data.isActive ? 'platform_admin_upserted' : 'platform_admin_deactivated',
    afterData: { email: emailLower, role: parsed.data.role, is_active: parsed.data.isActive },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
