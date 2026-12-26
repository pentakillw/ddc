import { NextResponse } from 'next/server';
import { requireTenantUser } from '@/lib/supabase/api-auth';
import {
  getLegacyRolePermissions,
  hasPermissionInSet,
  type PermissionKey,
  type RbacAction,
  type RbacModule,
} from '@/lib/rbac';

/**
 * Server-side RBAC guard for tenant API routes.
 * Verifies dynamic tenant_members -> role_permissions first, with safe fallback
 * to legacy profiles.role when dynamic tables are not yet populated for that user.
 */
export async function requireTenantPermission(
  module: RbacModule,
  action: RbacAction
) {
  const auth = await requireTenantUser();
  if (auth.error) {
    return { error: auth.error };
  }

  const { supabase, user, profile } = auth;

  const { data: memberRow, error: memberError } = await supabase
    .from('tenant_members')
    .select(
      'id, is_owner, is_active, role_id, roles(id, is_owner, role_permissions(permissions(module, action)))'
    )
    .eq('tenant_id', profile.tenant_id)
    .eq('user_id', user.id)
    .maybeSingle();

  let grantedPermissions = new Set<PermissionKey>();

  if (!memberError && memberRow) {
    if (!memberRow.is_active) {
      return {
        error: NextResponse.json(
          { error: 'Tu membresía en esta organización está desactivada.' },
          { status: 403 }
        ),
      };
    }
    const roleJoin = memberRow.roles as
      | {
          is_owner?: boolean;
          role_permissions?: Array<{
            permissions?:
              | { module: RbacModule; action: RbacAction }
              | Array<{ module: RbacModule; action: RbacAction }>
              | null;
          }>;
        }
      | Array<{
          is_owner?: boolean;
          role_permissions?: Array<{
            permissions?:
              | { module: RbacModule; action: RbacAction }
              | Array<{ module: RbacModule; action: RbacAction }>
              | null;
          }>;
        }>
      | null;

    const roleObj = Array.isArray(roleJoin) ? roleJoin[0] : roleJoin;

    if (memberRow.is_owner || roleObj?.is_owner) {
      grantedPermissions = new Set(getLegacyRolePermissions('admin'));
    } else if (roleObj?.role_permissions) {
      for (const rp of roleObj.role_permissions) {
        const perm = Array.isArray(rp.permissions)
          ? rp.permissions[0]
          : rp.permissions;
        if (perm?.module && perm?.action) {
          grantedPermissions.add(`${perm.module}:${perm.action}`);
        }
      }
    }
  } else {
    grantedPermissions = new Set(getLegacyRolePermissions(profile.role));
  }

  if (!hasPermissionInSet(grantedPermissions, module, action)) {
    return {
      error: NextResponse.json(
        {
          error: `Permiso insuficiente: se requiere "${module}:${action}" para ejecutar esta acción.`,
        },
        { status: 403 }
      ),
    };
  }

  return {
    ...auth,
    permissions: grantedPermissions,
  };
}
