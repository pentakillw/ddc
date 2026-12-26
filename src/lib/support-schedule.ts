import { getSupabaseConfig } from '@/lib/supabase/config';

export const SUPPORT_TIMEZONE = 'America/Mexico_City' as const;

export type DayOfWeekIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Domingo, 1 = Lunes ... 6 = Sábado

export interface DayScheduleWindow {
  dayOfWeek: DayOfWeekIndex;
  dayName: string;
  shortName: string;
  isOpen: boolean;
  /** HH:MM in 24h format, e.g. "09:00" */
  openTime: string | null;
  /** HH:MM in 24h format, e.g. "18:00" */
  closeTime: string | null;
}

export interface SupportScheduleConfig {
  timezone: typeof SUPPORT_TIMEZONE;
  windows: DayScheduleWindow[];
  onlineSlaText: string;
  offlineSlaText: string;
}

export interface SupportScheduleStatus {
  timezone: typeof SUPPORT_TIMEZONE;
  isOpen: boolean;
  statusLabel: 'En línea' | 'Fuera de horario';
  scheduleSummary: string;
  nextOpeningText: string;
  responseSlaText: string;
  serverTimeIso: string;
  localTimeLabel: string;
  windows: DayScheduleWindow[];
}

const DAY_META: ReadonlyArray<{ dayOfWeek: DayOfWeekIndex; dayName: string; shortName: string }> = [
  { dayOfWeek: 0, dayName: 'Domingo', shortName: 'Dom' },
  { dayOfWeek: 1, dayName: 'Lunes', shortName: 'Lun' },
  { dayOfWeek: 2, dayName: 'Martes', shortName: 'Mar' },
  { dayOfWeek: 3, dayName: 'Miércoles', shortName: 'Mié' },
  { dayOfWeek: 4, dayName: 'Jueves', shortName: 'Jue' },
  { dayOfWeek: 5, dayName: 'Viernes', shortName: 'Vie' },
  { dayOfWeek: 6, dayName: 'Sábado', shortName: 'Sáb' },
];

const WEEKDAY_EN_TO_INDEX: Record<string, DayOfWeekIndex> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function isValidTimeString(value: string | null | undefined): value is string {
  if (!value) return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim());
}

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

function parseRangeEnv(
  raw: string | undefined,
  fallback: { isOpen: boolean; openTime: string | null; closeTime: string | null }
): { isOpen: boolean; openTime: string | null; closeTime: string | null } {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'closed' || trimmed === 'cerrado' || trimmed === 'off') {
    return { isOpen: false, openTime: null, closeTime: null };
  }
  const parts = trimmed.split('-').map((p) => p.trim());
  if (parts.length === 2 && isValidTimeString(parts[0]) && isValidTimeString(parts[1])) {
    if (parseMinutes(parts[1]) > parseMinutes(parts[0])) {
      return { isOpen: true, openTime: parts[0], closeTime: parts[1] };
    }
  }
  return fallback;
}

/**
 * Lee la configuración de horarios desde variables de entorno (fuente única).
 * Soporta SUPPORT_SCHEDULE_JSON o variables por bloque:
 *   SUPPORT_HOURS_WEEKDAY="09:00-18:00"
 *   SUPPORT_HOURS_SATURDAY="09:00-14:00"
 *   SUPPORT_HOURS_SUNDAY="closed"
 */
