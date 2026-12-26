'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { SupportScheduleStatus } from '@/lib/support-schedule';

interface PublicSupportWidgetProps {
  initialSchedule?: SupportScheduleStatus;
}

interface QuickTopic {
  id: string;
  label: string;
  answer: string;
  ctaHref?: string;
  ctaLabel?: string;
}

const QUICK_TOPICS: QuickTopic[] = [
  {
    id: 'demo',
    label: '¿Cómo dar de alta mi obra o laboratorio?',
    answer:
      'El alta de organizaciones en DDC es multi-tenant y aislada. Envíanos tu solicitud en el formulario inferior indicando tu empresa y frentes de obra para coordinar la configuración inicial.',
  },
  {
    id: 'verify',
    label: '¿Cómo validar un certificado QR / SHA-256?',
    answer:
      'Cualquier supervisor o auditor puede verificar un dictamen sin iniciar sesión escaneando el código QR del PDF o ingresando el código en el Verificador Público.',
    ctaHref: '/verify',
    ctaLabel: 'Ir al Verificador Público',
  },
  {
    id: 'account',
    label: 'Ya tengo cuenta y necesito soporte técnico',
    answer:
      'Por seguridad y aislamiento de datos, las incidencias de cuenta se atienden únicamente desde el chat autenticado dentro del panel DDC (con contexto de proyecto y evidencias privadas).',
    ctaHref: '/dashboard',
    ctaLabel: 'Abrir Panel DDC',
  },
];

