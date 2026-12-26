import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';
import { getSupabaseConfig } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

const publicLeadSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres).')
    .max(120),
  organization: z.string().trim().max(160).optional().default(''),
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(160),
  phone: z.string().trim().max(40).optional().default(''),
  inquiryType: z
    .enum(['general', 'commercial_demo', 'onboarding', 'certification_help'])
    .default('general'),
  message: z
    .string()
    .trim()
    .min(5, 'Describe brevemente tu consulta (mínimo 5 caracteres).')
    .max(2000),
  sourceRoute: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^\/[a-zA-Z0-9/_-]*$/, 'Ruta de origen inválida.')
    .default('/'),
});

/**
 * Canal público / comercial estrictamente aislado.
 * PROHIBIDO consultar tablas de tenants, proyectos o usuarios autenticados.
 */
export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  const rate = checkRateLimit({
    key: `support-public-lead:${clientIp}`,
    limit: 6,
    windowMs: 10 * 60 * 1000, // 6 solicitudes cada 10 minutos por IP
  });

  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Has enviado varias consultas en poco tiempo. Espera unos minutos antes de intentar de nuevo.',
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'El cuerpo de la solicitud debe ser JSON válido.' },
      { status: 400 }
    );
  }

  const parsed = publicLeadSchema.safeParse(rawBody);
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
        error: 'Revisa los campos marcados antes de enviar.',
        fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const schedule = await getSupportScheduleStatusServer();
  const referenceCode = `DDC-SUP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const supabaseCfg = getSupabaseConfig();
  const serviceRoleKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  // 1) Persistencia en support_public_leads vía Service Role (RLS deny-all en cliente)
  if (supabaseCfg.isConfigured && serviceRoleKey && !serviceRoleKey.includes('YOUR_SUPABASE')) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const adminClient = createClient(supabaseCfg.url, serviceRoleKey, {
        auth: { persistSession: false },
      });

      const { error } = await adminClient.from('support_public_leads').insert({
        reference_code: referenceCode,
        full_name: data.fullName,
        organization: data.organization || null,
        email: data.email,
        phone: data.phone || null,
        inquiry_type: data.inquiryType,
        message: data.message,
        source_route: data.sourceRoute,
        submitted_during_hours: schedule.isOpen,
        status: 'new',
      });

      if (!error) {
        return NextResponse.json(
          {
            ok: true,
            referenceCode,
            deliveryMode: 'supabase',
            schedule,
            note: schedule.isOpen
              ? `Solicitud registrada (${referenceCode}). ${schedule.responseSlaText}`
              : `Solicitud registrada fuera de horario (${referenceCode}). Te responderemos a partir de: ${schedule.nextOpeningText}.`,
          },
          { status: 201 }
        );
      }
    } catch {
      // Fallback controlado a webhook si existe
    }
  }

  // 2) Reenvío opcional a webhook configurado (SUPPORT_WEBHOOK_URL o CONTACT_WEBHOOK_URL)
  const webhookUrl =
    process.env.SUPPORT_WEBHOOK_URL?.trim() || process.env.CONTACT_WEBHOOK_URL?.trim();
  if (webhookUrl && webhookUrl.startsWith('http')) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'public_support_widget',
          referenceCode,
          submittedAt: schedule.serverTimeIso,
          submittedDuringHours: schedule.isOpen,
          ...data,
        }),
      });
      if (res.ok) {
        return NextResponse.json(
          {
            ok: true,
            referenceCode,
            deliveryMode: 'webhook',
            schedule,
            note: schedule.isOpen
              ? `Solicitud enviada (${referenceCode}). ${schedule.responseSlaText}`
              : `Solicitud enviada fuera de horario (${referenceCode}). Atención a partir de: ${schedule.nextOpeningText}.`,
          },
          { status: 201 }
        );
      }
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error:
            'No se pudo entregar tu solicitud en este momento. Intenta de nuevo más tarde o usa la página de Contacto.',
        },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    {
      ok: true,
      referenceCode,
      deliveryMode: 'validated_ready',
      schedule,
      note: schedule.isOpen
        ? `Consulta validada (${referenceCode}). Configura SUPABASE_SERVICE_ROLE_KEY (con migración 0003) o SUPPORT_WEBHOOK_URL para persistencia automática.`
        : `Consulta validada fuera de horario (${referenceCode}). Atención a partir de: ${schedule.nextOpeningText}. Configura SUPABASE_SERVICE_ROLE_KEY o SUPPORT_WEBHOOK_URL para persistencia automática.`,
    },
    { status: 201 }
  );
}