export function getEnvSupportScheduleConfig(): SupportScheduleConfig {
  const weekday = parseRangeEnv(process.env.SUPPORT_HOURS_WEEKDAY, {
    isOpen: true,
    openTime: '09:00',
    closeTime: '18:00',
  });
  const saturday = parseRangeEnv(process.env.SUPPORT_HOURS_SATURDAY, {
    isOpen: true,
    openTime: '09:00',
    closeTime: '14:00',
  });
  const sunday = parseRangeEnv(process.env.SUPPORT_HOURS_SUNDAY, {
    isOpen: false,
    openTime: null,
    closeTime: null,
  });

  let windows: DayScheduleWindow[] = DAY_META.map((meta) => {
    const slot =
      meta.dayOfWeek === 0 ? sunday : meta.dayOfWeek === 6 ? saturday : weekday;
    return {
      ...meta,
      isOpen: slot.isOpen,
      openTime: slot.openTime,
      closeTime: slot.closeTime,
    };
  });

  const jsonRaw = process.env.SUPPORT_SCHEDULE_JSON?.trim();
  if (jsonRaw) {
    try {
      const parsed = JSON.parse(jsonRaw) as Array<{
        dayOfWeek?: number;
        isOpen?: boolean;
        openTime?: string | null;
        closeTime?: string | null;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const byDay = new Map<number, (typeof parsed)[number]>();
        for (const item of parsed) {
          if (
            typeof item.dayOfWeek === 'number' &&
            item.dayOfWeek >= 0 &&
            item.dayOfWeek <= 6
          ) {
            byDay.set(item.dayOfWeek, item);
          }
        }
        windows = DAY_META.map((meta) => {
          const override = byDay.get(meta.dayOfWeek);
          if (!override) {
            return windows[meta.dayOfWeek];
          }
          const validTimes =
            Boolean(override.isOpen) &&
            isValidTimeString(override.openTime) &&
            isValidTimeString(override.closeTime) &&
            parseMinutes(override.closeTime) > parseMinutes(override.openTime);
          return {
            ...meta,
            isOpen: validTimes,
            openTime: validTimes ? override.openTime!.trim() : null,
            closeTime: validTimes ? override.closeTime!.trim() : null,
          };
        });
      }
    } catch {
      // Fallback to block env/default config if JSON is malformed
    }
  }

  return {
    timezone: SUPPORT_TIMEZONE,
    windows,
    onlineSlaText:
      process.env.SUPPORT_SLA_ONLINE?.trim() ||
      'Atención activa por el equipo técnico DDC en horario laboral (CDMX).',
    offlineSlaText:
      process.env.SUPPORT_SLA_OFFLINE?.trim() ||
      'Tu solicitud quedará registrada con folio y se atenderá a partir de la próxima apertura.',
  };
}

function getMexicoCityParts(date: Date): {
  dayOfWeek: DayOfWeekIndex;
  hours: number;
  minutes: number;
  localTimeLabel: string;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: SUPPORT_TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(date);
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const hours = rawHour === 24 ? 0 : rawHour;
  const minutes = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const dayOfWeek = WEEKDAY_EN_TO_INDEX[weekdayStr] ?? 1;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');

  return {
    dayOfWeek,
    hours,
    minutes,
    localTimeLabel: `${hh}:${mm} (CDMX)`,
  };
}

export function buildScheduleSummary(windows: DayScheduleWindow[]): string {
  // Ordered Mon..Sun for readability in Spanish
  const orderedIndices: DayOfWeekIndex[] = [1, 2, 3, 4, 5, 6, 0];
  const groups: Array<{ days: DayScheduleWindow[]; label: string }> = [];

  for (const idx of orderedIndices) {
    const win = windows[idx];
    const slotLabel =
      win.isOpen && win.openTime && win.closeTime
        ? `${win.openTime}–${win.closeTime}`
        : 'Cerrado';

    const prev = groups[groups.length - 1];
    if (prev && prev.label === slotLabel) {
      prev.days.push(win);
    } else {
      groups.push({ days: [win], label: slotLabel });
    }
  }

  const formatted = groups.map((g) => {
    const dayRange =
      g.days.length === 1
        ? g.days[0].shortName
        : `${g.days[0].shortName}–${g.days[g.days.length - 1].shortName}`;
    return `${dayRange} ${g.label}`;
  });

  return `${formatted.join(' · ')} (Hora CDMX)`;
}

function computeNextOpeningText(
  windows: DayScheduleWindow[],
  currentDay: DayOfWeekIndex,
  currentMinutes: number
): string {
  const todayWindow = windows[currentDay];
  if (
    todayWindow.isOpen &&
    todayWindow.openTime &&
    currentMinutes < parseMinutes(todayWindow.openTime)
  ) {
    return `Hoy a las ${todayWindow.openTime} (CDMX)`;
  }

  for (let offset = 1; offset <= 7; offset++) {
    const nextIdx = ((currentDay + offset) % 7) as DayOfWeekIndex;
    const nextWin = windows[nextIdx];
    if (nextWin.isOpen && nextWin.openTime) {
      if (offset === 1) {
        return `Mañana (${nextWin.dayName}) a las ${nextWin.openTime} (CDMX)`;
      }
      return `${nextWin.dayName} a las ${nextWin.openTime} (CDMX)`;
    }
  }

  return 'Consultar disponibilidad con el equipo DDC';
}

