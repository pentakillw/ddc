import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  RBAC_ACTIONS,
  RBAC_MODULES,
  hasPermissionInSet,
  slugifyRoleName,
  type DynamicRoleRecord,
  type PermissionKey,
  type TenantMemberRecord,
} from '@/lib/rbac';
import { requireTenantPermission } from '@/lib/rbac-server';
import type { UserRole } from '@/lib/domain/types';

export const dynamic = 'force-dynamic';

const validModules = new Set<string>(RBAC_MODULES.map((m) => m.key));
const validActions = new Set<string>(RBAC_ACTIONS.map((a) => a.key));

const createRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre del rol debe tener al menos 2 caracteres.')
    .max(80),
  description: z.string().trim().max(300).optional().default(''),
  permissions: z
    .array(z.string())
    .min(1, 'Selecciona al menos un permiso para el rol.')
    .refine(
      (list) =>
        list.every((item) => {
          const [mod, act] = item.split(':');
          return Boolean(mod && act && validModules.has(mod) && validActions.has(act));
        }),
      'Uno o más permisos seleccionados son inválidos.'
    ),
});

export async function GET() {
  const auth = await requireTenantPermission('roles', 'read');
  if ('error' in auth && auth.error) {
    return auth.error;
  }

  const { supabase, profile, permissions } = auth;
  const canManageRoles = hasPermissionInSet(permissions, 'roles', 'manage');

  const [{ data: rolesData, error: rolesError }, { data: membersData }, { data: profilesData }] =
    await Promise.all([
      supabase
        .from('roles')
        .select(
          'id, tenant_id, slug, name, description, is_system, is_owner, created_at, role_permissions(permissions(module, action))'
        )
        .eq('tenant_id', profile.tenant_id)
        .order('is_owner', { ascending: false })
        .order('name', { ascending: true }),
      supabase
        .from('tenant_members')
        .select('id, tenant_id, user_id, role_id, is_owner, is_active, created_at')
        .eq('tenant_id', profile.tenant_id)
        .order('is_owner', { ascending: false })
        .order('created_at', { ascending: true }),
      supabase
        .from('profiles')
        .select('id, full_name, role, is_active')
        .eq('tenant_id', profile.tenant_id),
    ]);

  if (rolesError) {
    return NextResponse.json(
      {
        error:
          'No se pudieron consultar los roles dinámicos. Verifica que la migración 0004 esté aplicada en Supabase.',
      },
      { status: 500 }
    );
  }

  const memberCountByRole = new Map<string, number>();
  for (const m of membersData ?? []) {
    const rid = m.role_id as string;
    memberCountByRole.set(rid, (memberCountByRole.get(rid) ?? 0) + 1);
  }

  const roleNameById = new Map<string, string>();
  const roles: DynamicRoleRecord[] = (rolesData ?? []).map((r) => {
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

  const members: TenantMemberRecord[] = (membersData ?? []).map((m) => {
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

  return NextResponse.json({
    roles,
    members,
    canManageRoles,
  });
}

export async function POST(request: Request) {
  const auth = await requireTenantPermission('roles', 'manage');
  if ('error' in auth && auth.error) {
    return auth.error;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = createRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos para el rol.' },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;
  const slug = slugifyRoleName(parsed.data.name);
  if (slug.length < 2) {
    return NextResponse.json(
      { error: 'El nombre del rol debe contener caracteres alfanuméricos válidos.' },
      { status: 400 }
    );
  }

  const { data: createdRole, error: roleError } = await supabase
    .from('roles')
    .insert({
      tenant_id: profile.tenant_id,
      slug,
      name: parsed.data.name,
      description: parsed.data.description || null,
      is_system: false,
      is_owner: false,
    })
    .select('id, tenant_id, slug, name, description, is_system, is_owner, created_at')
    .single();

  if (roleError || !createdRole) {
    const duplicate = roleError?.code === '23505';
    return NextResponse.json(
      {
        error: duplicate
          ? 'Ya existe un rol con un nombre o identificador similar en tu organización.'
          : roleError?.message || 'No se pudo crear el rol.',
      },
      { status: duplicate ? 409 : 400 }
    );
  }

  // Resolve permission IDs from catalog
  const { data: permCatalog } = await supabase
    .from('permissions')
    .select('id, module, action');

  const wantedSet = new Set(parsed.data.permissions);
  const matchedIds = (permCatalog ?? [])
    .filter((p) => wantedSet.has(`${p.module}:${p.action}`))
    .map((p) => p.id as string);

  if (matchedIds.length > 0) {
    const { error: permErr } = await supabase.from('role_permissions').insert(
      matchedIds.map((permissionId) => ({
        role_id: createdRole.id,
        permission_id: permissionId,
        tenant_id: profile.tenant_id,
      }))
    );
    if (permErr) {
      return NextResponse.json(
        { error: permErr.message || 'El rol fue creado, pero falló la asignación de permisos.' },
        { status: 500 }
      );
    }
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'role',
    entity_id: createdRole.id,
    action: 'role_created',
    after_data: {
      name: createdRole.name,
      slug: createdRole.slug,
      permissions: parsed.data.permissions,
    },
  });

  return NextResponse.json(
    {
      ok: true,
      role: {
        ...createdRole,
        permissions: parsed.data.permissions,
        member_count: 0,
      },
    },
    { status: 201 }
  );
}
