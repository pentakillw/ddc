'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  LifeBuoy,
  Loader2,
  Paperclip,
  Plus,
  Send,
  ShieldAlert,
  Ticket,
  X,
} from 'lucide-react';
import type {
  ProjectRecord,
  SupportTicketPriority,
  SupportTicketRecord,
  SupportTicketStatus,
  UserProfile,
} from '@/lib/domain/types';
import type { SupportScheduleStatus } from '@/lib/support-schedule';

interface AccountSupportWidgetProps {
  profile: UserProfile | null;
  projects: ProjectRecord[];
  supabaseConfigured: boolean;
}

const STATUS_META: Record<
  SupportTicketStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: 'Abierto',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  waiting_support: {
    label: 'En espera de soporte',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  resolved: {
    label: 'Resuelto',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  closed: {
    label: 'Cerrado',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};

const PRIORITY_LABELS: Record<SupportTicketPriority, string> = {
  low: 'Baja',
  normal: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
};

export function AccountSupportWidget({
  profile,
  projects,
  supabaseConfigured,
}: AccountSupportWidgetProps) {
  const pathname = usePathname() || '/dashboard';
  const dialogId = useId();
  const titleId = useId();
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'new' | 'tickets'>('new');
  const [schedule, setSchedule] = useState<SupportScheduleStatus | null>(null);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // New ticket form state
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState<SupportTicketPriority>('normal');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id ?? '');
  const [errorSummary, setErrorSummary] = useState('');
  const [body, setBody] = useState('');
  const [contextConfirmed, setContextConfirmed] = useState(false);
  const [attachmentPath, setAttachmentPath] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  // Follow-up reply state
  const [replyBody, setReplyBody] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  const hasValidSession = Boolean(profile?.id && profile?.tenant_id);

  useEffect(() => {
    if (!selectedProjectId && projects[0]?.id) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  const fetchScheduleAndTickets = useCallback(async () => {
    if (!hasValidSession) return;
    try {
      const schedRes = await fetch('/api/support/schedule', { cache: 'no-store' });
      if (schedRes.ok) {
        setSchedule((await schedRes.json()) as SupportScheduleStatus);
      }
    } catch {
      // Keep previous schedule
    }

    if (!supabaseConfigured) return;
    setLoadingTickets(true);
    try {
      const res = await fetch('/api/support/tickets', { cache: 'no-store' });
      if (res.ok) {
        const json = (await res.json()) as {
          tickets?: SupportTicketRecord[];
          schedule?: SupportScheduleStatus;
        };
        if (Array.isArray(json.tickets)) setTickets(json.tickets);
        if (json.schedule) setSchedule(json.schedule);
      }
    } catch {
      // Keep empty list
    } finally {
      setLoadingTickets(false);
    }
  }, [hasValidSession, supabaseConfigured]);

  useEffect(() => {
    if (!hasValidSession) return;
    // Fetch initial schedule from server on mount
    void fetch('/api/support/schedule', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: SupportScheduleStatus | null) => {
        if (data) setSchedule(data);
      })
      .catch(() => {});
  }, [hasValidSession]);

  useEffect(() => {
    if (!isOpen || !hasValidSession) return;
    void fetchScheduleAndTickets();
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
  }, [isOpen, hasValidSession, fetchScheduleAndTickets]);

  // Strict guard: NEVER render account support widget without an authenticated profile
  if (!hasValidSession || !profile) {
    return null;
  }

  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? null;
  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFeedbackError(null);
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/support/attachments', {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        attachmentPath?: string;
        fileName?: string;
      };
      if (!res.ok || !json.ok || !json.attachmentPath) {
        setFeedbackError(json.error ?? 'No se pudo adjuntar el archivo.');
        return;
      }
      setAttachmentPath(json.attachmentPath);
      setAttachmentName(json.fileName ?? file.name);
    } catch {
      setFeedbackError('Error al subir la evidencia.');
    } finally {
      setUploadingFile(false);
      event.target.value = '';
    }
  }

  async function handleCreateTicket(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (!contextConfirmed) {
      setFeedbackError(
        'Confirma la casilla de contexto técnico antes de registrar el ticket.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          body,
          priority,
          routePath: pathname,
          projectId: selectedProjectId || null,
          errorSummary: errorSummary.trim() || null,
          attachmentPath,
          contextConfirmed: true,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        ticket?: SupportTicketRecord;
        schedule?: SupportScheduleStatus;
      };

      const effectiveSchedule = json.schedule ?? schedule;
      if (json.schedule) setSchedule(json.schedule);

      if (!res.ok || !json.ok || !json.ticket) {
        setFeedbackError(json.error ?? 'No se pudo registrar el ticket.');
        return;
      }

      setTickets((prev) => [json.ticket!, ...prev]);
      setSelectedTicketId(json.ticket.id);
      setSubject('');
      setBody('');
      setErrorSummary('');
      setAttachmentPath(null);
      setAttachmentName(null);
      setContextConfirmed(false);
      setFeedbackSuccess(
        effectiveSchedule && !effectiveSchedule.isOpen
          ? `Incidencia registrada fuera de horario con prioridad ${PRIORITY_LABELS[priority]}. Próxima apertura: ${effectiveSchedule.nextOpeningText}.`
          : 'Ticket registrado correctamente en tu organización.'
      );
      setActiveTab('tickets');
    } catch {
      setFeedbackError('Error de conexión al registrar el ticket.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendReply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedTicket || !replyBody.trim()) return;
    setReplySubmitting(true);
    setFeedbackError(null);

    try {
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: replyBody.trim(),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: SupportTicketRecord['messages'][number];
        schedule?: SupportScheduleStatus;
      };
      if (json.schedule) setSchedule(json.schedule);
      if (!res.ok || !json.ok || !json.message) {
        setFeedbackError(json.error ?? 'No se pudo enviar el mensaje.');
        return;
      }

      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicket.id
            ? {
                ...t,
                status: 'waiting_support',
                messages: [...t.messages, json.message!],
              }
            : t
        )
      );
      setReplyBody('');
    } catch {
      setFeedbackError('Error de conexión al enviar tu mensaje.');
    } finally {
      setReplySubmitting(false);
    }
  }

  async function handleUpdateTicketStatus(
    ticketId: string,
    nextStatus: SupportTicketStatus
  ) {
    setFeedbackError(null);
    try {
      const res = await fetch(`/api/support/tickets/${ticketId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        setFeedbackError('No se pudo actualizar el estado del ticket.');
        return;
      }
      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: nextStatus } : t))
      );
    } catch {
      setFeedbackError('Error al actualizar el estado.');
    }
  }

  return (
    <div className="fixed bottom-[72px] right-4 z-40 flex flex-col items-end lg:bottom-6 lg:right-6">
      {isOpen && (
        <section
          id={dialogId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={titleId}
          className="mb-3 flex max-h-[calc(100dvh-9rem)] w-[calc(100vw-2rem)] max-w-[420px] flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl lg:max-h-[calc(100dvh-6.5rem)]"
        >
          {/* Dark Technical Header */}
          <header className="border-b border-zinc-800 bg-[#121212] px-4 py-3.5 text-white">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <LifeBuoy className="h-4 w-4 shrink-0 text-orange-500" aria-hidden="true" />
                  <h2 id={titleId} className="font-display text-sm font-bold text-white">
                    Soporte Técnico de Cuenta
                  </h2>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  {schedule && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ${
                        schedule.isOpen
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                          : 'border border-amber-500/40 bg-amber-500/15 text-amber-200'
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
                  )}
                  <span className="truncate text-[11px] text-zinc-400">
                    {profile.organization_name ?? 'Organización activa'}
                  </span>
                </div>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  launcherRef.current?.focus();
                }}
                aria-label="Cerrar soporte técnico de cuenta"
                className="ddc-dark-focus flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {schedule && (
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-zinc-300">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                <span>{schedule.scheduleSummary}</span>
              </p>
            )}

            {/* Tabs */}
            <div className="mt-3 grid grid-cols-2 gap-1.5" role="tablist" aria-label="Vistas de soporte">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'new'}
                onClick={() => {
                  setActiveTab('new');
                  setFeedbackError(null);
                  setFeedbackSuccess(null);
                }}
                className={`ddc-dark-focus flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === 'new'
                    ? 'bg-orange-600 text-white'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nueva incidencia</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tickets'}
                onClick={() => {
                  setActiveTab('tickets');
                  setFeedbackError(null);
                  setFeedbackSuccess(null);
                }}
                className={`ddc-dark-focus flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeTab === 'tickets'
                    ? 'bg-orange-600 text-white'
                    : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
                }`}
              >
                <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mis tickets ({tickets.length})</span>
              </button>
            </div>
          </header>

          {/* Content */}
          <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
            {schedule && !schedule.isOpen && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950"
              >
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Soporte fuera de horario ({schedule.localTimeLabel})</p>
                  <p className="mt-0.5 leading-snug">
                    Puedes registrar tu incidencia con prioridad ahora. Próxima apertura:{' '}
                    <strong>{schedule.nextOpeningText}</strong>.
                  </p>
                </div>
              </div>
            )}

            {feedbackError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-900"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                <span>{feedbackError}</span>
              </div>
            )}

            {feedbackSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>{feedbackSuccess}</span>
              </div>
            )}

            {activeTab === 'new' ? (
              <form onSubmit={handleCreateTicket} className="space-y-3" noValidate>
                <div>
                  <label htmlFor="acc-sup-subject" className="block text-xs font-semibold text-slate-700">
                    Asunto de la incidencia *
                  </label>
                  <input
                    id="acc-sup-subject"
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Ej. Error al emitir certificado o capturar ensayo"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="acc-sup-priority" className="block text-xs font-semibold text-slate-700">
                      Prioridad
                    </label>
                    <select
                      id="acc-sup-priority"
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as SupportTicketPriority)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                    >
                      <option value="low">Baja</option>
                      <option value="normal">Normal</option>
                      <option value="high">Alta</option>
                      <option value="urgent">Urgente (bloqueo en obra)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="acc-sup-project" className="block text-xs font-semibold text-slate-700">
                      Proyecto activo
                    </label>
                    <select
                      id="acc-sup-project"
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900"
                    >
                      <option value="">Sin proyecto específico</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="acc-sup-body" className="block text-xs font-semibold text-slate-700">
                    Descripción detallada *
                  </label>
                  <textarea
                    id="acc-sup-body"
                    required
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Describe qué acción estabas realizando y el resultado esperado..."
                    className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="acc-sup-error" className="block text-xs font-semibold text-slate-700">
                    Resumen de error de formulario/registro (opcional)
                  </label>
                  <input
                    id="acc-sup-error"
                    type="text"
                    value={errorSummary}
                    onChange={(e) => setErrorSummary(e.target.value)}
                    placeholder="Ej. Folio MU-2026-014 devolvió error 409"
                    className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-xs text-slate-900"
                  />
                </div>

                {/* Private Evidence Attachment */}
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Captura / evidencia (bucket privado, máx. 5 MB)
                    </span>
                    <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                      {uploadingFile ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{uploadingFile ? 'Subiendo…' : 'Adjuntar'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={handleFileChange}
                        disabled={uploadingFile}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  {attachmentName && (
                    <div className="mt-2 flex items-center justify-between rounded-md bg-white px-2.5 py-1.5 text-[11px] text-slate-700 border border-slate-200">
                      <span className="flex items-center gap-1.5 truncate">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-orange-600" aria-hidden="true" />
                        <span className="truncate">{attachmentName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentPath(null);
                          setAttachmentName(null);
                        }}
                        aria-label="Quitar archivo adjunto"
                        className="ml-2 text-slate-500 hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Visible Context Preview & Mandatory Confirmation */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700 space-y-1.5">
                  <p className="font-bold uppercase tracking-wider text-slate-500">
                    Contexto técnico que se adjuntará
                  </p>
                  <ul className="space-y-0.5 font-mono text-[10px] text-slate-600 break-all">
                    <li>tenant_id: {profile.tenant_id}</li>
                    <li>user_id: {profile.id}</li>
                    <li>route_pathname: {pathname}</li>
                    <li>
                      active_project_id:{' '}
                      {activeProject ? `${activeProject.id} (${activeProject.code})` : 'ninguno'}
                    </li>
                  </ul>
                  <label className="mt-2 flex min-h-[44px] cursor-pointer items-start gap-2 pt-1 text-xs text-slate-800">
                    <input
                      type="checkbox"
                      checked={contextConfirmed}
                      onChange={(e) => setContextConfirmed(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                    />
                    <span>
                      Confirmo adjuntar este contexto técnico de mi sesión para agilizar el
                      diagnóstico.
                    </span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={submitting || uploadingFile}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-orange-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Registrando ticket…</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Registrar ticket de soporte</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              /* Tickets List & Thread View */
              <div className="space-y-3">
                {loadingTickets ? (
                  <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Cargando tickets de tu organización…</span>
                  </div>
                ) : selectedTicket ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedTicketId(null)}
                        className="inline-flex min-h-[36px] items-center text-xs font-semibold text-orange-700 hover:underline"
                      >
                        ← Volver a mis tickets
                      </button>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_META[selectedTicket.status].badgeClass
                        }`}
                      >
                        {STATUS_META[selectedTicket.status].label}
                      </span>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                      <p className="font-bold text-slate-900">{selectedTicket.subject}</p>
                      <p className="mt-1 font-mono text-[10px] text-slate-500">
                        Ruta: {selectedTicket.route_path} · Prioridad:{' '}
                        {PRIORITY_LABELS[selectedTicket.priority]}
                      </p>
                      {selectedTicket.error_summary && (
                        <p className="mt-1.5 rounded bg-red-50 px-2 py-1 text-[11px] text-red-800">
                          Error: {selectedTicket.error_summary}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      {selectedTicket.messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`rounded-xl p-3 text-xs ${
                            msg.sender_type === 'user'
                              ? 'ml-4 bg-orange-50 border border-orange-200 text-slate-900'
                              : 'mr-4 bg-slate-100 border border-slate-200 text-slate-900'
                          }`}
                        >
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                          {msg.attachment_path && (
                            <p className="mt-1.5 inline-flex items-center gap-1 font-mono text-[10px] text-slate-600">
                              <Paperclip className="h-3 w-3" aria-hidden="true" />
                              <span>Evidencia privada adjunta</span>
                            </p>
                          )}
                        </div>
                      ))}
                    </div>

                    {selectedTicket.status !== 'closed' && (
                      <form onSubmit={handleSendReply} className="space-y-2">
                        <label htmlFor="acc-sup-reply" className="sr-only">
                          Escribir seguimiento del ticket
                        </label>
                        <textarea
                          id="acc-sup-reply"
                          rows={2}
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Añadir información o respuesta..."
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex gap-1.5">
                            {selectedTicket.status !== 'resolved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateTicketStatus(selectedTicket.id, 'resolved')
                                }
                                className="min-h-[36px] rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                Marcar resuelto
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void handleUpdateTicketStatus(selectedTicket.id, 'closed')
                              }
                              className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Cerrar
                            </button>
                          </div>
                          <button
                            type="submit"
                            disabled={replySubmitting || !replyBody.trim()}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Enviar</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                ) : tickets.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">Sin tickets registrados</p>
                    <p className="mt-1">
                      Cuando reportes una incidencia en tu cuenta aparecerá aquí con su historial y
                      estado en tiempo real.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                  setActiveTab('new');
                  setFeedbackError(null);
                  setFeedbackSuccess(null);
                }}
                      className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-700"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Crear primer ticket</span>
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {tickets.map((ticket) => (
                      <li key={ticket.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-left transition-colors hover:border-orange-400 hover:bg-orange-50/30"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900 line-clamp-1">
                              {ticket.subject}
                            </p>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                STATUS_META[ticket.status].badgeClass
                              }`}
                            >
                              {STATUS_META[ticket.status].label}
                            </span>
                          </div>
                          <p className="mt-1 font-mono text-[10px] text-slate-500">
                            {ticket.route_path} · Prioridad {PRIORITY_LABELS[ticket.priority]} ·{' '}
                            {ticket.messages.length} msg
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Floating Launcher FAB (above mobile bottom nav on <1024px, 52x52px circular) */}
      <div className="group relative flex items-center">
        {!isOpen && (
          <span
            aria-hidden="true"
            className="pointer-events-none mr-2.5 hidden whitespace-nowrap rounded-lg border border-zinc-700/80 bg-[#121212]/95 px-3 py-1.5 text-xs font-medium text-zinc-100 opacity-0 shadow-lg backdrop-blur-md transition-all duration-200 group-hover:opacity-100 sm:inline-flex sm:items-center sm:gap-2"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                schedule?.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>Soporte de Cuenta</span>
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
              ? 'Cerrar soporte técnico de cuenta'
              : `Abrir soporte técnico de cuenta (${schedule?.statusLabel ?? 'Horario CDMX'})`
          }
          className="ddc-dark-focus relative flex h-[52px] w-[52px] items-center justify-center rounded-full bg-gradient-to-br from-[#f97316] to-[#c2410c] text-white ring-1 ring-white/20 shadow-[0_12px_28px_-6px_rgba(234,88,12,0.55)] transition-all duration-200 hover:scale-105 hover:shadow-[0_16px_32px_-6px_rgba(234,88,12,0.75)] active:scale-95"
        >
          {isOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <LifeBuoy className="h-5 w-5" aria-hidden="true" />
          )}
          <span
            aria-hidden="true"
            className={`absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-[#f4f5f7] ${
              schedule?.isOpen ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
