'use client';

import React, { useMemo, useState } from 'react';
import {
  Building2,
  Crown,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
} from 'lucide-react';
import type {
  AdminTenant,
  AdminUserRecord,
  FeedbackSetter,
  PlatformAdminRecord,
} from '../admin-types';

/* ============================================================================
 * 1. TENANTS SECTION (Organizations + Founder org toggle + Plan + Status)
 * ========================================================================== */
interface TenantsSectionProps {
  tenants: AdminTenant[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function TenantsSection({
  tenants,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: TenantsSectionProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended' | 'founders'>('all');
  const [newName, setNewName] = useState('');
  const [newPlan, setNewPlan] = useState('obra-esencial');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (filter === 'active' && t.status !== 'active') return false;
      if (filter === 'suspended' && t.status !== 'suspended') return false;
      if (filter === 'founders' && !t.is_founder) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.legal_name ?? '').toLowerCase().includes(q) ||
        t.plan_name.toLowerCase().includes(q)
      );
    });
  }, [tenants, search, filter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), planSlug: newPlan, billingCycle: 'monthly' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al crear organización.' });
        return;
      }
      setNewName('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Organización dada de alta y auditada correctamente.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(t: AdminTenant) {
    setBusy(true);
    setFeedback(null);
    const nextStatus = t.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch('/api/admin/tenants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: t.id,
          status: nextStatus,
          suspensionReason:
            nextStatus === 'suspended' ? 'Suspensión administrativa desde /admin' : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al cambiar estado.' });
        return;
      }
      await onRefresh();
      setFeedback({ type: 'ok', text: `Organización "${t.name}" actualizada a ${nextStatus}.` });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFounder(t: AdminTenant) {
    setBusy(true);
    setFeedback(null);
    const nextFounder = !t.is_founder;
    try {
      const res = await fetch('/api/admin/tenants', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: t.id,
          isFounder: nextFounder,
          founderNote: nextFounder
            ? 'Organización Fundadora DDC — acceso ilimitado sin restricción de suscripción'
            : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo actualizar estado Fundador.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: nextFounder
          ? `"${t.name}" ahora es Organización Fundadora (acceso sin restricciones).`
          : `Se revocó el estatus de Fundador a "${t.name}".`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Create Tenant Form */}
      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="admin-new-tenant" className="block text-xs font-semibold text-zinc-700">
            Alta manual de organización (Tenant)
          </label>
          <input
            id="admin-new-tenant"
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre comercial de constructora o laboratorio"
            className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
        <div className="sm:w-56">
          <label htmlFor="admin-new-tenant-plan" className="block text-xs font-semibold text-zinc-700">
            Plan inicial
          </label>
          <select
            id="admin-new-tenant-plan"
            value={newPlan}
            onChange={(e) => setNewPlan(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none"
          >
            <option value="obra-esencial">Obra / Esencial</option>
            <option value="supervision-pro">Supervisión Pro</option>
            <option value="laboratorio-corporativo">Laboratorio & Corporativo</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Dar de alta</span>
        </button>
      </form>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar organización o plan..."
            className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'Todos'],
              ['founders', 'Fundadores'],
              ['active', 'Activos'],
              ['suspended', 'Suspendidos'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                filter === key
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
          No hay organizaciones que coincidan con el filtro actual.
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 lg:hidden">
            {filtered.map((t) => (
              <article
                key={`m-t-${t.id}`}
                className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-zinc-900">{t.name}</h3>
                      {t.is_founder ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          <Crown className="h-3 w-3" /> Fundador
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-zinc-500">Plan: {t.plan_name}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      t.status === 'active'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {t.status === 'active' ? 'Activo' : 'Suspendido'}
                  </span>
                </div>
                <div className="flex gap-4 text-xs text-zinc-600">
                  <span>Obras: {t.projects_count}</span>
                  <span>Usuarios: {t.users_count}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleFounder(t)}
                    className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold ${
                      t.is_founder
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50'
                    }`}
                  >
                    {t.is_founder ? 'Quitar Fundador' : 'Hacer Fundador'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleStatus(t)}
                    className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                  >
                    {t.status === 'active' ? 'Suspender' : 'Reactivar'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-bold uppercase text-zinc-500">
                  <th scope="col" className="px-5 py-3.5">Organización</th>
                  <th scope="col" className="px-5 py-3.5">Plan / Suscripción</th>
                  <th scope="col" className="px-5 py-3.5">Obras / Usuarios</th>
                  <th scope="col" className="px-5 py-3.5">Estado</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filtered.map((t) => (
                  <tr key={`d-t-${t.id}`} className="hover:bg-zinc-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                        <span className="font-semibold text-zinc-900">{t.name}</span>
                        {t.is_founder ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            <Crown className="h-3 w-3" /> Fundador
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-zinc-700">
                      {t.is_founder ? (
                        <span className="font-medium text-amber-700">Sin restricción (Fundador)</span>
                      ) : (
                        <span>
                          {t.plan_name} · <span className="font-mono text-xs text-zinc-500">{t.subscription_status}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-700">
                      {t.projects_count} obras · {t.users_count} usuarios
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          t.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {t.status === 'active' ? 'Activo' : 'Suspendido'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleFounder(t)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                            t.is_founder
                              ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                              : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100'
                          }`}
                        >
                          <Crown className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                          <span>{t.is_founder ? 'Quitar Fundador' : 'Hacer Fundador'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleStatus(t)}
                          className="min-h-[38px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          {t.status === 'active' ? 'Suspender' : 'Reactivar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ============================================================================
 * 2. USERS & FOUNDERS SECTION (Global users + Platform Admins)
 * ========================================================================== */
interface UsersSectionProps {
  users: AdminUserRecord[];
  platformAdmins: PlatformAdminRecord[];
  busy: boolean;
  setBusy: (v: boolean) => void;
  setFeedback: FeedbackSetter;
  onRefresh: () => Promise<void>;
}

export function UsersSection({
  users,
  platformAdmins,
  busy,
  setBusy,
  setFeedback,
  onRefresh,
}: UsersSectionProps) {
  const [search, setSearch] = useState('');
  const [onlyFounders, setOnlyFounders] = useState(false);

  // New platform admin form
  const [paEmail, setPaEmail] = useState('');
  const [paName, setPaName] = useState('');
  const [paRole, setPaRole] = useState<'super_admin' | 'platform_admin' | 'support_agent'>(
    'support_agent'
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const effectiveFounder = u.is_founder || u.organization_is_founder;
      if (onlyFounders && !effectiveFounder) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.organization_name.toLowerCase().includes(q)
      );
    });
  }, [users, search, onlyFounders]);

  async function handleToggleUserFounder(user: AdminUserRecord) {
    setBusy(true);
    setFeedback(null);
    const next = !user.is_founder;
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          isFounder: next,
          founderNote: next
            ? 'Miembro Fundador DDC — acceso ilimitado sin restricción de suscripción'
            : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar usuario.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: next
          ? `${user.full_name || user.email} configurado como Miembro Fundador (sin restricción de suscripción).`
          : `Se retiró el estatus de Fundador a ${user.full_name || user.email}.`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleUserActive(user: AdminUserRecord) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, isActive: !user.is_active }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Error al actualizar acceso.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Acceso de ${user.full_name || user.email} ${!user.is_active ? 'activado' : 'desactivado'}.`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleAddPlatformAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!paEmail.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: paEmail.trim(),
          fullName: paName.trim(),
          role: paRole,
          isActive: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo asignar rol /admin.' });
        return;
      }
      setPaEmail('');
      setPaName('');
      await onRefresh();
      setFeedback({ type: 'ok', text: 'Operador de plataforma /admin actualizado correctamente.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePlatformAdmin(pa: PlatformAdminRecord) {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: pa.email,
          fullName: pa.full_name || pa.email,
          role: pa.role,
          isActive: !pa.is_active,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'No se pudo actualizar el operador.' });
        return;
      }
      await onRefresh();
      setFeedback({
        type: 'ok',
        text: `Operador ${pa.email} ${!pa.is_active ? 'reactivado' : 'desactivado'}.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Info Callout */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <Crown className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
        <div>
          <p className="font-bold">Miembros Fundadores (Acceso Ilimitado)</p>
          <p className="mt-0.5 text-xs text-amber-900">
            Los usuarios u organizaciones marcados como <strong>Fundadores</strong> pueden operar el sistema completo y emitir Certificados SHA-256 con QR sin restricciones de suscripción ni vencimientos.
          </p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar usuario por nombre, correo u organización..."
            className="min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-3 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setOnlyFounders((v) => !v)}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-4 text-xs font-semibold ${
            onlyFounders
              ? 'border-amber-400 bg-amber-100 text-amber-950'
              : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
          }`}
        >
          <Crown className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <span>{onlyFounders ? 'Mostrando solo Fundadores' : 'Filtrar solo Fundadores'}</span>
        </button>
      </div>

      {/* Users Cards / Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
          No hay usuarios registrados que coincidan con el filtro.
        </div>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {filtered.map((u) => (
              <article
                key={`m-u-${u.id}`}
                className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-zinc-900">{u.full_name || 'Sin nombre'}</p>
                    <p className="truncate text-xs text-zinc-500">{u.email}</p>
                    <p className="mt-0.5 text-xs text-zinc-600">
                      {u.organization_name} · {u.role}
                    </p>
                  </div>
                  {(u.is_founder || u.organization_is_founder) && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      <Crown className="h-3 w-3" /> Fundador
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleUserFounder(u)}
                    className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold ${
                      u.is_founder
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-zinc-300 bg-white text-zinc-800'
                    }`}
                  >
                    {u.is_founder ? 'Quitar Fundador' : 'Hacer Fundador'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleUserActive(u)}
                    className="min-h-[44px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800"
                  >
                    {u.is_active ? 'Desactivar' : 'Reactivar'}
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm lg:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-bold uppercase text-zinc-500">
                  <th scope="col" className="px-5 py-3.5">Usuario</th>
                  <th scope="col" className="px-5 py-3.5">Organización / Rol</th>
                  <th scope="col" className="px-5 py-3.5">Estatus</th>
                  <th scope="col" className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {filtered.map((u) => (
                  <tr key={`d-u-${u.id}`} className="hover:bg-zinc-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-zinc-900">{u.full_name || 'Sin nombre'}</p>
                      <p className="text-xs text-zinc-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-zinc-700">
                      <p className="font-medium">{u.organization_name}</p>
                      <p className="text-xs text-zinc-500">Rol: {u.role}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.is_active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {u.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                        {u.is_founder || u.organization_is_founder ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                            <Crown className="h-3 w-3" />
                            {u.is_founder ? 'Fundador' : 'Fundador (Org)'}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleUserFounder(u)}
                          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                            u.is_founder
                              ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                              : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100'
                          }`}
                        >
                          <Crown className="h-3.5 w-3.5 text-amber-600" />
                          <span>{u.is_founder ? 'Quitar Fundador' : 'Configurar Fundador'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleUserActive(u)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          {u.is_active ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-red-600" />
                              <span>Desactivar</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Reactivar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Platform Admins Management */}
      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-orange-600" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-zinc-900">Equipo Interno de /admin</h2>
            <p className="text-xs text-zinc-500">
              Operadores autorizados con acceso a la consola global de soporte y administración.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddPlatformAdmin}
          className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end"
        >
          <div>
            <label htmlFor="pa-email" className="block text-xs font-semibold text-zinc-700">
              Correo de cuenta registrada
            </label>
            <input
              id="pa-email"
              type="email"
              required
              value={paEmail}
              onChange={(e) => setPaEmail(e.target.value)}
              placeholder="soporte@ddc.com"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="pa-name" className="block text-xs font-semibold text-zinc-700">
              Nombre completo
            </label>
            <input
              id="pa-name"
              type="text"
              value={paName}
              onChange={(e) => setPaName(e.target.value)}
              placeholder="Agente de Soporte"
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label htmlFor="pa-role" className="block text-xs font-semibold text-zinc-700">
              Rol interno
            </label>
            <select
              id="pa-role"
              value={paRole}
              onChange={(e) =>
                setPaRole(e.target.value as 'super_admin' | 'platform_admin' | 'support_agent')
              }
              className="mt-1 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900"
            >
              <option value="support_agent">Agente de Soporte</option>
              <option value="platform_admin">Administrador de Plataforma</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            Guardar operador
          </button>
        </form>

        <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
          {platformAdmins.map((pa) => (
            <div
              key={pa.user_id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <div>
                <p className="font-semibold text-zinc-900">{pa.full_name || pa.email}</p>
                <p className="text-xs text-zinc-500">{pa.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-zinc-700">
                  {pa.role}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    pa.is_active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {pa.is_active ? 'Activo' : 'Inactivo'}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTogglePlatformAdmin(pa)}
                  className="min-h-[34px] rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                >
                  {pa.is_active ? 'Desactivar' : 'Reactivar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
