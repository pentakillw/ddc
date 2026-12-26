'use client';

import React, { useState } from 'react';
import {
  Clock,
  Inbox,
  Mail,
  Save,
  Send,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import type {
  AdminEmailLog,
  AdminEmailProviderStatus,
  AdminLead,
  AdminScheduleWindow,
  AdminSupportTicket,
  AdminUserRecord,
  FeedbackSetter,
} from '../admin-types';

/* ============================================================================
 * 1. SUPPORT TICKETS SECTION
 * ========================================================================== */
interface SupportSectionProps {
  tickets: AdminSupportTicket[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function SupportSection({
  tickets,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: SupportSectionProps) {
  const [selectedId, setSelectedId] = useState<string | null>(tickets[0]?.id ?? null);
  const [replyText, setReplyText] = useState('');

  const selected = tickets.find((t) => t.id === selectedId) ?? tickets[0] ?? null;

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: selected.id, body: replyText.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo enviar la respuesta.' });
        return;
      }
      setReplyText('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Respuesta enviada al ticket de soporte.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(ticketId: string, status: AdminSupportTicket['status']) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/support', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo actualizar estado.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: `Ticket actualizado a "${status}".` });
    } finally {
      setBusy(false);
    }
  }

  if (tickets.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
        <Inbox className="mx-auto h-8 w-8 text-zinc-400" />
        <p className="mt-2 text-sm font-medium text-zinc-600">
          No hay tickets de soporte registrados todavía (0).
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <div className="space-y-2.5 lg:col-span-5">
        {tickets.map((t) => {
          const active = selected?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full rounded-xl border p-4 text-left transition-all ${
                active
                  ? 'border-orange-500 bg-orange-50/50 shadow-sm'
                  : 'border-zinc-200 bg-white hover:border-zinc-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold text-zinc-900">{t.subject}</p>
                <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700">
                  {t.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-600">
                {t.tenant_name} · <span className="font-mono">{t.route_path}</span>
              </p>
              {t.error_summary ? (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{t.error_summary}</span>
                </p>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="lg:col-span-7">
        {selected ? (
          <div className="flex flex-col rounded-xl border border-zinc-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 p-4">
              <div>
                <h3 className="font-bold text-zinc-900">{selected.subject}</h3>
                <p className="text-xs text-zinc-500">
                  {selected.tenant_name} · Ruta: {selected.route_path}
                </p>
              </div>
              <select
                aria-label="Cambiar estado del ticket"
                value={selected.status}
                disabled={busy}
                onChange={(e) =>
                  handleStatus(selected.id, e.target.value as AdminSupportTicket['status'])
                }
                className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900"
              >
                <option value="open">open</option>
                <option value="waiting_support">waiting_support</option>
                <option value="resolved">resolved</option>
                <option value="closed">closed</option>
              </select>
            </div>

            <div className="max-h-[380px] space-y-3 overflow-y-auto bg-zinc-50 p-4">
              {selected.messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] rounded-xl p-3 text-sm ${
                    m.sender_type === 'support'
                      ? 'ml-auto bg-zinc-900 text-white'
                      : 'border border-zinc-200 bg-white text-zinc-800'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.body}</p>
                  <p
                    className={`mt-1 text-[10px] ${
                      m.sender_type === 'support' ? 'text-zinc-400' : 'text-zinc-400'
                    }`}
                  >
                    {m.sender_type} · {new Date(m.created_at).toLocaleString('es-MX')}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleSendReply}
              className="flex gap-2 border-t border-zinc-200 p-4"
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Escribe una respuesta oficial de soporte DDC..."
                className="min-h-[44px] flex-1 rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
              <button
                type="submit"
                disabled={busy || !replyText.trim()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>Enviar</span>
              </button>
            </form>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. LEADS SECTION
 * ========================================================================== */
interface LeadsSectionProps {
  leads: AdminLead[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function LeadsSection({
  leads,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: LeadsSectionProps) {
  async function handleStatus(lead: AdminLead, status: 'nuevo' | 'contactado' | 'cerrado') {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: lead.source, id: lead.id, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo actualizar el estado del prospecto.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: `Prospecto ${lead.reference} marcado como ${status}.` });
    } finally {
      setBusy(false);
    }
  }

  async function handleConvertToDeal(lead: AdminLead) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/crm/deals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Oportunidad ${lead.organization || lead.full_name}`,
          companyName: lead.organization || lead.full_name,
          contactName: lead.full_name,
          contactEmail: lead.email,
          contactPhone: lead.phone || '',
          stage: 'qualified',
          planSlug: lead.category === 'laboratory' ? 'laboratorio-corporativo' : 'supervision-pro',
          billingCycle: 'monthly',
          source: lead.source === 'contact' ? 'contacto' : 'public_chat',
          sourceLeadId: lead.id,
          notes: lead.message,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo convertir a oportunidad CRM.' });
        return;
      }
      await fetch('/api/admin/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: lead.source, id: lead.id, status: 'contactado' }),
      });
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Prospecto ${lead.reference} convertido a Oportunidad en el Pipeline CRM.`,
      });
    } finally {
      setBusy(false);
    }
  }

  if (leads.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
        <UserPlus className="mx-auto h-8 w-8 text-zinc-400" />
        <p className="mt-2 text-sm text-zinc-500">
          No hay prospectos captados desde /contacto ni Chat Público todavía (0).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {leads.map((lead) => (
        <article
          key={`${lead.source}-${lead.id}`}
          className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-orange-700">{lead.reference}</span>
              <span className="font-bold text-zinc-900">{lead.full_name}</span>
              <span className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                {lead.organization}
              </span>
              <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                {lead.source === 'contact' ? '/contacto' : 'Chat Público'}
              </span>
            </div>
            <p className="text-xs text-zinc-600">
              {lead.email} {lead.phone ? `· ${lead.phone}` : ''}
            </p>
            <p className="text-sm text-zinc-800">{lead.message}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleConvertToDeal(lead)}
              className="min-h-[42px] rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              Pasar a Pipeline CRM →
            </button>
            <select
              aria-label={`Estado prospecto ${lead.reference}`}
              value={lead.status}
              disabled={busy}
              onChange={(e) =>
                handleStatus(lead, e.target.value as 'nuevo' | 'contactado' | 'cerrado')
              }
              className="min-h-[42px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900"
            >
              <option value="nuevo">Nuevo</option>
              <option value="contactado">Contactado</option>
              <option value="cerrado">Cerrado</option>
            </select>
          </div>
        </article>
      ))}
    </div>
  );
}

/* ============================================================================
 * 3. EMAILS CONSOLE SECTION
 * ========================================================================== */
interface EmailsSectionProps {
  logs: AdminEmailLog[];
  providerStatus: AdminEmailProviderStatus;
  users: AdminUserRecord[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

const EMAIL_TEMPLATES = [
  {
    label: 'Bienvenida Fundador',
    category: 'founder' as const,
    subject: '¡Bienvenido como Miembro Fundador de DDC!',
    message:
      'Hemos activado tu acceso como Miembro Fundador en DDC — Delegación de la Construcción.\n\nA partir de ahora puedes utilizar todos los módulos y emitir Certificados SHA-256 con QR sin restricciones de suscripción.\n\nGracias por construir con nosotros.',
  },
  {
    label: 'Entrega de Cupón',
    category: 'coupon' as const,
    subject: 'Tienes un cupón exclusivo de descuento en DDC',
    message:
      'Queremos agradecer tu confianza en DDC otorgándote un cupón preferencial para tu suscripción.\n\nResponde a este correo o escríbenos en el chat de soporte dentro de tu cuenta para aplicarlo de inmediato.',
  },
  {
    label: 'Seguimiento de Soporte',
    category: 'support' as const,
    subject: 'Actualización de tu solicitud de soporte DDC',
    message:
      'Nuestro equipo técnico revisó tu caso y queremos confirmar que ya está atendido.\n\nSi necesitas asistencia adicional en tu obra o laboratorio, estamos disponibles en horario de soporte.',
  },
  {
    label: 'Aviso de Facturación',
    category: 'billing' as const,
    subject: 'Información de facturación y suscripción DDC',
    message:
      'Te compartimos el resumen actualizado de tu facturación en DDC.\n\nSi requieres factura CFDI o actualización de datos fiscales, compártenos tu Constancia de Situación Fiscal respondiendo a este correo.',
  },
];

export function EmailsSection({
  logs,
  providerStatus,
  users,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: EmailsSectionProps) {
  const [to, setTo] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [category, setCategory] = useState<'general' | 'support' | 'billing' | 'founder' | 'coupon' | 'legal'>('support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaUrl, setCtaUrl] = useState('');

  async function handleSendEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!to.trim() || !subject.trim() || !message.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: to.trim(),
          recipientName: recipientName.trim(),
          category,
          subject: subject.trim(),
          message: message.trim(),
          ctaLabel: ctaLabel.trim(),
          ctaUrl: ctaUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al enviar correo.' });
        return;
      }
      setSubject('');
      setMessage('');
      await onRefresh();
      setFeedback({
        type: data.sent ? 'ok' : 'error',
        text: data.detail || 'Correo procesado.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Provider status */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm text-xs">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-orange-600" />
          <span className="font-semibold text-zinc-800">Remitente activo:</span>
          <code className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-zinc-700">
            {providerStatus.fromEmail}
          </code>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 font-semibold ${
              providerStatus.resendConfigured
                ? 'bg-emerald-100 text-emerald-800'
                : providerStatus.webhookConfigured
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-amber-100 text-amber-800'
            }`}
          >
            {providerStatus.resendConfigured
              ? 'Resend Conectado'
              : providerStatus.webhookConfigured
                ? 'Webhook Conectado'
                : 'Sin RESEND_API_KEY (solo registro en bitácora)'}
          </span>
        </div>
      </div>

      {/* Compose Form */}
      <form
        onSubmit={handleSendEmail}
        className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-zinc-900">Enviar Correo Oficial DDC</h2>
          <div className="flex flex-wrap gap-1.5">
            {EMAIL_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setCategory(tpl.category);
                  setSubject(tpl.subject);
                  setMessage(tpl.message);
                }}
                className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
              >
                Plantilla: {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="em-pick" className="block text-xs font-semibold text-zinc-700">
              Seleccionar usuario existente (opcional)
            </label>
            <select
              id="em-pick"
              value=""
              onChange={(e) => {
                const u = users.find((x) => x.id === e.target.value);
                if (u) {
                  setTo(u.email);
                  setRecipientName(u.full_name);
                }
              }}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="">Elegir de directorio...</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.full_name} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="em-to" className="block text-xs font-semibold text-zinc-700">
              Correo destinatario
            </label>
            <input
              id="em-to"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="cliente@empresa.com"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="em-name" className="block text-xs font-semibold text-zinc-700">
              Nombre destinatario
            </label>
            <input
              id="em-name"
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Ing. Nombre Apellido"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="em-subj" className="block text-xs font-semibold text-zinc-700">
              Asunto
            </label>
            <input
              id="em-subj"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Asunto del correo"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="em-cat" className="block text-xs font-semibold text-zinc-700">
              Categoría
            </label>
            <select
              id="em-cat"
              value={category}
              onChange={(e) =>
                setCategory(
                  e.target.value as 'general' | 'support' | 'billing' | 'founder' | 'coupon' | 'legal'
                )
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="support">Soporte</option>
              <option value="billing">Facturación</option>
              <option value="founder">Fundadores</option>
              <option value="coupon">Cupones</option>
              <option value="legal">Legal / Políticas</option>
              <option value="general">General</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="em-msg" className="block text-xs font-semibold text-zinc-700">
            Mensaje
          </label>
          <textarea
            id="em-msg"
            rows={5}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Redacta el correo con plantilla corporativa DDC..."
            className="mt-1 w-full rounded-lg border border-zinc-300 p-3 text-sm text-zinc-900"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="em-cta-label" className="block text-xs font-semibold text-zinc-700">
              Texto de botón CTA (opcional)
            </label>
            <input
              id="em-cta-label"
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="Ej. Ir a mi Dashboard"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="em-cta-url" className="block text-xs font-semibold text-zinc-700">
              URL del botón CTA (opcional)
            </label>
            <input
              id="em-cta-url"
              type="url"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="https://tu-dominio.com/dashboard"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          <span>Enviar correo</span>
        </button>
      </form>

      {/* Email Logs */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 text-xs font-bold uppercase text-zinc-500">
          Bitácora de Correos Enviados ({logs.length})
        </div>
        {logs.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">
            No se han enviado correos desde la consola todavía (0).
          </p>
        ) : (
          <div className="divide-y divide-zinc-200">
            {logs.map((log) => (
              <div key={log.id} className="flex flex-col gap-1 px-5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-zinc-900">
                    {log.subject}{' '}
                    <span className="font-normal text-zinc-500">→ {log.recipient_email}</span>
                  </p>
                  <p className="text-zinc-500">
                    {log.category} · {log.provider} · {log.provider_detail || ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      log.status === 'sent'
                        ? 'bg-emerald-100 text-emerald-800'
                        : log.status === 'failed'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {log.status}
                  </span>
                  <span className="text-zinc-400">
                    {new Date(log.created_at).toLocaleString('es-MX')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. SUPPORT SCHEDULE SECTION (Days & Hours Mon-Sun + SLA texts)
 * ========================================================================== */
interface ScheduleSectionProps {
  windows: AdminScheduleWindow[];
  onlineSlaText: string;
  offlineSlaText: string;
  scheduleSummary: string;
  scheduleIsOpen: boolean;
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0];

export function ScheduleSection({
  windows,
  onlineSlaText,
  offlineSlaText,
  scheduleSummary,
  scheduleIsOpen,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: ScheduleSectionProps) {
  const [draftWindows, setDraftWindows] = useState<AdminScheduleWindow[]>(windows);
  const [onlineSla, setOnlineSla] = useState(onlineSlaText);
  const [offlineSla, setOfflineSla] = useState(offlineSlaText);

  React.useEffect(() => {
    setDraftWindows(windows);
  }, [windows]);

  React.useEffect(() => {
    setOnlineSla(onlineSlaText);
    setOfflineSla(offlineSlaText);
  }, [onlineSlaText, offlineSlaText]);

  function updateDay(
    dayOfWeek: number,
    patch: Partial<AdminScheduleWindow>
  ) {
    setDraftWindows((prev) =>
      prev.map((w) =>
        w.dayOfWeek === dayOfWeek
          ? {
              ...w,
              ...patch,
              openTime:
                patch.isOpen === true && !w.openTime
                  ? '09:00'
                  : patch.openTime !== undefined
                    ? patch.openTime
                    : w.openTime,
              closeTime:
                patch.isOpen === true && !w.closeTime
                  ? '18:00'
                  : patch.closeTime !== undefined
                    ? patch.closeTime
                    : w.closeTime,
            }
          : w
      )
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          windows: draftWindows.map((w) => ({
            dayOfWeek: w.dayOfWeek,
            isOpen: w.isOpen,
            openTime: w.isOpen ? w.openTime || '09:00' : null,
            closeTime: w.isOpen ? w.closeTime || '18:00' : null,
          })),
          onlineSlaText: onlineSla.trim(),
          offlineSlaText: offlineSla.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo guardar el horario.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: 'Horarios y días de soporte actualizados en tiempo real para todo el sistema.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-orange-600" />
          <div>
            <p className="text-sm font-bold text-zinc-900">
              Estado actual: {scheduleIsOpen ? 'En línea (Abierto)' : 'Fuera de horario'}
            </p>
            <p className="text-xs text-zinc-600">{scheduleSummary}</p>
          </div>
        </div>
        <span className="rounded-full bg-zinc-100 px-3 py-1 font-mono text-xs font-semibold text-zinc-700">
          America/Mexico_City
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 text-xs font-bold uppercase text-zinc-500">
          Días y Horarios de Atención (Lunes a Domingo)
        </div>
        <div className="divide-y divide-zinc-200">
          {ORDERED_DAYS.map((dayIdx) => {
            const w = draftWindows.find((x) => x.dayOfWeek === dayIdx);
            if (!w) return null;
            return (
              <div
                key={w.dayOfWeek}
                className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3 sm:w-44">
                  <input
                    id={`day-open-${w.dayOfWeek}`}
                    type="checkbox"
                    checked={w.isOpen}
                    onChange={(e) => updateDay(w.dayOfWeek, { isOpen: e.target.checked })}
                    className="h-5 w-5 rounded border-zinc-300 text-orange-600 focus:ring-orange-500"
                  />
                  <label
                    htmlFor={`day-open-${w.dayOfWeek}`}
                    className="text-sm font-semibold text-zinc-900"
                  >
                    {w.dayName}
                  </label>
                </div>

                {w.isOpen ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs text-zinc-500" htmlFor={`open-${w.dayOfWeek}`}>
                      Apertura
                    </label>
                    <input
                      id={`open-${w.dayOfWeek}`}
                      type="time"
                      value={w.openTime ?? '09:00'}
                      onChange={(e) => updateDay(w.dayOfWeek, { openTime: e.target.value })}
                      className="min-h-[40px] rounded-lg border border-zinc-300 px-2.5 font-mono text-sm text-zinc-900"
                    />
                    <span className="text-zinc-400">a</span>
                    <label className="text-xs text-zinc-500" htmlFor={`close-${w.dayOfWeek}`}>
                      Cierre
                    </label>
                    <input
                      id={`close-${w.dayOfWeek}`}
                      type="time"
                      value={w.closeTime ?? '18:00'}
                      onChange={(e) => updateDay(w.dayOfWeek, { closeTime: e.target.value })}
                      className="min-h-[40px] rounded-lg border border-zinc-300 px-2.5 font-mono text-sm text-zinc-900"
                    />
                  </div>
                ) : (
                  <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-500">
                    Cerrado (sin atención en vivo)
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm sm:grid-cols-2">
        <div>
          <label htmlFor="sla-online" className="block text-xs font-semibold text-zinc-700">
            Mensaje SLA cuando soporte está En Línea
          </label>
          <textarea
            id="sla-online"
            rows={3}
            value={onlineSla}
            onChange={(e) => setOnlineSla(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 p-3 text-sm text-zinc-900"
          />
        </div>
        <div>
          <label htmlFor="sla-offline" className="block text-xs font-semibold text-zinc-700">
            Mensaje SLA cuando soporte está Fuera de Horario
          </label>
          <textarea
            id="sla-offline"
            rows={3}
            value={offlineSla}
            onChange={(e) => setOfflineSla(e.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 p-3 text-sm text-zinc-900"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
      >
        <Save className="h-4 w-4" />
        <span>Guardar horarios y mensajes de soporte</span>
      </button>
    </form>
  );
}
