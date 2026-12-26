'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  CreditCard,
  FileText,
  Inbox,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';

type AdminTab = 'tenants' | 'subscriptions' | 'leads' | 'support' | 'audit';

interface OverviewMetrics {
  tenantsCount: number;
  suspendedTenantsCount: number;
  projectsCount: number;
  usersCount: number;
  activeSubsCount: number;
  certsCount: number;
  openTicketsCount: number;
  errorTicketsCount: number;
  leadsCount: number;
  auditLogsCount: number;
}

interface AdminTenant {
  id: string;
  name: string;
  legal_name: string | null;
  status: 'active' | 'suspended';
  suspension_reason: string | null;
  projects_count: number;
  users_count: number;
  plan_name: string;
  plan_slug: string;
  subscription_status: string;
  created_at: string;
}

interface AdminSubscription {
  id: string;
  tenant_id: string;
  tenant_name: string;
  plan_slug: string;
  plan_name: string;
  status: 'trialing' | 'active' | 'past_due' | 'paused' | 'canceled';
  billing_cycle: 'monthly' | 'annual';
  provider: string;
  current_period_start: string;
  current_period_end: string;
  notes: string | null;
}

interface AdminLead {
  id: string;
  source: 'contact' | 'public_chat';
  reference: string;
  full_name: string;
  organization: string;
  email: string;
  phone: string;
  category: string;
  message: string;
  source_route: string;
  status: 'nuevo' | 'contactado' | 'cerrado';
  created_at: string;
}

interface AdminSupportMessage {
  id: string;
  sender_type: 'user' | 'support' | 'system';
  body: string;
  created_at: string;
}

interface AdminSupportTicket {
  id: string;
  tenant_id: string;
  tenant_name: string;
  project_id: string | null;
  project_name: string | null;
  route_path: string;
  subject: string;
  status: 'open' | 'waiting_support' | 'resolved' | 'closed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  error_summary: string | null;
  created_at: string;
  updated_at: string;
  messages: AdminSupportMessage[];
}

interface AdminAuditLog {
  id: string;
  actor_email: string;
  target_type: string;
  target_id: string;
  action: string;
  reason: string | null;
  created_at: string;
}

interface ReportedErrorTicket {
  id: string;
  tenant_id: string;
  route_path: string;
  subject: string;
  error_summary: string | null;
  status: string;
  created_at: string;
}

const EMPTY_METRICS: OverviewMetrics = {
  tenantsCount: 0,
  suspendedTenantsCount: 0,
  projectsCount: 0,
  usersCount: 0,
  activeSubsCount: 0,
  certsCount: 0,
  openTicketsCount: 0,
  errorTicketsCount: 0,
  leadsCount: 0,
  auditLogsCount: 0,
};

