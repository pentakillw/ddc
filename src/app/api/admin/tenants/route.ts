import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const createTenantSchema = z.object({
  name: z.string().trim().min(2, 'Nombre de organización requerido.').max(160),
  legalName: z.string().trim().max(200).optional().default(''),
  planSlug: z
    .enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'])
    .default('obra-esencial'),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
});

const patchTenantSchema = z.object({
  tenantId: z.string().uuid(),
  status: z.enum(['active', 'suspended']).optional(),
  suspensionReason: z.string().trim().max(500).optional().default(''),
  planSlug: z
    .enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'])
    .optional(),
  isFounder: z.boolean().optional(),
  founderNote: z.string().trim().max(400).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [
    { data: orgs, error: orgsError },
    { data: projects },
    { data: profiles },
    { data: subs },
    { data: plans },
  ] = await Promise.all([
    adminClient
      .from('organizations')
      .select(
        'id, name, legal_name, status, suspended_at, suspension_reason, is_founder, founder_granted_at, founder_note, created_at'
      )
      .order('created_at', { ascending: false }),
    adminClient.from('projects').select('id, tenant_id'),
    adminClient.from('profiles').select('id, tenant_id'),
    adminClient.from('subscriptions').select('tenant_id, plan_id, status, billing_cycle'),
    adminClient.from('plans').select('id, slug, name'),
  ]);

  if (orgsError) {
    return NextResponse.json(
      { error: orgsError.message || 'No se pudieron consultar las organizaciones.' },
      { status: 500 }
    );
  }

  const projectCount = new Map<string, number>();
  for (const p of projects ?? []) {
    const tid = p.tenant_id as string;
    projectCount.set(tid, (projectCount.get(tid) ?? 0) + 1);
  }

  const userCount = new Map<string, number>();
  for (const u of profiles ?? []) {
    const tid = u.tenant_id as string;
    userCount.set(tid, (userCount.get(tid) ?? 0) + 1);
  }

  const planById = new Map<string, { slug: string; name: string }>();
  for (const pl of plans ?? []) {
    planById.set(pl.id as string, { slug: pl.slug as string, name: pl.name as string });
  }

  const subByTenant = new Map<
    string,
    { planName: string; planSlug: string; status: string; billingCycle: string }
  >();
  for (const s of subs ?? []) {
    const pl = planById.get(s.plan_id as string);
    subByTenant.set(s.tenant_id as string, {
      planName: pl?.name ?? 'Sin plan',
      planSlug: pl?.slug ?? '',
      status: s.status as string,
      billingCycle: s.billing_cycle as string,
    });
  }

  const tenants = (orgs ?? []).map((o) => {
    const sub = subByTenant.get(o.id as string);
    return {
      id: o.id as string,
      name: o.name as string,
      legal_name: (o.legal_name as string | null) ?? null,
      status: (o.status as 'active' | 'suspended') ?? 'active',
      suspended_at: (o.suspended_at as string | null) ?? null,
      suspension_reason: (o.suspension_reason as string | null) ?? null,
      is_founder: Boolean(o.is_founder),
      founder_granted_at: (o.founder_granted_at as string | null) ?? null,
      founder_note: (o.founder_note as string | null) ?? null,
      projects_count: projectCount.get(o.id as string) ?? 0,
      users_count: userCount.get(o.id as string) ?? 0,
      plan_name: sub?.planName ?? 'Sin asignar',
      plan_slug: sub?.planSlug ?? '',
      subscription_status: sub?.status ?? 'none',
      created_at: o.created_at as string,
    };
  });

  return NextResponse.json({ tenants });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = createTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;

  const { data: org, error: orgError } = await adminClient
    .from('organizations')
    .insert({
      name: parsed.data.name,
      legal_name: parsed.data.legalName || null,
      status: 'active',
    })
    .select('id, name, legal_name, status, created_at')
    .single();

  if (orgError || !org) {
    return NextResponse.json(
      { error: orgError?.message || 'No se pudo dar de alta la organización.' },
      { status: 400 }
    );
  }

  // Create default owner role for the tenant
  const { data: ownerRole } = await adminClient
    .from('roles')
    .insert({
      tenant_id: org.id,
      slug: 'propietario',
      name: 'Propietario / Administrador',
      description: 'Rol propietario del tenant.',
      is_system: true,
      is_owner: true,
    })
    .select('id')
    .single();

  if (ownerRole?.id) {
    const { data: allPerms } = await adminClient.from('permissions').select('id');
    if (allPerms && allPerms.length > 0) {
      await adminClient.from('role_permissions').insert(
        allPerms.map((p) => ({
          role_id: ownerRole.id,
          permission_id: p.id,
          tenant_id: org.id,
        }))
      );
    }
  }

  // Assign requested plan
  const { data: planRow } = await adminClient
    .from('plans')
    .select('id')
    .eq('slug', parsed.data.planSlug)
    .maybeSingle();

  if (planRow?.id) {
    const periodEnd = new Date(
      Date.now() + (parsed.data.billingCycle === 'annual' ? 365 : 30) * 24 * 60 * 60 * 1000
    ).toISOString();
    await adminClient.from('subscriptions').insert({
      tenant_id: org.id,
      plan_id: planRow.id,
      status: 'active',
      billing_cycle: parsed.data.billingCycle,
      provider: 'manual',
      current_period_start: new Date().toISOString(),
      current_period_end: periodEnd,
    });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'organization',
    targetId: org.id as string,
    action: 'tenant_created',
    afterData: {
      name: org.name,
      planSlug: parsed.data.planSlug,
      billingCycle: parsed.data.billingCycle,
    },
  });

  return NextResponse.json({ ok: true, tenant: org }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Cuerpo JSON inválido.' }, { status: 400 });
  }

  const parsed = patchTenantSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const { tenantId, status, suspensionReason, planSlug, isFounder, founderNote } = parsed.data;

  const { data: beforeOrg } = await adminClient
    .from('organizations')
    .select('id, name, status, suspension_reason, is_founder, founder_note')
    .eq('id', tenantId)
    .maybeSingle();

  if (!beforeOrg) {
    return NextResponse.json({ error: 'Organización no encontrada.' }, { status: 404 });
  }

  const orgUpdates: Record<string, unknown> = {};
  if (status) {
    orgUpdates.status = status;
    orgUpdates.suspended_at = status === 'suspended' ? new Date().toISOString() : null;
    orgUpdates.suspension_reason = status === 'suspended' ? suspensionReason || null : null;
  }
  if (typeof isFounder === 'boolean') {
    orgUpdates.is_founder = isFounder;
    orgUpdates.founder_granted_at = isFounder ? new Date().toISOString() : null;
    orgUpdates.founder_note = isFounder ? founderNote?.trim() || 'Miembro Fundador DDC' : null;
  }

  if (Object.keys(orgUpdates).length > 0) {
    const { error: updError } = await adminClient
      .from('organizations')
      .update(orgUpdates)
      .eq('id', tenantId);
    if (updError) {
      return NextResponse.json(
        { error: updError.message || 'No se pudo actualizar la organización.' },
        { status: 400 }
      );
    }
  }

  if (planSlug) {
    const { data: planRow } = await adminClient
      .from('plans')
      .select('id')
      .eq('slug', planSlug)
      .maybeSingle();

    if (planRow?.id) {
      await adminClient.from('subscriptions').upsert(
        {
          tenant_id: tenantId,
          plan_id: planRow.id,
          status: 'active',
          provider: 'manual',
        },
        { onConflict: 'tenant_id' }
      );
    }
  }

  const action =
    typeof isFounder === 'boolean'
      ? isFounder
        ? 'tenant_founder_granted'
        : 'tenant_founder_revoked'
      : status
        ? `tenant_${status}`
        : 'tenant_plan_updated';

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'organization',
    targetId: tenantId,
    action,
    reason: founderNote || suspensionReason || null,
    beforeData: beforeOrg as Record<string, unknown>,
    afterData: {
      status: status ?? beforeOrg.status,
      is_founder: typeof isFounder === 'boolean' ? isFounder : beforeOrg.is_founder,
      planSlug,
    },
  });

  return NextResponse.json({ ok: true });
}
