import React from 'react';
import { getWorkspaceContext } from '@/lib/data/queries';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  getLegacyRolePermissions,
  hasPermissionInSet,
  type DynamicRoleRecord,
  type PermissionKey,
  type TenantMemberRecord,
} from '@/lib/rbac';
import { RolesClient } from '@/components/settings/roles-client';
import type { UserRole } from '@/lib/domain/types';

export const dynamic = 'force-dynamic';

export default async function SettingsRolesPage() {
  const ctx = await getWorkspaceContext();

  let roles: DynamicRoleRecord[] = [];
  let members: TenantMemberRecord[] = [];
  let canManageRoles = false;

  if (ctx.supabaseConfigured && ctx.authenticated && ctx.profile) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const [{ data: rolesData }, { data: membersData }, { data: profilesData }] =
        await Promise.all([
          supabase
            .from('roles')
            .select(
              'id, tenant_id, slug, name, description, is_system, is_owner, created_at, role_permissions(permissions(module, action))'
            )
            .eq('tenant_id', ctx.profile.tenant_id)
            .order('is_owner', { ascending: false })
            .order('name', { ascending: true }),
          supabase
            .from('tenant_members')
            .select('id, tenant_id, user_id, role_id, is_owner, is_active, created_at')
            .eq('tenant_id', ctx.profile.tenant_id)
            .order('is_owner', { ascending: false })
            .order('created_at', { ascending: true }),
          supabase
            .from('profiles')
            .select('id, full_name, role')
            .eq('tenant_id', ctx.profile.tenant_id),
        ]);

      const memberCountByRole = new Map<string, number>();
      for (const m of membersData ?? []) {
        const rid = m.role_id as string;
        memberCountByRole.set(rid, (memberCountByRole.get(rid) ?? 0) + 1);
      }

      const roleNameById = new Map<string, string>();
      roles = (rolesData ?? []).map((r) => {
        roleNameById.set(r.id as string, r.name as string);
        const rpList = (r.role_permissions ?? []) as Array<{
          permissions?:
            | { module: string; action: string }
            | Array<{ module: string; action: string }>
            | null;
        }>;
        const perms: PermissionKey[] = [];
        for (const rp of rpList) {
          const p = Array.isArray(rp.permissions) ? rp.permissions[0] : rp.permissions;
          if (p?.module && p?.action) {
            perms.push(`${p.module}:${p.action}` as PermissionKey);
          }
        }
        return {
          id: r.id as string,
          tenant_id: r.tenant_id as string,
          slug: r.slug as string,
          name: r.name as string,
          description: (r.description as string | null) ?? null,
          is_system: Boolean(r.is_system),
          is_owner: Boolean(r.is_owner),
          permissions: perms,
          member_count: memberCountByRole.get(r.id as string) ?? 0,
          created_at: r.created_at as string,
        };
      });

      const profileMap = new Map<string, { full_name: string; role: UserRole }>();
      for (const p of profilesData ?? []) {
        profileMap.set(p.id as string, {
          full_name: p.full_name as string,
          role: p.role as UserRole,
        });
      }

      members = (membersData ?? []).map((m) => {
        const p = profileMap.get(m.user_id as string);
        return {
          id: m.id as string,
          tenant_id: m.tenant_id as string,
          user_id: m.user_id as string,
          full_name: p?.full_name ?? 'Usuario del tenant',
          legacy_role: p?.role ?? 'client_viewer',
          role_id: m.role_id as string,
          role_name: roleNameById.get(m.role_id as string) ?? 'Sin rol',
          is_owner: Boolean(m.is_owner),
          is_active: Boolean(m.is_active),
          created_at: m.created_at as string,
        };
      });

      const ownMember = members.find((m) => m.user_id === ctx.profile?.id && m.is_active);
      if (ownMember) {
        if (ownMember.is_owner) {
          canManageRoles = true;
        } else {
          const ownRole = roles.find((r) => r.id === ownMember.role_id);
          canManageRoles = ownRole
            ? ownRole.is_owner || hasPermissionInSet(ownRole.permissions, 'roles', 'manage')
            : false;
        }
      } else {
        canManageRoles = hasPermissionInSet(
          getLegacyRolePermissions(ctx.profile.role),
          'roles',
          'manage'
        );
      }
    }
  }

  return (
    <RolesClient
      initialRoles={roles}
      initialMembers={members}
      canManageRoles={canManageRoles}
      authenticated={ctx.authenticated}
      supabaseConfigured={ctx.supabaseConfigured}
    />
  );
}