export function evaluateSupportSchedule(
  now: Date = new Date(),
  config: SupportScheduleConfig = getEnvSupportScheduleConfig()
): SupportScheduleStatus {
  const { dayOfWeek, hours, minutes, localTimeLabel } = getMexicoCityParts(now);
  const currentMinutes = hours * 60 + minutes;
  const todayWindow = config.windows[dayOfWeek];

  let isOpen = false;
  if (todayWindow.isOpen && todayWindow.openTime && todayWindow.closeTime) {
    const openMin = parseMinutes(todayWindow.openTime);
    const closeMin = parseMinutes(todayWindow.closeTime);
    isOpen = currentMinutes >= openMin && currentMinutes < closeMin;
  }

  const scheduleSummary = buildScheduleSummary(config.windows);
  const nextOpeningText = isOpen
    ? `Atención disponible hoy hasta las ${todayWindow.closeTime} (CDMX)`
    : computeNextOpeningText(config.windows, dayOfWeek, currentMinutes);

  return {
    timezone: SUPPORT_TIMEZONE,
    isOpen,
    statusLabel: isOpen ? 'En línea' : 'Fuera de horario',
    scheduleSummary,
    nextOpeningText,
    responseSlaText: isOpen ? config.onlineSlaText : config.offlineSlaText,
    serverTimeIso: now.toISOString(),
    localTimeLabel,
    windows: config.windows,
  };
}

/**
 * Evalúa el horario en el servidor (fuente única de verdad).
 * Si existe la tabla `support_schedules` poblada en Supabase, la usa;
 * de lo contrario usa la configuración centralizada de `.env` / defecto.
 */
export async function getSupportScheduleStatusServer(
  now: Date = new Date()
): Promise<SupportScheduleStatus> {
  const baseConfig = getEnvSupportScheduleConfig();
  const supabaseCfg = getSupabaseConfig();

  if (supabaseCfg.isConfigured) {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const client = createClient(supabaseCfg.url, supabaseCfg.publishableKey, {
        auth: { persistSession: false },
      });
      const [{ data, error }, { data: slaRow }] = await Promise.all([
        client
          .from('support_schedules')
          .select('day_of_week, is_open, open_time, close_time')
          .order('day_of_week', { ascending: true }),
        client
          .from('platform_settings')
          .select('value')
          .eq('key', 'support_sla')
          .maybeSingle(),
      ]);

      const slaVal =
        slaRow && typeof slaRow.value === 'object' && slaRow.value !== null
          ? (slaRow.value as { online?: string; offline?: string })
          : null;

      const onlineSlaText =
        typeof slaVal?.online === 'string' && slaVal.online.trim()
          ? slaVal.online.trim()
          : baseConfig.onlineSlaText;
      const offlineSlaText =
        typeof slaVal?.offline === 'string' && slaVal.offline.trim()
          ? slaVal.offline.trim()
          : baseConfig.offlineSlaText;

      if (!error && Array.isArray(data) && data.length > 0) {
        const byDay = new Map<
          number,
          { is_open: boolean; open_time: string | null; close_time: string | null }
        >();
        for (const row of data) {
          byDay.set(Number(row.day_of_week), {
            is_open: Boolean(row.is_open),
            open_time: typeof row.open_time === 'string' ? row.open_time.slice(0, 5) : null,
            close_time: typeof row.close_time === 'string' ? row.close_time.slice(0, 5) : null,
          });
        }

        const mergedWindows: DayScheduleWindow[] = DAY_META.map((meta) => {
          const row = byDay.get(meta.dayOfWeek);
          if (!row) return baseConfig.windows[meta.dayOfWeek];
          const valid =
            row.is_open &&
            isValidTimeString(row.open_time) &&
            isValidTimeString(row.close_time) &&
            parseMinutes(row.close_time) > parseMinutes(row.open_time);
          return {
            ...meta,
            isOpen: valid,
            openTime: valid ? row.open_time : null,
            closeTime: valid ? row.close_time : null,
          };
        });

        return evaluateSupportSchedule(now, {
          ...baseConfig,
          onlineSlaText,
          offlineSlaText,
          windows: mergedWindows,
        });
      }

      if (slaVal) {
        return evaluateSupportSchedule(now, {
          ...baseConfig,
          onlineSlaText,
          offlineSlaText,
        });
      }
    } catch {
      // Safe fallback to env/default schedule if table is not yet migrated
    }
  }

  return evaluateSupportSchedule(now, baseConfig);
}
