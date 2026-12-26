'use client';

import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Kanban,
  List,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  Trophy,
  Video,
} from 'lucide-react';
import type {
  AdminTenant,
  CrmActivity,
  CrmDeal,
  CrmDealStage,
  CrmPipelineSummary,
  FeedbackSetter,
} from '../admin-types';

const DEAL_STAGES: Array<{ key: CrmDealStage; label: string; color: string }> = [
  { key: 'lead', label: 'Nuevo Prospecto', color: 'border-zinc-300 bg-zinc-50' },
  { key: 'qualified', label: 'Calificado', color: 'border-sky-300 bg-sky-50/70' },
  { key: 'demo_scheduled', label: 'Demo Agendada', color: 'border-indigo-300 bg-indigo-50/70' },
  { key: 'proposal_sent', label: 'Propuesta Enviada', color: 'border-amber-300 bg-amber-50/70' },
  { key: 'negotiation', label: 'Negociación', color: 'border-orange-300 bg-orange-50/70' },
  { key: 'won', label: 'Cerrado Ganado', color: 'border-emerald-300 bg-emerald-50/70' },
  { key: 'lost', label: 'Perdido', color: 'border-red-300 bg-red-50/60' },
];

function formatMxn(v: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(Number(v || 0));
}

/* ============================================================================
 * 1. CRM PIPELINE SECTION (Kanban + List + 1-Click Win & Create Tenant)
 * ========================================================================== */
