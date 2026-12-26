import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseConfig } from '@/lib/supabase/config';

const contactSchema = z.object({
  fullName: z.string().trim().min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres).').max(120),
  organization: z
    .string()
    .trim()
    .min(2, 'Indica el nombre de tu organización, obra o laboratorio.')
    .max(160),
  email: z.string().trim().email('Ingresa un correo electrónico válido.').max(160),
  phone: z.string().trim().max(40).optional().default(''),
  requestType: z.enum(['access', 'laboratory', 'project_demo', 'support']),
  message: z
    .string()
    .trim()
    .min(10, 'Describe brevemente tu solicitud (mínimo 10 caracteres).')
    .max(2000),
});

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'El cuerpo de la solicitud debe ser JSON válido.' },
      { status: 400 }
    );
  }

  const parsed = contactSchema.safeParse(rawBody);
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

  const referenceId = `DDC-REQ-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const data = parsed.data;
  const webhookUrl = process.env.CONTACT_WEBHOOK_URL?.trim();
  const supabaseCfg = getSupabaseConfig();

  // Optional webhook forwarding (e.g. email provider / CRM webhook) when configured
  if (webhookUrl && webhookUrl.startsWith('http')) {
    try {
      const forwardRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          referenceId,
          submittedAt: new Date().toISOString(),
          ...data,
        }),
      });

      if (forwardRes.ok) {
        return NextResponse.json({
          ok: true,
          referenceId,
          deliveryMode: 'webhook',
          note: 'Tu solicitud fue enviada al canal de atención configurado.',
        });
      }
    } catch {
      return NextResponse.json(
        {
          ok: false,
          error:
            'No se pudo entregar la solicitud al webhook configurado. Intenta más tarde o escríbenos por correo.',
        },
        { status: 502 }
      );
    }
  }

  // Optional Supabase persistence if contact_requests table is provisioned
  const secretKey =
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    '';
  if (supabaseCfg.isConfigured && secretKey && !secretKey.includes('YOUR_SUPABASE')) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const adminClient = createClient(
        supabaseCfg.url,
        secretKey,
        { auth: { persistSession: false } }
      );
      const { error } = await adminClient.from('contact_requests').insert({
        reference_id: referenceId,
        full_name: data.fullName,
        organization: data.organization,
        email: data.email,
        phone: data.phone || null,
        request_type: data.requestType,
        message: data.message,
      });

      if (!error) {
        return NextResponse.json({
          ok: true,
          referenceId,
          deliveryMode: 'supabase',
          note: 'Tu solicitud quedó registrada en Supabase para seguimiento del equipo DDC.',
        });
      }
    } catch {
      // Fallback below if table is not yet created
    }
  }

  return NextResponse.json({
    ok: true,
    referenceId,
    deliveryMode: 'validated_ready',
    note: 'Solicitud validada correctamente. Configura CONTACT_WEBHOOK_URL o la tabla contact_requests en Supabase para despacho automático.',
  });
}