export function PublicSupportWidget({ initialSchedule }: PublicSupportWidgetProps) {
  const pathname = usePathname() || '/';
  const dialogId = useId();
  const titleId = useId();
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [schedule, setSchedule] = useState<SupportScheduleStatus | null>(
    initialSchedule ?? null
  );
  const [loadingSchedule, setLoadingSchedule] = useState(!initialSchedule);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  // Lead form state
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [inquiryType, setInquiryType] = useState<
    'general' | 'commercial_demo' | 'onboarding' | 'certification_help'
  >('commercial_demo');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedResult, setSubmittedResult] = useState<{
    referenceCode: string;
    note: string;
  } | null>(null);

  const refreshSchedule = useCallback(async () => {
    setLoadingSchedule(true);
    try {
      const res = await fetch('/api/support/schedule', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as SupportScheduleStatus;
        setSchedule(data);
      }
    } catch {
      // Keep last known schedule
    } finally {
      setLoadingSchedule(false);
    }
  }, []);

  useEffect(() => {
    if (!initialSchedule) {
      void refreshSchedule();
    }
  }, [initialSchedule, refreshSchedule]);

  useEffect(() => {
    if (!isOpen) return;
    void refreshSchedule();
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsOpen(false);
        launcherRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, refreshSchedule]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const res = await fetch('/api/support/public-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          organization,
          email,
          phone,
          inquiryType,
          message,
          sourceRoute: pathname,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: Record<string, string>;
        referenceCode?: string;
        note?: string;
        schedule?: SupportScheduleStatus;
      };

      if (json.schedule) {
        setSchedule(json.schedule);
      }

      if (!res.ok || !json.ok || !json.referenceCode) {
        setFormError(json.error ?? 'No se pudo enviar tu consulta.');
        if (json.fieldErrors) setFieldErrors(json.fieldErrors);
        return;
      }

      setSubmittedResult({
        referenceCode: json.referenceCode,
        note: json.note ?? 'Tu consulta fue registrada correctamente.',
      });
      setMessage('');
    } catch {
      setFormError('Error de conexión al enviar tu consulta. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedTopic = QUICK_TOPICS.find((t) => t.id === selectedTopicId) ?? null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end sm:bottom-6 sm:right-6">
      {isOpen && (
        <section
          id={dialogId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="mb-3 flex max-h-[calc(100dvh-6.5rem)] w-[calc(100vw-2rem)] max-w-[396px] flex-col overflow-hidden rounded-2xl border border-zinc-700/80 bg-[#12141a] text-zinc-100 shadow-2xl"
        >
          {/* Header with authoritative schedule & live status */}
          <header className="border-b border-white/10 bg-[#181b23] px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Headphones className="h-4 w-4 shrink-0 text-[#ea580c]" aria-hidden="true" />
                  <h2 id={titleId} className="font-display text-sm font-bold text-white">
                    Orientación Pública DDC
                  </h2>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  {schedule ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
                        schedule.isOpen
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-200 border border-amber-500/30'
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
                  ) : (
                    <span className="text-zinc-400">
                      {loadingSchedule ? 'Consultando horario…' : 'Horario CDMX'}
                    </span>
                  )}
                  {schedule && (
                    <span className="font-mono text-[11px] text-zinc-400">
                      {schedule.localTimeLabel}
                    </span>
                  )}
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  launcherRef.current?.focus();
                }}
                aria-label="Cerrar chat de orientación pública"
                className="ddc-dark-focus flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {schedule && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-zinc-300">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                <span>{schedule.scheduleSummary}</span>
              </p>
            )}
          </header>

          {/* Scrollable Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {/* First Welcome Message with Schedule + Online/Offline notice */}
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-white/10 bg-[#181b23] p-3.5 text-xs leading-relaxed text-zinc-200"
            >
              <p className="font-semibold text-white">
                Bienvenido al canal comercial y de orientación de DDC.
              </p>
              <p className="mt-1 text-zinc-300">
                Este canal es público para prospectos y dudas generales; no accede a datos de
                cuentas ni proyectos activos.
              </p>
              {schedule && (
                <div className="mt-2.5 rounded-lg border border-white/10 bg-black/30 p-2.5 text-[11px] space-y-1">
                  <p className="text-zinc-200">
                    <strong>Estado actual:</strong> {schedule.statusLabel} ({schedule.localTimeLabel})
                  </p>
                  <p className="text-zinc-300">
                    <strong>Horario:</strong> {schedule.scheduleSummary}
                  </p>
                  <p className={schedule.isOpen ? 'text-emerald-300' : 'text-amber-300'}>
                    <strong>{schedule.isOpen ? 'Disponibilidad:' : 'Próxima apertura:'}</strong>{' '}
                    {schedule.nextOpeningText}
                  </p>
                </div>
              )}
            </div>

            {/* Quick Guided Topics */}
            <div>
              <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Consultas rápidas
              </p>
              <div className="space-y-1.5">
                {QUICK_TOPICS.map((topic) => {
                  const active = selectedTopicId === topic.id;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setSelectedTopicId(active ? null : topic.id)}
                      aria-expanded={active}
                      className={`ddc-dark-focus flex min-h-[44px] w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#ea580c] bg-[#ea580c]/15 text-white'
                          : 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
                      }`}
                    >
                      <span>{topic.label}</span>
                    </button>
                  );
                })}
              </div>

              {selectedTopic && (
                <div className="mt-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-zinc-100">
                  <p>{selectedTopic.answer}</p>
                  {selectedTopic.ctaHref && selectedTopic.ctaLabel && (
                    <Link
                      href={selectedTopic.ctaHref}
                      onClick={() => setIsOpen(false)}
                      className="ddc-dark-focus mt-2 inline-flex min-h-[36px] items-center font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                    >
                      {selectedTopic.ctaLabel} →
                    </Link>
                  )}
                </div>
              )}
            </div>

            {/* Commercial / General Inquiry Form */}
            <div className="border-t border-white/10 pt-3.5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                  Enviar solicitud comercial o duda
                </p>
                <ShieldCheck className="h-4 w-4 text-zinc-400" aria-hidden="true" />
              </div>

              {submittedResult ? (
                <div
                  role="status"
                  className="mt-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-xs text-emerald-100 space-y-2"
                >
                  <div className="flex items-center gap-2 font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Solicitud registrada · {submittedResult.referenceCode}</span>
                  </div>
                  <p className="leading-relaxed text-zinc-200">{submittedResult.note}</p>
                  <button
                    type="button"
                    onClick={() => setSubmittedResult(null)}
                    className="ddc-dark-focus inline-flex min-h-[44px] items-center rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    Enviar otra consulta
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-3 space-y-2.5" noValidate>
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-200"
                    >
                      {formError}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="pub-sup-name"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      Nombre completo *
                    </label>
                    <input
                      id="pub-sup-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ing. Nombre Apellido"
                      className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0d11] px-3 text-xs text-white placeholder:text-zinc-500"
                    />
                    {fieldErrors.fullName && (
                      <p className="mt-1 text-[11px] text-red-300">{fieldErrors.fullName}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="pub-sup-email"
                        className="block text-[11px] font-medium text-zinc-300"
                      >
                        Correo electrónico *
                      </label>
                      <input
                        id="pub-sup-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nombre@empresa.com"
                        className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0d11] px-3 text-xs text-white placeholder:text-zinc-500"
                      />
                      {fieldErrors.email && (
                        <p className="mt-1 text-[11px] text-red-300">{fieldErrors.email}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="pub-sup-org"
                        className="block text-[11px] font-medium text-zinc-300"
                      >
                        Organización / Obra
                      </label>
                      <input
                        id="pub-sup-org"
                        type="text"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        placeholder="Constructora o lab"
                        className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0d11] px-3 text-xs text-white placeholder:text-zinc-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="pub-sup-type"
                        className="block text-[11px] font-medium text-zinc-300"
                      >
                        Motivo
                      </label>
                      <select
                        id="pub-sup-type"
                        value={inquiryType}
                        onChange={(e) =>
                          setInquiryType(
                            e.target.value as
                              | 'general'
                              | 'commercial_demo'
                              | 'onboarding'
                              | 'certification_help'
                          )
                        }
                        className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0d11] px-2.5 text-xs text-white"
                      >
                        <option value="commercial_demo">Demostración / Alta</option>
                        <option value="onboarding">Configuración de obra</option>
                        <option value="certification_help">Duda de certificados QR</option>
                        <option value="general">Consulta general</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="pub-sup-phone"
                        className="block text-[11px] font-medium text-zinc-300"
                      >
                        Teléfono (opcional)
                      </label>
                      <input
                        id="pub-sup-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+52 ..."
                        className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0b0d11] px-3 text-xs text-white placeholder:text-zinc-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="pub-sup-msg"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      Mensaje *
                    </label>
                    <textarea
                      id="pub-sup-msg"
                      required
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Cuéntanos sobre tu proyecto, laboratorio o duda..."
                      className="ddc-dark-focus mt-1 w-full rounded-lg border border-white/15 bg-[#0b0d11] p-2.5 text-xs text-white placeholder:text-zinc-500"
                    />
                    {fieldErrors.message && (
                      <p className="mt-1 text-[11px] text-red-300">{fieldErrors.message}</p>
                    )}
                  </div>

                  {schedule && !schedule.isOpen && (
                    <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
                      Estamos fuera de horario. Tu solicitud se guardará ahora y te responderemos a
                      partir de: <strong>{schedule.nextOpeningText}</strong>.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="ddc-dark-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#c2410c] disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Enviando solicitud…</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>Enviar consulta</span>
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Floating Launcher FAB (52x52px executive circular button, >= 44x44px touch target) */}
      <div className="group relative flex items-center">
        {!isOpen && (
          <span
            aria-hidden="true"
            className="pointer-events-none mr-2.5 hidden whitespace-nowrap rounded-lg border border-white/10 bg-[#12151c]/95 px-3 py-1.5 text-xs font-medium text-zinc-200 opacity-0 shadow-lg backdrop-blur-md transition-all duration-200 group-hover:opacity-100 sm:inline-flex sm:items-center sm:gap-2"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                schedule?.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>Soporte DDC · {schedule?.statusLabel ?? 'Horario CDMX'}</span>
          </span>
        )}
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-controls={dialogId}
          aria-label={
            isOpen
              ? 'Cerrar chat de orientación pública DDC'
              : `Abrir orientación pública DDC (${schedule?.statusLabel ?? 'Horario CDMX'})`
          }
          className="ddc-dark-focus relative flex h-[52px] w-[52px] items-center justify-center rounded-full bg-gradient-to-br from-[#f97316] to-[#c2410c] text-white ring-1 ring-white/20 shadow-[0_12px_28px_-6px_rgba(234,88,12,0.65)] transition-all duration-200 hover:scale-105 hover:shadow-[0_16px_32px_-6px_rgba(234,88,12,0.8)] active:scale-95"
        >
          {isOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          )}
          <span
            aria-hidden="true"
            className={`absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-[#0f1115] ${
              schedule?.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
