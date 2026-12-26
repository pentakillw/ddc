import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';

export const dynamic = 'force-dynamic';

const dayWindowSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  isOpen: z.boolean(),
  openTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
  closeTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable(),
});

const updateScheduleSchema = z.object({
  windows: z.array(dayWindowSchema).length(7),
  onlineSlaText: z.string().trim().min(5).max(300),
  offlineSlaText: z.string().trim().min(5).max(300),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;
  const [liveStatus, { data: slaRow }] = await Promise.all([
    getSupportScheduleStatusServer(),
    adminClient
      .from('platform_settings')
      .select('value')
      .eq('key', 'support_sla')
      .maybeSingle(),
  ]);

  const slaVal =
    slaRow && typeof slaRow.value === 'object' && slaRow.value !== null
      ? (slaRow.value as { online?: string; offline?: string })
      : {};

  return NextResponse.json({
    schedule: liveStatus,
    onlineSlaText:
      slaVal.online || 'Atención activa por el equipo técnico DDC en horario laboral (CDMX).',
    offlineSlaText:
      slaVal.offline ||
      'Tu solicitud quedará registrada con folio y se atenderá a partir de la próxima apertura.',
  });
}

export async function PUT(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = updateScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Configuración de horarios inválida.' },
      { status: 400 }
    );
  }

  for (const w of parsed.data.windows) {
    if (w.isOpen) {
      if (!w.openTime || !w.closeTime || w.closeTime <= w.openTime) {
        return NextResponse.json(
          { error: 'La hora de cierre debe ser posterior a la hora de apertura en días abiertos.' },
          { status: 400 }
        );
      }
    }
  }

  const { admin, adminClient } = auth;

  const rows = parsed.data.windows.map((w) => ({
    day_of_week: w.dayOfWeek,
    is_open: w.isOpen,
    open_time: w.isOpen ? w.openTime : null,
    close_time: w.isOpen ? w.closeTime : null,
    timezone: 'America/Mexico_City',
  }));

  const { error: schedErr } = await adminClient
    .from('support_schedules')
    .upsert(rows, { onConflict: 'day_of_week' });

  if (schedErr) {
    return NextResponse.json(
      { error: schedErr.message || 'No se pudo guardar el horario de soporte.' },
      { status: 400 }
    );
  }

  await adminClient.from('platform_settings').upsert(
    {
      key: 'support_sla',
      value: {
        online: parsed.data.onlineSlaText,
        offline: parsed.data.offlineSlaText,
      },
      description: 'Textos de SLA del widget de soporte',
      is_public: true,
      updated_by_email: admin.email,
    },
    { onConflict: 'key' }
  );

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'support_schedule',
    targetId: 'global',
    action: 'support_schedule_updated',
    afterData: {
      windows: rows,
      onlineSlaText: parsed.data.onlineSlaText,
      offlineSlaText: parsed.data.offlineSlaText,
    },
  });

  const updated = await getSupportScheduleStatusServer();
  return NextResponse.json({ ok: true, schedule: updated });
}