interface CrmPipelineSectionProps {
  deals: CrmDeal[];
  summary: CrmPipelineSummary;
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function CrmPipelineSection({
  deals,
  summary,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: CrmPipelineSectionProps) {
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [showNew, setShowNew] = useState(false);

  // New deal form
  const [title, setTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [planSlug, setPlanSlug] = useState<'obra-esencial' | 'supervision-pro' | 'laboratorio-corporativo'>('supervision-pro');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [estimatedValue, setEstimatedValue] = useState('6900');
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [notes, setNotes] = useState('');

  async function handleCreateDeal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/crm/deals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          planSlug,
          billingCycle,
          estimatedValueMxn: Number(estimatedValue || 0),
          expectedCloseDate: expectedCloseDate || null,
          source: 'manual',
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo crear la oportunidad.' });
        return;
      }
      setTitle('');
      setCompanyName('');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setNotes('');
      setShowNew(false);
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Oportunidad creada en el Pipeline CRM.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleStageChange(dealId: string, stage: CrmDealStage) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/crm/deals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dealId, stage }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al mover etapa.' });
        return;
      }
      await onRefresh();
      const stageLabel = DEAL_STAGES.find((s) => s.key === stage)?.label ?? stage;
      setFeedback({ type: 'ok', text: `Oportunidad movida a "${stageLabel}".` });
    } finally {
      setBusy(false);
    }
  }

  async function handleWinAndConvert(deal: CrmDeal) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/crm/deals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dealId: deal.id, action: 'win_and_create_tenant' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo convertir a cliente.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `¡Oportunidad ganada! Se creó la organización "${deal.company_name}", su suscripción y su expediente CSM de onboarding.`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(dealId: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/crm/deals?id=${encodeURIComponent(dealId)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo eliminar la oportunidad.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Oportunidad eliminada.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Pipeline KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-zinc-500">Pipeline Abierto</p>
          <p className="mt-1 font-display text-2xl font-bold text-zinc-900">
            {formatMxn(summary.totalOpenMxn)}
          </p>
          <p className="text-xs text-zinc-500">{summary.openCount} oportunidades activas</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-zinc-500">Pronóstico Ponderado</p>
          <p className="mt-1 font-display text-2xl font-bold text-orange-600">
            {formatMxn(summary.weightedMxn)}
          </p>
          <p className="text-xs text-zinc-500">ajustado por probabilidad %</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-zinc-500">Ventas Ganadas</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
            {formatMxn(summary.wonMxn)}
          </p>
          <p className="text-xs text-zinc-500">{summary.wonCount} clientes cerrados</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase text-zinc-500">Tasa de Cierre</p>
          <p className="mt-1 font-display text-2xl font-bold text-zinc-900">
            {summary.winRatePct}%
          </p>
          <p className="text-xs text-zinc-500">{summary.lostCount} perdidas</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-zinc-300 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('kanban')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
              viewMode === 'kanban' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <Kanban className="h-4 w-4" />
            <span>Embudo Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold ${
              viewMode === 'list' ? 'bg-zinc-900 text-white' : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <List className="h-4 w-4" />
            <span>Lista</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva oportunidad</span>
        </button>
      </div>

      {/* Create Deal Form */}
      {showNew && (
        <form
          onSubmit={handleCreateDeal}
          className="space-y-3 rounded-xl border border-orange-200 bg-white p-5 shadow-sm"
        >
          <h3 className="text-sm font-bold text-zinc-900">Registrar Oportunidad Comercial</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="dl-title" className="block text-xs font-semibold text-zinc-700">
                Nombre de oportunidad
              </label>
              <input
                id="dl-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Implementación Supervisión Carretera Norte"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-comp" className="block text-xs font-semibold text-zinc-700">
                Constructora / Laboratorio
              </label>
              <input
                id="dl-comp"
                type="text"
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Constructora Ejemplo S.A. de C.V."
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-contact" className="block text-xs font-semibold text-zinc-700">
                Contacto clave
              </label>
              <input
                id="dl-contact"
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Ing. Nombre Apellido"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-email" className="block text-xs font-semibold text-zinc-700">
                Correo
              </label>
              <input
                id="dl-email"
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-phone" className="block text-xs font-semibold text-zinc-700">
                Teléfono / WhatsApp
              </label>
              <input
                id="dl-phone"
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-plan" className="block text-xs font-semibold text-zinc-700">
                Plan objetivo y ciclo
              </label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <select
                  id="dl-plan"
                  value={planSlug}
                  onChange={(e) => {
                    const slug = e.target.value as
                      | 'obra-esencial'
                      | 'supervision-pro'
                      | 'laboratorio-corporativo';
                    setPlanSlug(slug);
                    const base =
                      slug === 'obra-esencial'
                        ? 2900
                        : slug === 'supervision-pro'
                          ? 6900
                          : 14900;
                    setEstimatedValue(String(billingCycle === 'annual' ? base * 10 : base));
                  }}
                  className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
                >
                  <option value="obra-esencial">Obra Esencial</option>
                  <option value="supervision-pro">Supervisión Pro</option>
                  <option value="laboratorio-corporativo">Lab & Corp</option>
                </select>
                <select
                  aria-label="Ciclo"
                  value={billingCycle}
                  onChange={(e) => {
                    const nextCycle = e.target.value as 'monthly' | 'annual';
                    setBillingCycle(nextCycle);
                    const base =
                      planSlug === 'obra-esencial'
                        ? 2900
                        : planSlug === 'supervision-pro'
                          ? 6900
                          : 14900;
                    setEstimatedValue(String(nextCycle === 'annual' ? base * 10 : base));
                  }}
                  className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-2 text-xs text-zinc-900"
                >
                  <option value="monthly">Mensual</option>
                  <option value="annual">Anual</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="dl-val" className="block text-xs font-semibold text-zinc-700">
                Valor estimado (MXN)
              </label>
              <input
                id="dl-val"
                type="number"
                min="0"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-close" className="block text-xs font-semibold text-zinc-700">
                Cierre estimado
              </label>
              <input
                id="dl-close"
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
            <div>
              <label htmlFor="dl-notes" className="block text-xs font-semibold text-zinc-700">
                Notas iniciales
              </label>
              <input
                id="dl-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Número de obras, laboratorios, urgencia..."
                className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              Guardar oportunidad
            </button>
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-4 text-sm font-semibold text-zinc-700"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Empty state */}
      {deals.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
          <Briefcase className="mx-auto h-8 w-8 text-zinc-400" />
          <p className="mt-2 text-sm font-medium text-zinc-600">
            Tu Pipeline CRM aún no tiene oportunidades (0).
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Crea una oportunidad manualmente o convierte un prospecto en 1 clic desde la sección &ldquo;Prospectos y Contacto&rdquo;.
          </p>
        </div>
      ) : viewMode === 'kanban' ? (
        /* Kanban View (stacks cleanly on mobile, horizontal columns on xl) */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {DEAL_STAGES.map((col) => {
            const stageDeals = deals.filter((d) => d.stage === col.key);
            const stageSum = stageDeals.reduce(
              (acc, d) => acc + Number(d.estimated_value_mxn ?? 0),
              0
            );
            return (
              <div
                key={col.key}
                className={`flex flex-col rounded-xl border p-3 ${col.color}`}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800">
                      {col.label}
                    </h3>
                    <p className="font-mono text-[11px] text-zinc-500">
                      {stageDeals.length} · {formatMxn(stageSum)}
                    </p>
                  </div>
                </div>
                <div className="space-y-2.5">
                  {stageDeals.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-zinc-300/80 py-6 text-center text-xs text-zinc-400">
                      Sin oportunidades
                    </p>
                  ) : (
                    stageDeals.map((deal) => (
                      <article
                        key={deal.id}
                        className="space-y-2 rounded-lg border border-zinc-200 bg-white p-3 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-zinc-900">
                              {deal.company_name}
                            </p>
                            <p className="truncate text-xs text-zinc-600">{deal.title}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete(deal.id)}
                            aria-label={`Eliminar ${deal.title}`}
                            className="text-zinc-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-bold text-orange-700">
                            {formatMxn(deal.estimated_value_mxn)}
                          </span>
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600">
                            {deal.probability_pct}% · {deal.plan_slug}
                          </span>
                        </div>

                        <p className="truncate text-[11px] text-zinc-500">
                          {deal.contact_name} · {deal.contact_email}
                        </p>

                        <select
                          aria-label={`Cambiar etapa de ${deal.company_name}`}
                          value={deal.stage}
                          disabled={busy}
                          onChange={(e) =>
                            handleStageChange(deal.id, e.target.value as CrmDealStage)
                          }
                          className="min-h-[38px] w-full rounded-md border border-zinc-300 bg-zinc-50 px-2 text-xs font-semibold text-zinc-800"
                        >
                          {DEAL_STAGES.map((st) => (
                            <option key={st.key} value={st.key}>
                              {st.label}
                            </option>
                          ))}
                        </select>

                        {deal.stage !== 'won' && !deal.tenant_id ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleWinAndConvert(deal)}
                            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Trophy className="h-3.5 w-3.5" />
                            <span>Ganar y Crear Tenant</span>
                          </button>
                        ) : deal.tenant_id ? (
                          <p className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <Sparkles className="h-3 w-3" /> Convertido a Cliente Activo
                          </p>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="divide-y divide-zinc-200">
            {deals.map((deal) => (
              <div
                key={deal.id}
                className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div>
                  <p className="font-bold text-zinc-900">
                    {deal.company_name} — <span className="font-normal">{deal.title}</span>
                  </p>
                  <p className="text-xs text-zinc-500">
                    {deal.contact_name} ({deal.contact_email}) · {deal.plan_slug} ({deal.billing_cycle}) ·{' '}
                    <strong className="text-orange-700">{formatMxn(deal.estimated_value_mxn)}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={deal.stage}
                    disabled={busy}
                    onChange={(e) =>
                      handleStageChange(deal.id, e.target.value as CrmDealStage)
                    }
                    className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900"
                  >
                    {DEAL_STAGES.map((st) => (
                      <option key={st.key} value={st.key}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                  {deal.stage !== 'won' && !deal.tenant_id ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleWinAndConvert(deal)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      <span>Ganar y Crear Tenant</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. CRM ACTIVITIES & TASKS SECTION (Follow-ups, Calls, Demos, Notes)
 * ========================================================================== */
interface CrmActivitiesSectionProps {
  activities: CrmActivity[];
  deals: CrmDeal[];
  tenants: AdminTenant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

const ACTIVITY_ICONS = {
  call: Phone,
  email: Mail,
  meeting: Video,
  whatsapp: MessageCircle,
  note: StickyNote,
  task: Calendar,
};

export function CrmActivitiesSection({
  activities,
  deals,
  tenants,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: CrmActivitiesSectionProps) {
  const [filter, setFilter] = useState<'pending' | 'completed' | 'all'>('pending');
  const [activityType, setActivityType] = useState<CrmActivity['activity_type']>('call');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<CrmActivity['priority']>('normal');
  const [dueAt, setDueAt] = useState('');
  const [dealId, setDealId] = useState('');
  const [tenantId, setTenantId] = useState('');

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (filter === 'all') return true;
      return a.status === filter;
    });
  }, [activities, filter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!subject.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/crm/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activityType,
          subject: subject.trim(),
          description: description.trim(),
          status: activityType === 'note' ? 'completed' : 'pending',
          priority,
          dueAt: dueAt || null,
          dealId: dealId || null,
          tenantId: tenantId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo crear actividad.' });
        return;
      }
      setSubject('');
      setDescription('');
      setDueAt('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Actividad / seguimiento registrado en el CRM.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(a: CrmActivity) {
    setBusy(true);
    setFeedback(null);
    const nextStatus = a.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await fetch('/api/admin/crm/activities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activityId: a.id, status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo actualizar la tarea.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text:
          nextStatus === 'completed'
            ? `Tarea "${a.subject}" marcada como completada.`
            : `Tarea "${a.subject}" reabierta.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Create Activity Form */}
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <h2 className="text-base font-bold text-zinc-900">
          Registrar Seguimiento, Llamada, Demo o Tarea
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="act-type" className="block text-xs font-semibold text-zinc-700">
              Tipo
            </label>
            <select
              id="act-type"
              value={activityType}
              onChange={(e) =>
                setActivityType(e.target.value as CrmActivity['activity_type'])
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="call">Llamada</option>
              <option value="meeting">Demo / Reunión</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Correo</option>
              <option value="task">Tarea / Recordatorio</option>
              <option value="note">Nota Interna</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="act-subj" className="block text-xs font-semibold text-zinc-700">
              Asunto / Acción
            </label>
            <input
              id="act-subj"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ej. Llamada de seguimiento propuesta Supervisión Pro"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="act-due" className="block text-xs font-semibold text-zinc-700">
              Fecha límite (opcional)
            </label>
            <input
              id="act-due"
              type="datetime-local"
              value={dueAt}
              onChange={(e) => setDueAt(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 px-3 text-xs text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="act-deal" className="block text-xs font-semibold text-zinc-700">
              Vincular a Oportunidad (opcional)
            </label>
            <select
              id="act-deal"
              value={dealId}
              onChange={(e) => setDealId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900"
            >
              <option value="">Ninguna oportunidad</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.company_name} — {d.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="act-ten" className="block text-xs font-semibold text-zinc-700">
              Vincular a Cliente / Tenant (opcional)
            </label>
            <select
              id="act-ten"
              value={tenantId}
              onChange={(e) => setTenantId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-900"
            >
              <option value="">Ningún cliente</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="act-prio" className="block text-xs font-semibold text-zinc-700">
              Prioridad
            </label>
            <select
              id="act-prio"
              value={priority}
              onChange={(e) => setPriority(e.target.value as CrmActivity['priority'])}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="low">Baja</option>
              <option value="normal">Normal</option>
              <option value="high">Alta</option>
              <option value="urgent">Urgente</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>Registrar</span>
            </button>
          </div>
        </div>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Detalle o acuerdos de la llamada / reunión (opcional)..."
          className="min-h-[42px] w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-900"
        />
      </form>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['pending', 'Pendientes'],
            ['completed', 'Completadas'],
            ['all', 'Todas'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold ${
              filter === k
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Activities List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
          No hay actividades en esta vista (0).
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((a) => {
            const Icon = ACTIVITY_ICONS[a.activity_type] ?? Calendar;
            const isOverdue =
              a.status === 'pending' &&
              a.due_at &&
              new Date(a.due_at).getTime() < Date.now();

            return (
              <article
                key={a.id}
                className={`flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between ${
                  isOverdue ? 'border-red-300 bg-red-50/30' : 'border-zinc-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-bold ${
                          a.status === 'completed'
                            ? 'text-zinc-400 line-through'
                            : 'text-zinc-900'
                        }`}
                      >
                        {a.subject}
                      </p>
                      {isOverdue ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          Vencida
                        </span>
                      ) : null}
                      {a.priority === 'urgent' || a.priority === 'high' ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {a.priority}
                        </span>
                      ) : null}
                    </div>
                    {a.description ? (
                      <p className="mt-0.5 text-xs text-zinc-600">{a.description}</p>
                    ) : null}
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                      {a.tenant_name ? <span>Cliente: <strong>{a.tenant_name}</strong></span> : null}
                      {a.deal_label ? <span>Deal: <strong>{a.deal_label}</strong></span> : null}
                      {a.due_at ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(a.due_at).toLocaleString('es-MX')}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleStatus(a)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                    a.status === 'completed'
                      ? 'border-zinc-300 bg-white text-zinc-600'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{a.status === 'completed' ? 'Reabrir' : 'Completar'}</span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
