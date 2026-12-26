import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';
import { sendPlatformAdminEmail } from '@/lib/email/transactional';

export const dynamic = 'force-dynamic';

const sendEmailSchema = z.object({
  to: z.string().trim().email('Correo de destinatario inválido.'),
  recipientName: z.string().trim().max(120).optional().default(''),
  tenantId: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(2, 'El asunto es obligatorio.').max(180),
  message: z.string().trim().min(5, 'El mensaje debe tener al menos 5 caracteres.').max(6000),
  category: z
    .enum(['general', 'support', 'billing', 'founder', 'coupon', 'legal'])
    .default('support'),
  ctaLabel: z.string().trim().max(60).optional().default(''),
  ctaUrl: z.string().trim().max(300).optional().default(''),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;
  const { data: logs, error } = await adminClient
    .from('email_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(150);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudo cargar la bitácora de correos.' },
      { status: 500 }
    );
  }

  const resendConfigured = Boolean(
    process.env.RESEND_API_KEY?.trim() && !process.env.RESEND_API_KEY.includes('YOUR_RESEND')
  );
  const webhookConfigured = Boolean(process.env.EMAIL_WEBHOOK_URL?.trim()?.startsWith('http'));

  return NextResponse.json({
    logs: logs ?? [],
    providerStatus: {
      resendConfigured,
      webhookConfigured,
      fromEmail:
        process.env.EMAIL_FROM?.trim() || 'DDC Soporte <no-reply@ddc-construccion.example>',
    },
  });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = sendEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de correo inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  const dispatch = await sendPlatformAdminEmail({
    to: d.to,
    recipientName: d.recipientName || undefined,
    subject: d.subject,
    message: d.message,
    category: d.category,
    ctaLabel: d.ctaLabel || undefined,
    ctaUrl: d.ctaUrl || undefined,
  });

  const status = dispatch.sent
    ? 'sent'
    : dispatch.provider === 'supabase_default'
      ? 'simulated'
      : 'failed';

  const { data: logRow } = await adminClient
    .from('email_logs')
    .insert({
      recipient_email: d.to,
      recipient_name: d.recipientName || null,
      tenant_id: d.tenantId || null,
      subject: d.subject,
      category: d.category,
      body_preview: d.message.slice(0, 260),
      provider: dispatch.provider,
      status,
      provider_detail: dispatch.detail,
      sent_by_email: admin.email,
    })
    .select('*')
    .single();

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'email',
    targetId: String(logRow?.id ?? d.to),
    action: 'admin_email_dispatched',
    reason: d.subject,
    afterData: {
      to: d.to,
      category: d.category,
      status,
      provider: dispatch.provider,
    },
  });

  return NextResponse.json({
    ok: true,
    sent: dispatch.sent,
    status,
    provider: dispatch.provider,
    detail: dispatch.detail,
    log: logRow,
  });
}
