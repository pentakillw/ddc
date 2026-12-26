'use client';

import React, { useState } from 'react';
import {
  FileText,
  Megaphone,
  Plus,
  Save,
  Scale,
  Settings,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type {
  AdminAuditLog,
  AdminBanner,
  AdminLegalDoc,
  AdminPlatformSettings,
  FeedbackSetter,
  ReportedErrorTicket,
} from '../admin-types';

/* ============================================================================
 * 1. TOP ANNOUNCEMENT BANNERS SECTION
 * ========================================================================== */
interface BannersSectionProps {
  banners: AdminBanner[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function BannersSection({
  banners,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: BannersSectionProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [variant, setVariant] = useState<AdminBanner['variant']>('info');
  const [placement, setPlacement] = useState<AdminBanner['placement']>('all');
  const [ctaLabel, setCtaLabel] = useState('');
  const [ctaHref, setCtaHref] = useState('');
  const [dismissible, setDismissible] = useState(true);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          variant,
          placement,
          ctaLabel: ctaLabel.trim(),
          ctaHref: ctaHref.trim(),
          isActive: true,
          dismissible,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al crear banner.' });
        return;
      }
      setTitle('');
      setMessage('');
      setCtaLabel('');
      setCtaHref('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Banner de aviso publicado en la parte superior del sitio.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(b: AdminBanner) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/banners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bannerId: b.id, isActive: !b.is_active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo cambiar el estado del banner.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Banner "${b.title}" ${!b.is_active ? 'activado' : 'pausado'}.`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(bannerId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/banners?id=${encodeURIComponent(bannerId)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo eliminar el banner.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Banner eliminado.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-orange-600" />
          <h2 className="text-base font-bold text-zinc-900">
            Nuevo Aviso en el Banner Superior
          </h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="bn-title" className="block text-xs font-semibold text-zinc-700">
              Título corto
            </label>
            <input
              id="bn-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Mantenimiento programado"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="bn-var" className="block text-xs font-semibold text-zinc-700">
              Estilo / Severidad
            </label>
            <select
              id="bn-var"
              value={variant}
              onChange={(e) => setVariant(e.target.value as AdminBanner['variant'])}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="info">Informativo (Azul)</option>
              <option value="promo">Promoción / Novedad (Naranja)</option>
              <option value="success">Éxito / Operativo (Verde)</option>
              <option value="warning">Advertencia (Ámbar)</option>
              <option value="critical">Crítico / Urgente (Rojo)</option>
            </select>
          </div>
          <div>
            <label htmlFor="bn-place" className="block text-xs font-semibold text-zinc-700">
              Dónde mostrarlo
            </label>
            <select
              id="bn-place"
              value={placement}
              onChange={(e) => setPlacement(e.target.value as AdminBanner['placement'])}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="all">Todo el sistema (Público + Workspace)</option>
              <option value="public">Solo sitio público</option>
              <option value="workspace">Solo dentro del sistema (Usuarios)</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="bn-msg" className="block text-xs font-semibold text-zinc-700">
            Mensaje del banner
          </label>
          <input
            id="bn-msg"
            type="text"
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe el aviso que aparecerá en la franja superior..."
            className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
          <div>
            <label htmlFor="bn-cta" className="block text-xs font-semibold text-zinc-700">
              Texto de enlace CTA (opcional)
            </label>
            <input
              id="bn-cta"
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="Ver planes"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="bn-href" className="block text-xs font-semibold text-zinc-700">
              Ruta o URL del CTA (opcional)
            </label>
            <input
              id="bn-href"
              type="text"
              value={ctaHref}
              onChange={(e) => setCtaHref(e.target.value)}
              placeholder="/precios"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <label className="flex min-h-[44px] items-center gap-2 text-xs font-semibold text-zinc-700">
            <input
              type="checkbox"
              checked={dismissible}
              onChange={(e) => setDismissible(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 text-orange-600"
            />
            Permitir que el usuario cierre el aviso
          </label>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          <span>Publicar banner</span>
        </button>
      </form>

      <div className="space-y-3">
        {banners.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
            No hay banners configurados actualmente (0).
          </div>
        ) : (
          banners.map((b) => (
            <article
              key={b.id}
              className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-zinc-900">{b.title}</span>
                  <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                    {b.variant}
                  </span>
                  <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                    {b.placement}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      b.is_active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-zinc-200 text-zinc-600'
                    }`}
                  >
                    {b.is_active ? 'Visible' : 'Pausado'}
                  </span>
                </div>
                <p className="text-sm text-zinc-700">{b.message}</p>
                {b.cta_label ? (
                  <p className="text-xs text-orange-700">
                    CTA: {b.cta_label} → {b.cta_href}
                  </p>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggle(b)}
                  className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  {b.is_active ? 'Pausar' : 'Activar'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDelete(b.id)}
                  aria-label={`Eliminar banner ${b.title}`}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. LEGAL DOCUMENTS (POLICIES & PRIVACY NOTICE) SECTION
 * ========================================================================== */
interface LegalSectionProps {
  terms: AdminLegalDoc | null;
  privacy: AdminLegalDoc | null;
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function LegalSection({
  terms,
  privacy,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: LegalSectionProps) {
  const [selectedDoc, setSelectedDoc] = useState<'terms' | 'privacy'>('privacy');
  const current = selectedDoc === 'terms' ? terms : privacy;

  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [effectiveDate, setEffectiveDate] = useState('2026-12-25');
  const [controllerName, setControllerName] = useState('');
  const [controllerAddress, setControllerAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [privacyEmail, setPrivacyEmail] = useState('');
  const [summary, setSummary] = useState('');
  const [bodyMarkdown, setBodyMarkdown] = useState('');

  React.useEffect(() => {
    if (!current) return;
    setTitle(current.title);
    setVersion(current.version);
    setEffectiveDate(current.effectiveDate);
    setControllerName(current.controllerName);
    setControllerAddress(current.controllerAddress);
    setContactEmail(current.contactEmail);
    setPrivacyEmail(current.privacyEmail);
    setSummary(current.summary ?? '');
    setBodyMarkdown(current.bodyMarkdown ?? '');
  }, [current, selectedDoc]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/legal', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docType: selectedDoc,
          title: title.trim(),
          version: version.trim(),
          effectiveDate,
          controllerName: controllerName.trim(),
          controllerAddress: controllerAddress.trim(),
          contactEmail: contactEmail.trim(),
          privacyEmail: privacyEmail.trim(),
          summary: summary.trim(),
          bodyMarkdown,
          isPublished: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al guardar documento legal.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `${selectedDoc === 'privacy' ? 'Aviso de Privacidad' : 'Políticas de Uso'} v${version} guardado y publicado en vivo.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedDoc('privacy')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold ${
            selectedDoc === 'privacy'
              ? 'bg-zinc-900 text-white'
              : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <Scale className="h-4 w-4 text-amber-400" />
          <span>Aviso de Privacidad (/privacidad)</span>
        </button>
        <button
          type="button"
          onClick={() => setSelectedDoc('terms')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold ${
            selectedDoc === 'terms'
              ? 'bg-zinc-900 text-white'
              : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
          }`}
        >
          <FileText className="h-4 w-4 text-orange-400" />
          <span>Políticas de Uso y Términos (/terminos)</span>
        </button>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="lg-title" className="block text-xs font-semibold text-zinc-700">
              Título público del documento
            </label>
            <input
              id="lg-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="lg-ver" className="block text-xs font-semibold text-zinc-700">
                Versión
              </label>
              <input
                id="lg-ver"
                type="text"
                required
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 font-mono text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="lg-date" className="block text-xs font-semibold text-zinc-700">
                Vigencia
              </label>
              <input
                id="lg-date"
                type="date"
                required
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-2 text-xs text-zinc-900"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="lg-ctrl" className="block text-xs font-semibold text-zinc-700">
              Responsable / Razón Social
            </label>
            <input
              id="lg-ctrl"
              type="text"
              value={controllerName}
              onChange={(e) => setControllerName(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="lg-addr" className="block text-xs font-semibold text-zinc-700">
              Domicilio legal
            </label>
            <input
              id="lg-addr"
              type="text"
              value={controllerAddress}
              onChange={(e) => setControllerAddress(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="lg-cmail" className="block text-xs font-semibold text-zinc-700">
              Correo de contacto oficial
            </label>
            <input
              id="lg-cmail"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="lg-pmail" className="block text-xs font-semibold text-zinc-700">
              Correo de privacidad / derechos ARCO
            </label>
            <input
              id="lg-pmail"
              type="email"
              value={privacyEmail}
              onChange={(e) => setPrivacyEmail(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
        </div>

        <div>
          <label htmlFor="lg-summary" className="block text-xs font-semibold text-zinc-700">
            Resumen introductorio (opcional)
          </label>
          <input
            id="lg-summary"
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Breve resumen visible en la cabecera del documento..."
            className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
          />
        </div>

        <div>
          <label htmlFor="lg-body" className="block text-xs font-semibold text-zinc-700">
            Contenido personalizado (deja vacío para usar la redacción legal base de DDC, o redacta con encabezados ## Sección)
          </label>
          <textarea
            id="lg-body"
            rows={10}
            value={bodyMarkdown}
            onChange={(e) => setBodyMarkdown(e.target.value)}
            placeholder="## 1. Identidad del Responsable&#10;Escribe aquí el texto oficial que reemplazará el cuerpo base en la página pública..."
            className="mt-1 w-full rounded-lg border border-zinc-300 p-3 font-mono text-xs leading-relaxed text-zinc-900"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>Publicar cambios legales</span>
        </button>
      </form>
    </div>
  );
}

/* ============================================================================
 * 3. SYSTEM SETTINGS & AUDIT LOGS SECTION
 * ========================================================================== */
interface SystemAuditSectionProps {
  settings: AdminPlatformSettings;
  auditLogs: AdminAuditLog[];
  reportedErrors: ReportedErrorTicket[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function SystemAuditSection({
  settings,
  auditLogs,
  reportedErrors,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: SystemAuditSectionProps) {
  const [draft, setDraft] = useState<AdminPlatformSettings>(settings);

  React.useEffect(() => {
    setDraft(settings);
  }, [settings]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al guardar configuración.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Configuración general del sistema guardada y auditada.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <Settings className="h-5 w-5 text-orange-600" />
          <h2 className="text-base font-bold text-zinc-900">Configuración Global de Plataforma</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3.5">
            <input
              type="checkbox"
              checked={draft.maintenanceEnabled}
              onChange={(e) =>
                setDraft((p) => ({ ...p, maintenanceEnabled: e.target.checked }))
              }
              className="mt-0.5 h-5 w-5 rounded border-zinc-300 text-orange-600"
            />
            <div>
              <p className="text-sm font-semibold text-zinc-900">Modo Mantenimiento</p>
              <p className="text-xs text-zinc-500">
                Activa el aviso global de mantenimiento programado.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-lg border border-zinc-200 p-3.5">
            <input
              type="checkbox"
              checked={draft.allowPublicSignup}
              onChange={(e) =>
                setDraft((p) => ({ ...p, allowPublicSignup: e.target.checked }))
              }
              className="mt-0.5 h-5 w-5 rounded border-zinc-300 text-orange-600"
            />
            <div>
              <p className="text-sm font-semibold text-zinc-900">Permitir Registro Público</p>
              <p className="text-xs text-zinc-500">
                Controla si nuevas organizaciones pueden crear cuenta en /register.
              </p>
            </div>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="sys-trial" className="block text-xs font-semibold text-zinc-700">
              Días de prueba gratuita
            </label>
            <input
              id="sys-trial"
              type="number"
              min="0"
              max="90"
              value={draft.trialDays}
              onChange={(e) =>
                setDraft((p) => ({ ...p, trialDays: Number(e.target.value) }))
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="sys-from" className="block text-xs font-semibold text-zinc-700">
              Nombre remitente de correos
            </label>
            <input
              id="sys-from"
              type="text"
              value={draft.emailFromName}
              onChange={(e) => setDraft((p) => ({ ...p, emailFromName: e.target.value }))}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="sys-reply" className="block text-xs font-semibold text-zinc-700">
              Correo de respuesta (Reply-To)
            </label>
            <input
              id="sys-reply"
              type="email"
              value={draft.emailReplyTo}
              onChange={(e) => setDraft((p) => ({ ...p, emailReplyTo: e.target.value }))}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
        </div>

        <div>
          <label htmlFor="sys-maint-msg" className="block text-xs font-semibold text-zinc-700">
            Mensaje de mantenimiento
          </label>
          <input
            id="sys-maint-msg"
            type="text"
            value={draft.maintenanceMessage}
            onChange={(e) =>
              setDraft((p) => ({ ...p, maintenanceMessage: e.target.value }))
            }
            className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>Guardar configuración general</span>
        </button>
      </form>

      {/* Reported Errors */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-zinc-200 bg-zinc-50 px-5 py-3 text-xs font-bold uppercase text-zinc-600">
          <ShieldAlert className="h-4 w-4 text-red-600" />
          <span>Errores Reportados por Usuarios ({reportedErrors.length})</span>
        </div>
        {reportedErrors.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">Sin errores reportados (0).</p>
        ) : (
          <div className="divide-y divide-zinc-200">
            {reportedErrors.map((err) => (
              <div key={err.id} className="px-5 py-3 text-xs">
                <p className="font-semibold text-zinc-900">
                  {err.subject} · <span className="font-mono text-zinc-500">{err.route_path}</span>
                </p>
                <p className="mt-0.5 text-red-700">{err.error_summary}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Audit Trail */}
      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 text-xs font-bold uppercase text-zinc-600">
          Bitácora Inmutable de Auditoría /admin ({auditLogs.length})
        </div>
        {auditLogs.length === 0 ? (
          <p className="p-6 text-center text-sm text-zinc-500">
            No hay eventos de auditoría todavía (0).
          </p>
        ) : (
          <div className="divide-y divide-zinc-200">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col gap-1 px-5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <span className="rounded bg-zinc-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-400">
                    {log.action}
                  </span>{' '}
                  <span className="font-semibold text-zinc-900">{log.actor_email}</span>{' '}
                  <span className="text-zinc-500">
                    ({log.target_type}: {log.target_id.slice(0, 12)})
                  </span>
                  {log.reason ? <p className="mt-1 text-zinc-600">Motivo: {log.reason}</p> : null}
                </div>
                <span className="text-zinc-400">
                  {new Date(log.created_at).toLocaleString('es-MX')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