export function AdminConsoleClient() {
  const [activeTab, setActiveTab] = useState<AdminTab>('tenants');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );

  const [metrics, setMetrics] = useState<OverviewMetrics>(EMPTY_METRICS);
  const [tenants, setTenants] = useState<AdminTenant[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [reportedErrors, setReportedErrors] = useState<ReportedErrorTicket[]>([]);

  // New tenant form
  const [newTenantName, setNewTenantName] = useState('');
  const [newTenantPlan, setNewTenantPlan] = useState('obra-esencial');

  // Support ticket selected & reply
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  // Subscription manual reason
  const [subReasons, setSubReasons] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const [ovRes, tenRes, subRes, leadRes, supRes, audRes] = await Promise.all([
        fetch('/api/admin/overview', { cache: 'no-store' }),
        fetch('/api/admin/tenants', { cache: 'no-store' }),
        fetch('/api/admin/subscriptions', { cache: 'no-store' }),
        fetch('/api/admin/leads', { cache: 'no-store' }),
        fetch('/api/admin/support', { cache: 'no-store' }),
        fetch('/api/admin/audit', { cache: 'no-store' }),
      ]);

      if (ovRes.ok) {
        const d = await ovRes.json();
        setMetrics(d.metrics ?? EMPTY_METRICS);
      }
      if (tenRes.ok) {
        const d = await tenRes.json();
        setTenants(d.tenants ?? []);
      }
      if (subRes.ok) {
        const d = await subRes.json();
        setSubscriptions(d.subscriptions ?? []);
      }
      if (leadRes.ok) {
        const d = await leadRes.json();
        setLeads(d.leads ?? []);
      }
      if (supRes.ok) {
        const d = await supRes.json();
        const loadedTickets: AdminSupportTicket[] = d.tickets ?? [];
        setTickets(loadedTickets);
        if (loadedTickets.length > 0 && !selectedTicketId) {
          setSelectedTicketId(loadedTickets[0].id);
        }
      }
      if (audRes.ok) {
        const d = await audRes.json();
        setAuditLogs(d.logs ?? []);
        setReportedErrors(d.reportedErrors ?? []);
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'No se pudo cargar la información del panel interno.',
      });
    } finally {
      setLoading(false);
    }
  }, [selectedTicketId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateTenant(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newTenantName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newTenantName.trim(),
          planSlug: newTenantPlan,
          billingCycle: 'monthly',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al crear tenant.' });
        return;
      }
      setNewTenantName('');
      await loadAll();
      setFeedback({ type: 'ok', text: 'Cliente / Tenant creado y auditado correctamente.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleTenantStatus(tenant: AdminTenant) {
    setBusy(true);
    setFeedback(null);
    const nextStatus = tenant.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch('/api/admin/tenants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          status: nextStatus,
          suspensionReason:
            nextStatus === 'suspended' ? 'Suspensión administrativa desde /admin' : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar estado.' });
        return;
      }
      await loadAll();
      setFeedback({
        type: 'ok',
        text: `Tenant "${tenant.name}" actualizado a ${nextStatus}.`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateSubscription(
    sub: AdminSubscription,
    nextStatus: AdminSubscription['status']
  ) {
    const reason =
      subReasons[sub.id]?.trim() ||
      `Cambio manual de estado a ${nextStatus} desde consola /admin`;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/subscriptions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriptionId: sub.id,
          status: nextStatus,
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar suscripción.' });
        return;
      }
      await loadAll();
      setFeedback({ type: 'ok', text: 'Suscripción actualizada y registrada en auditoría.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateLeadStatus(
    lead: AdminLead,
    nextStatus: 'nuevo' | 'contactado' | 'cerrado'
  ) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: lead.source,
          id: lead.id,
          status: nextStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar prospecto.' });
        return;
      }
      await loadAll();
      setFeedback({ type: 'ok', text: `Prospecto ${lead.reference} marcado como ${nextStatus}.` });
    } finally {
      setBusy(false);
    }
  }

  async function handleSendSupportReply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedTicketId || !replyText.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: selectedTicketId,
          body: replyText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo enviar la respuesta.' });
        return;
      }
      setReplyText('');
      await loadAll();
      setFeedback({ type: 'ok', text: 'Respuesta interna enviada al ticket.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateTicketStatus(
    ticketId: string,
    status: AdminSupportTicket['status']
  ) {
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
        setFeedback({ type: 'error', text: data.error || 'No se pudo cambiar estado.' });
        return;
      }
      await loadAll();
      setFeedback({ type: 'ok', text: `Estado del ticket actualizado a ${status}.` });
    } finally {
      setBusy(false);
    }
  }

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  const TABS: Array<{
    key: AdminTab;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'tenants', label: 'Clientes / Tenants', count: tenants.length, icon: Building2 },
    { key: 'subscriptions', label: 'Suscripciones', count: subscriptions.length, icon: CreditCard },
    { key: 'leads', label: 'Prospectos', count: leads.length, icon: UserPlus },
    { key: 'support', label: 'Chats y Soporte', count: tickets.length, icon: MessageSquare },
    { key: 'audit', label: 'Reportes y Auditoría', count: auditLogs.length, icon: FileText },
  ];

  return (
    <div className="space-y-6">
      {/* Top KPI Cards (Real 0 counts when empty) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            Operación Global DDC
          </h1>
          <p className="text-sm text-zinc-400">
            Métricas reales agregadas de la plataforma (cero datos demo).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-semibold text-zinc-100 hover:bg-white/10"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Actualizar</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-[#141720] p-4">
          <p className="text-xs text-zinc-400">Tenants activos</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {metrics.tenantsCount}
          </p>
          <p className="text-[11px] text-zinc-500">
            {metrics.suspendedTenantsCount} suspendidos
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141720] p-4">
          <p className="text-xs text-zinc-400">Suscripciones</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {metrics.activeSubsCount}
          </p>
          <p className="text-[11px] text-zinc-500">activas / prueba</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141720] p-4">
          <p className="text-xs text-zinc-400">Prospectos</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {metrics.leadsCount}
          </p>
          <p className="text-[11px] text-zinc-500">/contacto + chat</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141720] p-4">
          <p className="text-xs text-zinc-400">Tickets abiertos</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {metrics.openTicketsCount}
          </p>
          <p className="text-[11px] text-zinc-500">
            {metrics.errorTicketsCount} con error reportado
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#141720] p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-zinc-400">Uso global</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {metrics.certsCount}
          </p>
          <p className="text-[11px] text-zinc-500">
            certificados · {metrics.projectsCount} obras · {metrics.usersCount} usuarios
          </p>
        </div>
      </div>

      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
            feedback.type === 'error'
              ? 'border-red-500/40 bg-red-500/10 text-red-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Secciones de administración interna"
        className="flex flex-wrap gap-2 border-b border-white/10 pb-3"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? 'bg-[#ea580c] text-white'
                  : 'border border-white/10 bg-[#141720] text-zinc-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
              <span className="rounded-full bg-black/25 px-2 py-0.5 font-mono text-[11px]">
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-zinc-400">
          <Loader2 className="h-5 w-5 animate-spin text-amber-400" aria-hidden="true" />
          <span>Cargando datos reales de la plataforma...</span>
        </div>
      ) : null}

      {/* 1. TENANTS TAB */}
      {!loading && activeTab === 'tenants' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateTenant}
            className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#141720] p-4 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <label htmlFor="new-tenant-name" className="block text-xs font-medium text-zinc-300">
                Alta manual de organización (Tenant)
              </label>
              <input
                id="new-tenant-name"
                type="text"
                required
                value={newTenantName}
                onChange={(e) => setNewTenantName(e.target.value)}
                placeholder="Nombre comercial de constructora o laboratorio"
                className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0f1115] px-3 text-sm text-white"
              />
            </div>
            <div className="sm:w-56">
              <label htmlFor="new-tenant-plan" className="block text-xs font-medium text-zinc-300">
                Plan inicial
              </label>
              <select
                id="new-tenant-plan"
                value={newTenantPlan}
                onChange={(e) => setNewTenantPlan(e.target.value)}
                className="ddc-dark-focus mt-1 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0f1115] px-3 text-sm text-white"
              >
                <option value="obra-esencial">Obra / Esencial</option>
                <option value="supervision-pro">Supervisión Pro</option>
                <option value="laboratorio-corporativo">Laboratorio & Corporativo</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="ddc-dark-focus inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Dar de alta</span>
            </button>
          </form>

          {tenants.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#141720] p-10 text-center text-sm text-zinc-400">
              No hay organizaciones registradas todavía (0).
            </div>
          ) : (
            <>
              {/* Mobile Cards (<1024px) */}
              <div className="space-y-3 lg:hidden">
                {tenants.map((t) => (
                  <article
                    key={`m-t-${t.id}`}
                    className="rounded-xl border border-white/10 bg-[#141720] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-semibold text-white">{t.name}</h2>
                        <p className="text-xs text-zinc-400">Plan: {t.plan_name}</p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          t.status === 'active'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-red-500/20 text-red-300'
                        }`}
                      >
                        {t.status === 'active' ? 'Activo' : 'Suspendido'}
                      </span>
                    </div>
                    <div className="flex gap-4 text-xs text-zinc-300">
                      <span>Proyectos: {t.projects_count}</span>
                      <span>Usuarios: {t.users_count}</span>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleTenantStatus(t)}
                      className="ddc-dark-focus min-h-[44px] w-full rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-zinc-100 hover:bg-white/10"
                    >
                      {t.status === 'active' ? 'Suspender tenant' : 'Reactivar tenant'}
                    </button>
                  </article>
                ))}
              </div>

              {/* Desktop Table (>=1024px) */}
              <div className="hidden overflow-hidden rounded-xl border border-white/10 bg-[#141720] lg:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 bg-[#181c26] text-xs uppercase text-zinc-400">
                      <th scope="col" className="px-5 py-3.5">Organización</th>
                      <th scope="col" className="px-5 py-3.5">Plan</th>
                      <th scope="col" className="px-5 py-3.5">Proyectos</th>
                      <th scope="col" className="px-5 py-3.5">Usuarios</th>
                      <th scope="col" className="px-5 py-3.5">Estado</th>
                      <th scope="col" className="px-5 py-3.5 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {tenants.map((t) => (
                      <tr key={`d-t-${t.id}`} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-semibold text-white">{t.name}</td>
                        <td className="px-5 py-3.5 text-zinc-300">{t.plan_name}</td>
                        <td className="px-5 py-3.5 font-mono text-zinc-200">{t.projects_count}</td>
                        <td className="px-5 py-3.5 font-mono text-zinc-200">{t.users_count}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              t.status === 'active'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-red-500/20 text-red-300'
                            }`}
                          >
                            {t.status === 'active' ? 'Activo' : 'Suspendido'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleTenantStatus(t)}
                            className="ddc-dark-focus min-h-[38px] rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-zinc-100 hover:bg-white/10"
                          >
                            {t.status === 'active' ? 'Suspender' : 'Reactivar'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : null}

      {/* 2. SUBSCRIPTIONS TAB */}
      {!loading && activeTab === 'subscriptions' ? (
        subscriptions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#141720] p-10 text-center text-sm text-zinc-400">
            No hay suscripciones registradas todavía (0).
          </div>
        ) : (
          <div className="space-y-4">
            {/* Mobile Cards */}
            <div className="space-y-3 lg:hidden">
              {subscriptions.map((sub) => (
                <article
                  key={`m-s-${sub.id}`}
                  className="rounded-xl border border-white/10 bg-[#141720] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-white">{sub.tenant_name}</h2>
                      <p className="text-xs text-zinc-400">
                        {sub.plan_name} · {sub.billing_cycle}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                      {sub.status}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Vence: {new Date(sub.current_period_end).toLocaleDateString('es-MX')}
                  </p>
                  <input
                    type="text"
                    placeholder="Motivo de cambio auditado"
                    value={subReasons[sub.id] ?? ''}
                    onChange={(e) =>
                      setSubReasons((prev) => ({ ...prev, [sub.id]: e.target.value }))
                    }
                    className="ddc-dark-focus min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0f1115] px-3 text-xs text-white"
                  />
                  <select
                    aria-label={`Estado suscripción ${sub.tenant_name}`}
                    value={sub.status}
                    disabled={busy}
                    onChange={(e) =>
                      handleUpdateSubscription(
                        sub,
                        e.target.value as AdminSubscription['status']
                      )
                    }
                    className="ddc-dark-focus min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0f1115] px-3 text-sm text-white"
                  >
                    <option value="trialing">trialing</option>
                    <option value="active">active</option>
                    <option value="past_due">past_due</option>
                    <option value="paused">paused</option>
                    <option value="canceled">canceled</option>
                  </select>
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-xl border border-white/10 bg-[#141720] lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-[#181c26] text-xs uppercase text-zinc-400">
                    <th scope="col" className="px-5 py-3.5">Organización</th>
                    <th scope="col" className="px-5 py-3.5">Plan / Ciclo</th>
                    <th scope="col" className="px-5 py-3.5">Vencimiento</th>
                    <th scope="col" className="px-5 py-3.5">Motivo (auditoría)</th>
                    <th scope="col" className="px-5 py-3.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {subscriptions.map((sub) => (
                    <tr key={`d-s-${sub.id}`} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5 font-semibold text-white">{sub.tenant_name}</td>
                      <td className="px-5 py-3.5 text-zinc-300">
                        {sub.plan_name} · <span className="font-mono text-xs">{sub.billing_cycle}</span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">
                        {new Date(sub.current_period_end).toLocaleDateString('es-MX')}
                      </td>
                      <td className="px-5 py-3.5">
                        <input
                          type="text"
                          aria-label={`Motivo para ${sub.tenant_name}`}
                          placeholder="Motivo de cambio manual"
                          value={subReasons[sub.id] ?? ''}
                          onChange={(e) =>
                            setSubReasons((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          className="ddc-dark-focus min-h-[38px] w-full rounded-lg border border-white/15 bg-[#0f1115] px-2.5 text-xs text-white"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Cambiar estado ${sub.tenant_name}`}
                          value={sub.status}
                          disabled={busy}
                          onChange={(e) =>
                            handleUpdateSubscription(
                              sub,
                              e.target.value as AdminSubscription['status']
                            )
                          }
                          className="ddc-dark-focus min-h-[38px] rounded-lg border border-white/15 bg-[#0f1115] px-2.5 text-xs font-semibold text-white"
                        >
                          <option value="trialing">trialing</option>
                          <option value="active">active</option>
                          <option value="past_due">past_due</option>
                          <option value="paused">paused</option>
                          <option value="canceled">canceled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {/* 3. LEADS TAB */}
      {!loading && activeTab === 'leads' ? (
        leads.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#141720] p-10 text-center text-sm text-zinc-400">
            No hay prospectos captados desde /contacto ni Chat Público todavía (0).
          </div>
        ) : (
          <div className="space-y-4">
            {/* Mobile Cards */}
            <div className="space-y-3 lg:hidden">
              {leads.map((lead) => (
                <article
                  key={`m-l-${lead.source}-${lead.id}`}
                  className="rounded-xl border border-white/10 bg-[#141720] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-[11px] text-amber-300">{lead.reference}</p>
                      <h2 className="font-semibold text-white">{lead.full_name}</h2>
                      <p className="text-xs text-zinc-400">
                        {lead.organization || 'Sin empresa'} · {lead.email}
                      </p>
                    </div>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-zinc-300">
                      {lead.source === 'contact' ? '/contacto' : 'Chat público'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-300">{lead.message}</p>
                  <select
                    aria-label={`Estado de prospecto ${lead.reference}`}
                    value={lead.status}
                    disabled={busy}
                    onChange={(e) =>
                      handleUpdateLeadStatus(
                        lead,
                        e.target.value as 'nuevo' | 'contactado' | 'cerrado'
                      )
                    }
                    className="ddc-dark-focus min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0f1115] px-3 text-sm text-white"
                  >
                    <option value="nuevo">nuevo</option>
                    <option value="contactado">contactado</option>
                    <option value="cerrado">cerrado</option>
                  </select>
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-xl border border-white/10 bg-[#141720] lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-[#181c26] text-xs uppercase text-zinc-400">
                    <th scope="col" className="px-5 py-3.5">Referencia / Canal</th>
                    <th scope="col" className="px-5 py-3.5">Prospecto</th>
                    <th scope="col" className="px-5 py-3.5">Mensaje</th>
                    <th scope="col" className="px-5 py-3.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {leads.map((lead) => (
                    <tr key={`d-l-${lead.source}-${lead.id}`} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5">
                        <p className="font-mono text-xs text-amber-300">{lead.reference}</p>
                        <p className="text-xs text-zinc-400">
                          {lead.source === 'contact' ? 'Formulario /contacto' : `Chat (${lead.source_route})`}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-white">{lead.full_name}</p>
                        <p className="text-xs text-zinc-400">
                          {lead.organization || 'Sin organización'} · {lead.email}
                        </p>
                      </td>
                      <td className="max-w-md px-5 py-3.5 text-xs text-zinc-300">
                        {lead.message}
                      </td>
                      <td className="px-5 py-3.5">
                        <select
                          aria-label={`Estado prospecto ${lead.reference}`}
                          value={lead.status}
                          disabled={busy}
                          onChange={(e) =>
                            handleUpdateLeadStatus(
                              lead,
                              e.target.value as 'nuevo' | 'contactado' | 'cerrado'
                            )
                          }
                          className="ddc-dark-focus min-h-[38px] rounded-lg border border-white/15 bg-[#0f1115] px-2.5 text-xs font-semibold text-white"
                        >
                          <option value="nuevo">nuevo</option>
                          <option value="contactado">contactado</option>
                          <option value="cerrado">cerrado</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {/* 4. SUPPORT INBOX TAB */}
      {!loading && activeTab === 'support' ? (
        tickets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#141720] p-10 text-center text-sm text-zinc-400">
            <Inbox className="mx-auto mb-2 h-6 w-6 text-zinc-500" aria-hidden="true" />
            No hay tickets de soporte de cuentas todavía (0).
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-5">
              {tickets.map((t) => {
                const selected = t.id === selectedTicketId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTicketId(t.id)}
                    className={`ddc-dark-focus w-full rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-[#ea580c] bg-[#191d28]'
                        : 'border-white/10 bg-[#141720] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-white">{t.subject}</p>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                        {t.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                      {t.tenant_name} · Ruta: <code className="text-zinc-200">{t.route_path}</code>
                    </p>
                    {t.project_name ? (
                      <p className="mt-0.5 text-[11px] text-zinc-500">Obra: {t.project_name}</p>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#141720] p-5 lg:col-span-7">
              {selectedTicket ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">
                        {selectedTicket.subject}
                      </h2>
                      <p className="mt-1 font-mono text-xs text-zinc-400">
                        tenant_id: {selectedTicket.tenant_id} · route_path: {selectedTicket.route_path}
                        {selectedTicket.project_id ? ` · project_id: ${selectedTicket.project_id}` : ''}
                      </p>
                      {selectedTicket.error_summary ? (
                        <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs text-red-200">
                          Error reportado: {selectedTicket.error_summary}
                        </p>
                      ) : null}
                    </div>
                    <select
                      aria-label="Cambiar estado del ticket"
                      value={selectedTicket.status}
                      disabled={busy}
                      onChange={(e) =>
                        handleUpdateTicketStatus(
                          selectedTicket.id,
                          e.target.value as AdminSupportTicket['status']
                        )
                      }
                      className="ddc-dark-focus min-h-[40px] rounded-lg border border-white/15 bg-[#0f1115] px-3 text-xs font-semibold text-white"
                    >
                      <option value="open">open</option>
                      <option value="waiting_support">waiting_support</option>
                      <option value="resolved">resolved</option>
                      <option value="closed">closed</option>
                    </select>
                  </div>

                  <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                    {selectedTicket.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3 text-sm ${
                          m.sender_type === 'support'
                            ? 'ml-6 border border-[#ea580c]/40 bg-[#ea580c]/15 text-zinc-100'
                            : 'mr-6 border border-white/10 bg-[#0f1115] text-zinc-200'
                        }`}
                      >
                        <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                          {m.sender_type === 'support' ? 'Soporte DDC' : 'Usuario Tenant'} ·{' '}
                          {new Date(m.created_at).toLocaleString('es-MX')}
                        </p>
                        <p className="whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleSendSupportReply} className="space-y-2.5 pt-2">
                    <label htmlFor="admin-support-reply" className="block text-xs font-medium text-zinc-300">
                      Responder como Soporte Interno DDC
                    </label>
                    <textarea
                      id="admin-support-reply"
                      rows={3}
                      required
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Escribe la respuesta técnica para el usuario..."
                      className="ddc-dark-focus w-full rounded-lg border border-white/15 bg-[#0f1115] p-3 text-sm text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy || !replyText.trim()}
                      className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c] disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>Enviar respuesta</span>
                    </button>
                  </form>
                </div>
              ) : (
                <p className="text-sm text-zinc-400">Selecciona un ticket para ver el hilo.</p>
              )}
            </div>
          </div>
        )
      ) : null}

      {/* 5. REPORTS & GLOBAL AUDIT TAB */}
      {!loading && activeTab === 'audit' ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <span>Errores reportados en tickets ({reportedErrors.length})</span>
            </h2>
            {reportedErrors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#141720] p-6 text-sm text-zinc-400">
                Sin errores reportados en tickets (0).
              </div>
            ) : (
              <div className="space-y-2.5">
                {reportedErrors.map((err) => (
                  <div
                    key={err.id}
                    className="rounded-xl border border-white/10 bg-[#141720] p-4 text-xs"
                  >
                    <p className="font-semibold text-white">{err.subject}</p>
                    <p className="mt-1 text-red-300">{err.error_summary}</p>
                    <p className="mt-1 font-mono text-zinc-500">
                      route: {err.route_path} · tenant: {err.tenant_id}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-lg font-bold text-white">
              Bitácora inmutable de acciones administrativas ({auditLogs.length})
            </h2>
            {auditLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/15 bg-[#141720] p-6 text-sm text-zinc-400">
                Sin acciones administrativas registradas todavía (0).
              </div>
            ) : (
              <>
                <div className="space-y-2.5 lg:hidden">
                  {auditLogs.map((log) => (
                    <article
                      key={`m-aud-${log.id}`}
                      className="rounded-xl border border-white/10 bg-[#141720] p-4 text-xs space-y-1"
                    >
                      <p className="font-mono text-amber-300">{log.action}</p>
                      <p className="text-zinc-200">{log.actor_email}</p>
                      <p className="text-zinc-400">
                        {log.target_type}: {log.target_id}
                      </p>
                      {log.reason ? <p className="text-zinc-300">Motivo: {log.reason}</p> : null}
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-hidden rounded-xl border border-white/10 bg-[#141720] lg:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#181c26] uppercase text-zinc-400">
                        <th scope="col" className="px-4 py-3">Fecha</th>
                        <th scope="col" className="px-4 py-3">Actor</th>
                        <th scope="col" className="px-4 py-3">Acción</th>
                        <th scope="col" className="px-4 py-3">Objetivo</th>
                        <th scope="col" className="px-4 py-3">Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {auditLogs.map((log) => (
                        <tr key={`d-aud-${log.id}`}>
                          <td className="px-4 py-3 font-mono text-zinc-400">
                            {new Date(log.created_at).toLocaleString('es-MX')}
                          </td>
                          <td className="px-4 py-3 text-zinc-200">{log.actor_email}</td>
                          <td className="px-4 py-3 font-mono text-amber-300">{log.action}</td>
                          <td className="px-4 py-3 font-mono text-zinc-300">
                            {log.target_type} ({log.target_id.slice(0, 8)}…)
                          </td>
                          <td className="px-4 py-3 text-zinc-300">{log.reason || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
