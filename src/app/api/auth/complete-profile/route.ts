import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getClientIp } from '@/lib/rate-limit';
import { TERMS_VERSION, PRIVACY_VERSION } from '@/lib/legal';

export const dynamic = 'force-dynamic';

const completeProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres).')
    .max(120),
  phone: z.string().trim().max(40).optional().default(''),
  organizationName: z.string().trim().max(160).optional().default(''),
  acceptTerms: z.literal(true, {
    errorMap: () => ({
      message: 'Debes aceptar las Políticas de Uso vigentes para activar tu perfil.',
    }),
  }),
  acceptPrivacy: z.literal(true, {
    errorMap: () => ({
      message: 'Debes aceptar el Aviso de Privacidad vigente para activar tu perfil.',
    }),
  }),
});

function hashIp(ip: string): string {
  const salt = process.env.CONSENT_IP_SALT?.trim() || 'ddc-consent-v1';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no está configurado en el servidor.' },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { ok: false, error: 'Debes iniciar sesión para completar tu perfil.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Solicitud JSON inválida.' },
      { status: 400 }
    );
  }

  const parsed = completeProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || 'Revisa los datos ingresados.',
      },
      { status: 400 }
    );
  }

  const adminClient = createSupabaseAdminClient();
  if (!adminClient) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Falta configurar SUPABASE_SERVICE_ROLE_KEY en .env.local para aprovisionar automáticamente el perfil y la organización.',
      },
      { status: 503 }
    );
  }

  // Check if profile already exists
  const { data: existingProfile } = await adminClient
    .from('profiles')
    .select('id, tenant_id')
    .eq('id', user.id)
    .maybeSingle();

  if (existingProfile) {
    return NextResponse.json({ ok: true, alreadyCompleted: true });
  }

  const data = parsed.data;
  const acceptedAt = new Date().toISOString();
  const ipHash = hashIp(getClientIp(request));
  const userAgent = (request.headers.get('user-agent') || 'unknown').slice(0, 500);

  // Check if user was invited to an existing tenant via user_metadata
  const invitedTenantId =
    typeof user.user_metadata?.invited_tenant_id === 'string'
      ? user.user_metadata.invited_tenant_id
      : null;
  const invitedRoleId =
    typeof user.user_metadata?.invited_role_id === 'string'
      ? user.user_metadata.invited_role_id
      : null;

  let tenantId: string | null = null;
  let isNewOwner = false;

  if (invitedTenantId) {
    const { data: existingOrg } = await adminClient
      .from('organizations')
      .select('id')
      .eq('id', invitedTenantId)
      .maybeSingle();
    if (existingOrg?.id) {
      tenantId = existingOrg.id as string;
    }
  }

  if (!tenantId) {
    if (data.organizationName.trim().length < 2) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Indica el nombre de tu organización, constructora o laboratorio (mínimo 2 caracteres).',
        },
        { status: 400 }
      );
    }

    const { data: newOrg, error: orgError } = await adminClient
      .from('organizations')
      .insert({
        name: data.organizationName.trim(),
        status: 'active',
      })
      .select('id')
      .single();

    if (orgError || !newOrg?.id) {
      return NextResponse.json(
        {
          ok: false,
          error:
            orgError?.message ||
            'No se pudo crear la organización. Verifica que las migraciones SQL estén aplicadas.',
        },
        { status: 500 }
      );
    }

    tenantId = newOrg.id as string;
    isNewOwner = true;
  }

  // 1) Create profile
  const { error: profileError } = await adminClient.from('profiles').insert({
    id: user.id,
    tenant_id: tenantId,
    full_name: data.fullName,
    phone: data.phone || null,
    role: isNewOwner ? 'admin' : 'field_tech',
    is_active: true,
  });

  if (profileError) {
    return NextResponse.json(
      { ok: false, error: profileError.message || 'No se pudo crear el perfil.' },
      { status: 500 }
    );
  }

  // 2) Provision dynamic RBAC role & tenant_members
  if (isNewOwner) {
    const { data: ownerRole } = await adminClient
      .from('roles')
      .insert({
        tenant_id: tenantId,
        slug: 'propietario',
        name: 'Propietario / Administrador',
        description: 'Control total de la organización, proyectos, roles y facturación.',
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
            tenant_id: tenantId,
          }))
        );
      }

      await adminClient.from('tenant_members').insert({
        tenant_id: tenantId,
        user_id: user.id,
        role_id: ownerRole.id,
        is_owner: true,
        is_active: true,
      });
    }

    // Create initial trialing subscription on obra-esencial
    const { data: defaultPlan } = await adminClient
      .from('plans')
      .select('id')
      .eq('slug', 'obra-esencial')
      .maybeSingle();

    if (defaultPlan?.id) {
      await adminClient.from('subscriptions').insert({
        tenant_id: tenantId,
        plan_id: defaultPlan.id,
        status: 'trialing',
        billing_cycle: 'monthly',
        provider: 'manual',
        current_period_start: acceptedAt,
        current_period_end: new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        ).toISOString(),
        notes: 'Prueba gratuita de 7 días sin emisión de Certificados QR.',
      });
    }
  } else {
    // Link invited user to invited role or first non-owner role of the tenant
    let targetRoleId = invitedRoleId;
    if (!targetRoleId) {
      const { data: fallbackRole } = await adminClient
        .from('roles')
        .select('id')
        .eq('tenant_id', tenantId)
        .order('is_owner', { ascending: true })
        .limit(1)
        .maybeSingle();
      targetRoleId = (fallbackRole?.id as string | undefined) ?? null;
    }

    if (targetRoleId) {
      await adminClient.from('tenant_members').insert({
        tenant_id: tenantId,
        user_id: user.id,
        role_id: targetRoleId,
        is_owner: false,
        is_active: true,
      });
    }
  }

  // 3) Record versioned legal consent
  if (user.email) {
    await adminClient.from('user_consents').insert({
      user_id: user.id,
      email: user.email.toLowerCase(),
      terms_version: TERMS_VERSION,
      privacy_version: PRIVACY_VERSION,
      accepted_at: acceptedAt,
      ip_hash: ipHash,
      user_agent: userAgent,
    });
  }

  // 4) Sync auth metadata
  await adminClient.auth.admin.updateUserById(user.id, {
    user_metadata: {
      ...user.user_metadata,
      full_name: data.fullName,
      organization_name: data.organizationName.trim() || user.user_metadata?.organization_name,
      terms_version: TERMS_VERSION,
      privacy_version: PRIVACY_VERSION,
      accepted_at: acceptedAt,
    },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
