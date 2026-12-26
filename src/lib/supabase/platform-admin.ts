import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from './server';
import { createSupabaseAdminClient } from './admin';

export interface PlatformAdminContext {
  userId: string;
  email: string;
  fullName: string;
  role: 'super_admin' | 'platform_admin' | 'support_agent';
}

/**
 * Verifies platform admin identity strictly on the server.
 * Checks `platform_admins` table (via service role or authenticated self-policy)
 * OR verified JWT `app_metadata.platform_role` (never `user_metadata`).
 */
export async function getPlatformAdminSession(): Promise<{
  supabaseConfigured: boolean;
  authenticated: boolean;
  admin: PlatformAdminContext | null;
}> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { supabaseConfigured: false, authenticated: false, admin: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabaseConfigured: true, authenticated: false, admin: null };
  }

  // 1) Check platform_admins table (preferred authoritative source)
  const adminClient = createSupabaseAdminClient();
  const lookupClient = adminClient ?? supabase;

  const { data: paRow } = await lookupClient
    .from('platform_admins')
    .select('user_id, email, full_name, role, is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (paRow && paRow.is_active) {
    return {
      supabaseConfigured: true,
      authenticated: true,
      admin: {
        userId: user.id,
        email: (paRow.email as string) || user.email || '',
        fullName: (paRow.full_name as string) || user.email || 'Administrador DDC',
        role: paRow.role as PlatformAdminContext['role'],
      },
    };
  }

  // 2) Fallback: verified server-side JWT app_metadata claim (set only by service_role)
  const appMetaRole = user.app_metadata?.platform_role;
  if (
    appMetaRole === 'super_admin' ||
    appMetaRole === 'platform_admin' ||
    appMetaRole === 'support_agent'
  ) {
    return {
      supabaseConfigured: true,
      authenticated: true,
      admin: {
        userId: user.id,
        email: user.email || '',
        fullName:
          (typeof user.user_metadata?.full_name === 'string'
            ? user.user_metadata.full_name
            : user.email) || 'Administrador DDC',
        role: appMetaRole,
      },
    };
  }

  return { supabaseConfigured: true, authenticated: true, admin: null };
}

export async function requirePlatformAdmin() {
  const session = await getPlatformAdminSession();

  if (!session.supabaseConfigured) {
    return {
      error: NextResponse.json(
        { error: 'Supabase no está configurado en el servidor.' },
        { status: 503 }
      ),
    };
  }

  if (!session.authenticated) {
    return {
      error: NextResponse.json(
        { error: 'Se requiere iniciar sesión con una cuenta de administración interna.' },
        { status: 401 }
      ),
    };
  }

  if (!session.admin) {
    return {
      error: NextResponse.json(
        { error: 'Acceso denegado. Esta ruta es exclusiva para administradores globales de DDC.' },
        { status: 403 }
      ),
    };
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return {
      error: NextResponse.json(
        {
          error:
            'Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor para operaciones del panel interno.',
        },
        { status: 503 }
      ),
    };
  }

  return {
    admin: session.admin,
    adminClient,
  };
}

export async function recordPlatformAuditLog(params: {
  actorUserId: string;
  actorEmail: string;
  targetType: string;
  targetId: string;
  action: string;
  reason?: string | null;
  beforeData?: Record<string, unknown> | null;
  afterData?: Record<string, unknown> | null;
}) {
  const adminClient = createSupabaseAdminClient();
  if (!adminClient) return;

  await adminClient.from('platform_audit_logs').insert({
    actor_user_id: params.actorUserId,
    actor_email: params.actorEmail,
    target_type: params.targetType,
    target_id: params.targetId,
    action: params.action,
    reason: params.reason ?? null,
    before_data: params.beforeData ?? null,
    after_data: params.afterData ?? null,
  });
}
