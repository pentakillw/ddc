import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  RBAC_ACTIONS,
  RBAC_MODULES,
} from '@/lib/rbac';
import { requireTenantPermission } from '@/lib/rbac-server';

export const dynamic = 'force-dynamic';

const validModules = new Set<string>(RBAC_MODULES.map((m) => m.key));
const validActions = new Set<string>(RBAC_ACTIONS.map((a) => a.key));

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  permissions: z
    .array(z.string())
    .min(1, 'El rol debe conservar al menos un permiso.')
    .refine(
      (list) =>
        list.every((item) => {
          const [mod, act] = item.split(':');
          return Boolean(mod && act && validModules.has(mod) && validActions.has(act));
        }),
      'Uno o más permisos son inválidos.'
    )
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantPermission('roles', 'manage');
  if ('error' in auth && auth.error) {
    return auth.error;
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = updateRoleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;

  const { data: existingRole } = await supabase
    .from('roles')
    .select('id, tenant_id, name, description, is_owner')
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id)
    .maybeSingle();

  if (!existingRole) {
    return NextResponse.json(
      { error: 'Rol no encontrado en tu organización.' },
      { status: 404 }
    );
  }

  if (
    existingRole.is_owner &&
    parsed.data.permissions &&
    !parsed.data.permissions.includes('roles:manage')
  ) {
    return NextResponse.json(
      {
        error:
          'El rol propietario no puede perder el permiso "roles:manage" para evitar bloqueo administrativo.',
      },
      { status: 400 }
    );
  }

  const updateFields: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
  if (parsed.data.description !== undefined)
    updateFields.description = parsed.data.description;

  if (Object.keys(updateFields).length > 0) {
    const { error: updError } = await supabase
      .from('roles')
      .update(updateFields)
      .eq('id', id)
      .eq('tenant_id', profile.tenant_id);

    if (updError) {
      return NextResponse.json(
        { error: updError.message || 'No se pudo actualizar el rol.' },
        { status: 400 }
      );
    }
  }

  if (parsed.data.permissions) {
    const { data: permCatalog } = await supabase
      .from('permissions')
      .select('id, module, action');

    const wantedSet = new Set(parsed.data.permissions);
    const matchedIds = (permCatalog ?? [])
      .filter((p) => wantedSet.has(`${p.module}:${p.action}`))
      .map((p) => p.id as string);

    const { error: delPermErr } = await supabase
      .from('role_permissions')
      .delete()
      .eq('role_id', id)
      .eq('tenant_id', profile.tenant_id);

    if (delPermErr) {
      return NextResponse.json(
        { error: delPermErr.message || 'No se pudieron actualizar los permisos del rol.' },
        { status: 500 }
      );
    }

    if (matchedIds.length > 0) {
      const { error: insPermErr } = await supabase.from('role_permissions').insert(
        matchedIds.map((permissionId) => ({
          role_id: id,
          permission_id: permissionId,
          tenant_id: profile.tenant_id,
        }))
      );
      if (insPermErr) {
        return NextResponse.json(
          { error: insPermErr.message || 'No se pudieron guardar los nuevos permisos del rol.' },
          { status: 500 }
        );
      }
    }
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'role',
    entity_id: id,
    action: 'role_updated',
    before_data: {
      name: existingRole.name,
      description: existingRole.description,
    },
    after_data: {
      name: parsed.data.name ?? existingRole.name,
      description: parsed.data.description ?? existingRole.description,
      permissions: parsed.data.permissions,
    },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireTenantPermission('roles', 'manage');
  if ('error' in auth && auth.error) {
    return auth.error;
  }

  const { id } = await context.params;
  const { supabase, profile } = auth;

  const { data: existingRole } = await supabase
    .from('roles')
    .select('id, name, is_owner')
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id)
    .maybeSingle();

  if (!existingRole) {
    return NextResponse.json(
      { error: 'Rol no encontrado en tu organización.' },
      { status: 404 }
    );
  }

  if (existingRole.is_owner) {
    return NextResponse.json(
      {
        error:
          'No se puede eliminar el rol propietario del tenant. Está protegido para prevenir pérdida de acceso.',
      },
      { status: 409 }
    );
  }

  const { count: assignedCount } = await supabase
    .from('tenant_members')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', profile.tenant_id)
    .eq('role_id', id);

  if ((assignedCount ?? 0) > 0) {
    return NextResponse.json(
      {
        error:
          'Reasigna primero a los usuarios que actualmente tienen este rol antes de eliminarlo.',
      },
      { status: 409 }
    );
  }

  const { error: deleteError } = await supabase
    .from('roles')
    .delete()
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id);

  if (deleteError) {
    return NextResponse.json(
      { error: deleteError.message || 'No se pudo eliminar el rol.' },
      { status: 400 }
    );
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'role',
    entity_id: id,
    action: 'role_deleted',
    before_data: { name: existingRole.name },
  });

  return NextResponse.json({ ok: true });
}
