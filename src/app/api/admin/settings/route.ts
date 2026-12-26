import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const updateSettingsSchema = z.object({
  maintenanceEnabled: z.boolean(),
  maintenanceMessage: z.string().trim().max(400),
  allowPublicSignup: z.boolean(),
  trialDays: z.coerce.number().int().min(0).max(90),
  emailFromName: z.string().trim().min(2).max(120),
  emailReplyTo: z.string().trim().email('Correo de respuesta inválido.'),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;
  const { data: rows } = await adminClient.from('platform_settings').select('key, value');

  const map = new Map<string, Record<string, unknown>>();
  for (const r of rows ?? []) {
    if (r.value && typeof r.value === 'object') {
      map.set(String(r.key), r.value as Record<string, unknown>);
    }
  }

  const maint = map.get('maintenance_mode') ?? {};
  const reg = map.get('registration_policy') ?? {};
  const mail = map.get('email_defaults') ?? {};

  return NextResponse.json({
    settings: {
      maintenanceEnabled: Boolean(maint.enabled),
      maintenanceMessage:
        typeof maint.message === 'string'
          ? maint.message
          : 'Mantenimiento programado en curso.',
      allowPublicSignup: reg.allow_public_signup !== false,
      trialDays: typeof reg.trial_days === 'number' ? reg.trial_days : 7,
      emailFromName:
        typeof mail.from_name === 'string'
          ? mail.from_name
          : 'DDC — Delegación de la Construcción',
      emailReplyTo:
        typeof mail.reply_to === 'string'
          ? mail.reply_to
          : process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() ||
            'contacto@ddc-construccion.example',
    },
  });
}

export async function PUT(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Configuración inválida.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  const entries = [
    {
      key: 'maintenance_mode',
      value: { enabled: d.maintenanceEnabled, message: d.maintenanceMessage },
      description: 'Modo mantenimiento global',
      is_public: true,
      updated_by_email: admin.email,
    },
    {
      key: 'registration_policy',
      value: { allow_public_signup: d.allowPublicSignup, trial_days: d.trialDays },
      description: 'Política de registro y días de prueba',
      is_public: true,
      updated_by_email: admin.email,
    },
    {
      key: 'email_defaults',
      value: { from_name: d.emailFromName, reply_to: d.emailReplyTo },
      description: 'Configuración por defecto de correos salientes',
      is_public: false,
      updated_by_email: admin.email,
    },
  ];

  const { error } = await adminClient
    .from('platform_settings')
    .upsert(entries, { onConflict: 'key' });

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudo guardar la configuración.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'platform_settings',
    targetId: 'global',
    action: 'platform_settings_updated',
    afterData: d as unknown as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true });
}
