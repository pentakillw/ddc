'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Clock,
  Headphones,
  LifeBuoy,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import type { SupportScheduleStatus } from '@/lib/support-schedule';

interface SupportHighlightSectionProps {
  initialSchedule: SupportScheduleStatus;
  compact?: boolean;
}

export function SupportHighlightSection({
  initialSchedule,
  compact = false,
}: SupportHighlightSectionProps) {
  const [schedule, setSchedule] = useState<SupportScheduleStatus>(initialSchedule);

  useEffect(() => {
    let active = true;
    void fetch('/api/support/schedule', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SupportScheduleStatus | null) => {
        if (active && data) {
          setSchedule(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (compact) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#18181b]/75 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
            SOPORTE TÉCNICO CONTROLADO
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              schedule.isOpen
                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/35 bg-amber-500/15 text-amber-200'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                schedule.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              aria-hidden="true"
            />
            <span>{schedule.statusLabel}</span>
          </span>
        </div>

        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-zinc-200">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#ea580c]" aria-hidden="true" />
          <span>{schedule.scheduleSummary}</span>
        </p>

        <p className="mt-2 text-xs leading-relaxed text-zinc-400">
          {schedule.isOpen
            ? schedule.nextOpeningText
            : `Fuera de horario: puedes registrar tu solicitud o ticket con seguimiento a partir de ${schedule.nextOpeningText}.`}
        </p>

        <div className="mt-4 space-y-2 border-t border-white/10 pt-3.5 text-xs text-zinc-300">
          <p className="flex items-start gap-2">
            <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>
              <strong>Orientación pública:</strong> dudas generales y alta de organizaciones desde
              este sitio (sin acceso a datos de obra).
            </span>
          </p>
          <p className="flex items-start gap-2">
            <LifeBuoy className="mt-0.5 h-4 w-4 shrink-0 text-[#ea580c]" aria-hidden="true" />
            <span>
              <strong>Soporte de cuenta:</strong> exclusivo dentro del panel autenticado con
              contexto de proyecto y evidencias privadas.
            </span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="controlled-support-heading"
      className="border-b border-white/10 bg-[#0f1115] py-20 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#ea580c]">
              SOPORTE TÉCNICO CONTROLADO
            </span>
            <h2
              id="controlled-support-heading"
              className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
            >
              Atención con horarios reales y canales estrictamente aislados.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
              En DDC separamos la orientación para nuevos clientes del soporte técnico de cuentas
              activas para proteger los datos de cada obra y ofrecer seguimiento trazable.
            </p>
          </div>

          {/* Live Availability Pill */}
          <div
            role="status"
            aria-live="polite"
            className="rounded-2xl border border-white/10 bg-[#18181b] p-4 sm:min-w-[320px]"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Disponibilidad en vivo
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  schedule.isOpen
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    schedule.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <span>{schedule.statusLabel}</span>
              </span>
            </div>
            <p className="mt-2.5 flex items-start gap-2 text-xs text-zinc-200">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>{schedule.scheduleSummary}</span>
            </p>
            <p className="mt-1.5 text-[11px] text-zinc-400">
              {schedule.isOpen
                ? `${schedule.nextOpeningText}.`
                : `Próxima apertura: ${schedule.nextOpeningText}.`}
            </p>
          </div>
        </div>

        {/* Two Isolated Channels Comparison */}
        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <article className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#18181b]/75 p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                  <Headphones className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-[11px] text-zinc-300">
                  CANAL PÚBLICO
                </span>
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-white">
                Orientación para Nuevos Clientes
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                Disponible en las páginas públicas y el verificador QR para resolver dudas
                generales, explicar la metodología de ensayos o solicitar el alta de tu constructora
                o laboratorio. Nunca consulta datos de clientes ni proyectos.
              </p>
            </div>
            <div className="mt-6 border-t border-white/10 pt-4">
              <Link
                href="/contacto"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-amber-400 hover:text-amber-300"
              >
                <span>Solicitar información o demostración</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>

          <article className="flex flex-col justify-between rounded-2xl border border-[#ea580c]/35 bg-[#18181b]/75 p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#ea580c]/40 bg-[#ea580c]/15 text-[#ea580c]">
                  <LifeBuoy className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#ea580c]/35 bg-[#ea580c]/15 px-2.5 py-1 font-mono text-[11px] text-amber-200">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>SOLO CON SESIÓN</span>
                </span>
              </div>
              <h3 className="mt-5 font-display text-xl font-bold text-white">
                Soporte Técnico Autenticado de Cuenta
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                Integrado exclusivamente dentro del sistema operativo DDC. Adjunta previa
                confirmación del usuario el contexto de organización, pantalla y obra activa, con
                carga de evidencias en almacenamiento privado protegido por RLS.
              </p>
            </div>
            <div className="mt-6 border-t border-white/10 pt-4">
              <Link
                href="/dashboard"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#ea580c] hover:text-amber-400"
              >
                <span>Ingresar al panel operativo DDC</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>

        {/* Explicit After-Hours Policy Banner */}
        <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5 text-xs leading-relaxed text-zinc-300 sm:text-sm">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
          <p>
            <strong className="text-white">¿Qué ocurre fuera de horario?</strong> No prometemos
            atención 24/7 ficticia. Si necesitas apoyo fuera de la ventana operativa (Hora CDMX),
            puedes registrar tu solicitud comercial o ticket de incidencia con prioridad; quedará
            guardado con folio y recibirá seguimiento a partir de la próxima apertura ({schedule.nextOpeningText}).
          </p>
        </div>
      </div>
    </section>
  );
}
