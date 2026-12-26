import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireTenantPermission } from '@/lib/rbac-server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

const updateMemberSchema = z.object({
  roleId: z.string().uuid('ID de rol inválido.').optional(),
  isActive: z.boolean().optional(),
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

  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { supabase, profile } = auth;

  const { data: member } = await supabase
    .from('tenant_members')
    .select('id, user_id, role_id, is_owner, is_active')
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id)
    .maybeSingle();

  if (!member) {
    return NextResponse.json(
      { error: 'Miembro no encontrado en tu organización.' },
      { status: 404 }
    );
  }

  let nextIsOwner = Boolean(member.is_owner);
  if (parsed.data.roleId) {
    const { data: targetRole } = await supabase
      .from('roles')
      .select('id, is_owner')
      .eq('id', parsed.data.roleId)
      .eq('tenant_id', profile.tenant_id)
      .maybeSingle();

    if (!targetRole) {
      return NextResponse.json(
        { error: 'El rol destino no pertenece a tu organización.' },
        { status: 404 }
      );
    }
    nextIsOwner = Boolean(targetRole.is_owner);
  }

  const nextIsActive =
    parsed.data.isActive !== undefined ? parsed.data.isActive : Boolean(member.is_active);

  // Protect against removing or deactivating the last active owner
  if (member.is_owner && member.is_active && (!nextIsOwner || !nextIsActive)) {
    const { count: otherOwners } = await supabase
      .from('tenant_members')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', profile.tenant_id)
      .eq('is_owner', true)
      .eq('is_active', true)
      .neq('id', id);

    if ((otherOwners ?? 0) === 0) {
      return NextResponse.json(
        {
          error:
            'No puedes desactivar ni cambiar el rol del último propietario activo de la organización.',
        },
        { status: 409 }
      );
    }
  }

  const { error: updError } = await supabase
    .from('tenant_members')
    .update({
      role_id: parsed.data.roleId ?? member.role_id,
      is_owner: nextIsOwner,
      is_active: nextIsActive,
    })
    .eq('id', id)
    .eq('tenant_id', profile.tenant_id);

  if (updError) {
    return NextResponse.json(
      { error: updError.message || 'No se pudo actualizar el miembro.' },
      { status: 400 }
    );
  }

  // Keep profiles.is_active in sync when member activation status changes
  if (parsed.data.isActive !== undefined) {
    const adminClient = createSupabaseAdminClient();
    const writer = adminClient ?? supabase;
    await writer
      .from('profiles')
      .update({ is_active: nextIsActive })
      .eq('id', member.user_id)
      .eq('tenant_id', profile.tenant_id);
  }

  await supabase.from('audit_logs').insert({
    tenant_id: profile.tenant_id,
    actor_id: profile.id,
    entity_type: 'tenant_member',
    entity_id: id,
    action: 'member_role_updated',
    before_data: {
      role_id: member.role_id,
      is_owner: member.is_owner,
      is_active: member.is_active,
    },
    after_data: {
      role_id: parsed.data.roleId ?? member.role_id,
      is_owner: nextIsOwner,
      is_active: nextIsActive,
    },
  });

  return NextResponse.json({ ok: true });
}
