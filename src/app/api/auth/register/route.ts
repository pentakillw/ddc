import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getAppUrl, getSupabaseConfig } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { TERMS_VERSION, PRIVACY_VERSION } from '@/lib/legal';
import { sendWelcomeConfirmationEmail } from '@/lib/email/transactional';

export const dynamic = 'force-dynamic';

const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres).')
    .max(120),
  organizationName: z
    .string()
    .trim()
    .min(2, 'Indica el nombre de tu empresa, obra o laboratorio.')
    .max(160),
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(160),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(128),
  planSlug: z
    .enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'])
    .optional()
    .default('obra-esencial'),
  billingCycle: z.enum(['monthly', 'annual']).optional().default('monthly'),
  acceptTerms: z.literal(true, {
    errorMap: () => ({
      message: 'Debes aceptar las Políticas de Uso vigentes para crear tu cuenta.',
    }),
  }),
  acceptPrivacy: z.literal(true, {
    errorMap: () => ({
      message: 'Debes aceptar el Aviso de Privacidad vigente para crear tu cuenta.',
    }),
  }),
});

function hashIp(ip: string): string {
  const salt = process.env.CONSENT_IP_SALT?.trim() || 'ddc-consent-v1';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit({
    key: `auth-register:${clientIp}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Demasiados intentos de registro. Espera unos minutos antes de reintentar.',
      },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Solicitud JSON inválida.' },
      { status: 400 }
    );
  }

  const parsed = registerSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      {
        ok: false,
        error: 'Revisa los campos marcados y confirma ambos consentimientos legales.',
        fieldErrors,
      },
      { status: 400 }
    );
  }

  const supabaseCfg = getSupabaseConfig();
  if (!supabaseCfg.isConfigured) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Supabase no está configurado en este entorno. Configura NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.',
      },
      { status: 503 }
    );
  }

  const data = parsed.data;
  const acceptedAt = new Date().toISOString();
  const ipHash = hashIp(clientIp);
  const userAgent = (request.headers.get('user-agent') || 'unknown').slice(0, 500);
  const appUrl = getAppUrl();

  const userMetadata = {
    full_name: data.fullName,
    organization_name: data.organizationName,
    terms_version: TERMS_VERSION,
    privacy_version: PRIVACY_VERSION,
    accepted_at: acceptedAt,
    ip_hash: ipHash,
    user_agent: userAgent,
    selected_plan: data.planSlug,
    billing_cycle: data.billingCycle,
  };

  const adminClient = createSupabaseAdminClient();
  const hasCustomMailer = Boolean(
    (process.env.RESEND_API_KEY?.trim() &&
      !process.env.RESEND_API_KEY.includes('YOUR_RESEND')) ||
      process.env.EMAIL_WEBHOOK_URL?.trim()?.startsWith('http')
  );

  async function bootstrapTenantForUser(userId: string) {
    if (!adminClient) return;

    // 1) Record immutable consent
    await adminClient.from('user_consents').insert({
      user_id: userId,
      email: data.email.toLowerCase(),
      terms_version: TERMS_VERSION,
      privacy_version: PRIVACY_VERSION,
      accepted_at: acceptedAt,
      ip_hash: ipHash,
      user_agent: userAgent,
    });

    // 2) Bootstrap organization, profile, owner role, tenant_member & 7-day trial subscription
    const { data: orgRow } = await adminClient
      .from('organizations')
      .insert({
        name: data.organizationName,
        status: 'active',
      })
      .select('id')
      .single();

    if (orgRow?.id) {
      await adminClient.from('profiles').insert({
        id: userId,
        tenant_id: orgRow.id,
        full_name: data.fullName,
        role: 'admin',
        is_active: true,
      });

      const { data: ownerRole } = await adminClient
        .from('roles')
        .insert({
          tenant_id: orgRow.id,
          slug: 'propietario',
          name: 'Propietario / Administrador',
          description: 'Control total de la organización, proyectos, roles y facturación.',
          is_system: true,
          is_owner: true,
        })
        .select('id')
        .single();

      if (ownerRole?.id) {
        const { data: allPerms } = await adminClient
          .from('permissions')
          .select('id');

        if (allPerms && allPerms.length > 0) {
          await adminClient.from('role_permissions').insert(
            allPerms.map((p) => ({
              role_id: ownerRole.id,
              permission_id: p.id,
              tenant_id: orgRow.id,
            }))
          );
        }

        await adminClient.from('tenant_members').insert({
          tenant_id: orgRow.id,
          user_id: userId,
          role_id: ownerRole.id,
          is_owner: true,
          is_active: true,
        });
      }

      const { data: planRow } = await adminClient
        .from('plans')
        .select('id')
        .eq('slug', 'obra-esencial')
        .maybeSingle();

      if (planRow?.id) {
        const trialPeriodEnd = new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        ).toISOString();

        await adminClient.from('subscriptions').insert({
          tenant_id: orgRow.id,
          plan_id: planRow.id,
          status: 'trialing',
          billing_cycle: 'monthly',
          provider: 'manual',
          current_period_start: acceptedAt,
          current_period_end: trialPeriodEnd,
          notes: 'Prueba gratuita de 7 días sin emisión de Certificados QR.',
        });
      }
    }
  }

  // Path 1: Custom transactional mailer (Resend / Webhook) + Admin generateLink
  if (adminClient && hasCustomMailer) {
    const { data: linkData, error: linkError } =
      await adminClient.auth.admin.generateLink({
        type: 'signup',
        email: data.email,
        password: data.password,
        options: {
          data: userMetadata,
          redirectTo: `${appUrl}/auth/confirm`,
        },
      });

    if (linkError || !linkData?.user) {
      const message =
        linkError?.message?.toLowerCase().includes('already')
          ? 'Ya existe una cuenta registrada con este correo electrónico.'
          : linkError?.message || 'No se pudo crear la cuenta en Supabase Auth.';
      return NextResponse.json({ ok: false, error: message }, { status: 400 });
    }

    const userId = linkData.user.id;
    const hashedToken = linkData.properties?.hashed_token;
    const confirmationUrl = hashedToken
      ? `${appUrl}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=signup&next=/dashboard`
      : linkData.properties?.action_link || `${appUrl}/login`;

    await bootstrapTenantForUser(userId);

    const emailResult = await sendWelcomeConfirmationEmail({
      to: data.email,
      fullName: data.fullName,
      organizationName: data.organizationName,
      confirmationUrl,
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
      acceptedAtIso: acceptedAt,
    });

    return NextResponse.json(
      {
        ok: true,
        requiresEmailConfirmation: true,
        emailDelivery: emailResult,
        consent: {
          termsVersion: TERMS_VERSION,
          privacyVersion: PRIVACY_VERSION,
          acceptedAt,
        },
        message:
          'Cuenta creada. Revisa tu correo electrónico (y spam) para confirmar tu cuenta y acceder a DDC.',
      },
      { status: 201 }
    );
  }

  // Path 2: Standard Supabase Auth signUp (ACTUALLY sends confirmation email via Supabase SMTP)
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'No se pudo inicializar el cliente de Supabase.' },
      { status: 503 }
    );
  }

  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: data.email,
    password: data.password,
    options: {
      emailRedirectTo: `${appUrl}/auth/callback`,
      data: userMetadata,
    },
  });

  if (signUpError) {
    const message =
      signUpError.message?.toLowerCase().includes('already')
        ? 'Ya existe una cuenta registrada con este correo electrónico.'
        : signUpError.status === 429
          ? 'Se alcanzó temporalmente el límite de envío de correos de Supabase. Espera unos minutos e intenta de nuevo.'
          : signUpError.message || 'No se pudo completar el registro.';
    return NextResponse.json({ ok: false, error: message }, { status: signUpError.status === 429 ? 429 : 400 });
  }

  // Supabase returns empty identities array when email already exists and confirmation is enabled
  if (signUpData.user && Array.isArray(signUpData.user.identities) && signUpData.user.identities.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Ya existe una cuenta registrada con este correo electrónico. Inicia sesión o recupera tu contraseña.',
      },
      { status: 400 }
    );
  }

  if (signUpData.user?.id) {
    if (adminClient) {
      await bootstrapTenantForUser(signUpData.user.id);
    } else if (signUpData.session) {
      await supabase.from('user_consents').insert({
        user_id: signUpData.user.id,
        email: data.email.toLowerCase(),
        terms_version: TERMS_VERSION,
        privacy_version: PRIVACY_VERSION,
        accepted_at: acceptedAt,
        ip_hash: ipHash,
        user_agent: userAgent,
      });
    }
  }

  return NextResponse.json(
    {
      ok: true,
      requiresEmailConfirmation: !signUpData.session,
      emailDelivery: {
        sent: true,
        provider: 'supabase_default',
        detail: 'Correo de confirmación enviado por Supabase Auth.',
      },
      consent: {
        termsVersion: TERMS_VERSION,
        privacyVersion: PRIVACY_VERSION,
        acceptedAt,
      },
      message: signUpData.session
        ? 'Cuenta creada y sesión iniciada correctamente.'
        : 'Cuenta creada. Revisa tu bandeja de entrada (y spam) para confirmar tu correo electrónico antes de iniciar sesión.',
    },
    { status: 201 }
  );
}
