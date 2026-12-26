import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getAppUrl, getSupabaseConfig } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { sendPasswordResetEmail } from '@/lib/email/transactional';

export const dynamic = 'force-dynamic';

const forgotSchema = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(160),
});

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit({
    key: `auth-forgot:${clientIp}`,
    limit: 5,
    windowMs: 15 * 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Demasiadas solicitudes de recuperación. Espera unos minutos antes de intentar de nuevo.',
      },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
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

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: parsed.error.issues[0]?.message || 'Correo electrónico inválido.',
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
          'Supabase no está configurado en este entorno. Verifica NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY.',
      },
      { status: 503 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const appUrl = getAppUrl();
  const hasCustomMailer = Boolean(
    (process.env.RESEND_API_KEY?.trim() &&
      !process.env.RESEND_API_KEY.includes('YOUR_RESEND')) ||
      process.env.EMAIL_WEBHOOK_URL?.trim()?.startsWith('http')
  );

  // Path 1: Custom transactional mailer + Service Role generateLink
  const adminClient = createSupabaseAdminClient();
  if (adminClient && hasCustomMailer) {
    const { data: linkData } = await adminClient.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: {
        redirectTo: `${appUrl}/auth/confirm?next=/reset-password`,
      },
    });

    if (linkData?.properties?.hashed_token) {
      const resetUrl = `${appUrl}/auth/confirm?token_hash=${encodeURIComponent(
        linkData.properties.hashed_token
      )}&type=recovery&next=/reset-password`;

      await sendPasswordResetEmail({
        to: email,
        resetUrl,
      });
    }

    return NextResponse.json({
      ok: true,
      message:
        'Si el correo está registrado en DDC, hemos enviado un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y spam.',
    });
  }

  // Path 2: Standard Supabase Auth built-in SMTP recovery flow
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'No se pudo inicializar Supabase.' },
      { status: 503 }
    );
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl}/auth/callback?next=/reset-password`,
  });

  if (error && error.status === 429) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Supabase limitó temporalmente el envío de correos. Espera unos minutos antes de solicitar otro enlace.',
      },
      { status: 429 }
    );
  }

  // Always return a non-enumerating success message
  return NextResponse.json({
    ok: true,
    message:
      'Si el correo está registrado en DDC, hemos enviado un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y spam.',
  });
}
