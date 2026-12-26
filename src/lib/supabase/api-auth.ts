import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from './server';
import type { UserRole } from '@/lib/domain/types';

export async function requireTenantUser(allowedRoles?: UserRole[]) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      error: NextResponse.json(
        {
          error:
            'Supabase no está configurado. Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local.',
        },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: NextResponse.json(
        { error: 'Se requiere iniciar sesión para realizar esta operación.' },
        { status: 401 }
      ),
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, tenant_id, full_name, role, is_active, organizations(name)')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || !profile.is_active) {
    return {
      error: NextResponse.json(
        { error: 'Tu usuario no tiene un perfil de organización activo en DDC.' },
        { status: 403 }
      ),
    };
  }

  const role = profile.role as UserRole;
  if (allowedRoles && !allowedRoles.includes(role)) {
    return {
      error: NextResponse.json(
        { error: `Tu rol (${role}) no tiene permisos para ejecutar esta acción.` },
        { status: 403 }
      ),
    };
  }

  const orgJoin = profile.organizations as { name?: string } | Array<{ name?: string }> | null | undefined;
  const organizationName = Array.isArray(orgJoin)
    ? orgJoin[0]?.name ?? 'DDC'
    : orgJoin?.name ?? 'DDC';

  return {
    supabase,
    user,
    profile: {
      id: profile.id as string,
      tenant_id: profile.tenant_id as string,
      full_name: profile.full_name as string,
      role,
      organization_name: organizationName,
    },
  };
}
