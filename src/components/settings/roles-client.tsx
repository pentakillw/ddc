'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  RBAC_ACTIONS,
  RBAC_MODULES,
  type DynamicRoleRecord,
  type PermissionKey,
  type TenantMemberRecord,
} from '@/lib/rbac';
import { EmptyState } from '@/components/ui/empty-state';

interface RolesClientProps {
  initialRoles: DynamicRoleRecord[];
  initialMembers: TenantMemberRecord[];
  canManageRoles: boolean;
  authenticated: boolean;
  supabaseConfigured: boolean;
}

export function RolesClient({
  initialRoles,
  initialMembers,
  canManageRoles,
  authenticated,
  supabaseConfigured,
}: RolesClientProps) {
  const [roles, setRoles] = useState<DynamicRoleRecord[]>(initialRoles);
  const [members, setMembers] = useState<TenantMemberRecord[]>(initialMembers);
  const [activeTab, setActiveTab] = useState<'roles' | 'members'>('roles');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<Set<PermissionKey>>(new Set());

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(
    null
  );

  async function refreshData() {
    const res = await fetch('/api/settings/roles', { cache: 'no-store' });
    if (res.ok) {
      const payload = await res.json();
      setRoles(payload.roles ?? []);
      setMembers(payload.members ?? []);
    }
  }

  function openNewRoleEditor() {
    if (!canManageRoles) return;
    setEditingRoleId(null);
    setRoleName('');
    setRoleDescription('');
    setSelectedPerms(new Set(['inspections:read', 'projects:read']));
    setFeedback(null);
    setEditorOpen(true);
  }

  function openEditRoleEditor(role: DynamicRoleRecord) {
    if (!canManageRoles) return;
    setEditingRoleId(role.id);
    setRoleName(role.name);
    setRoleDescription(role.description ?? '');
    setSelectedPerms(new Set(role.permissions));
    setFeedback(null);
    setEditorOpen(true);
  }

  function togglePerm(perm: PermissionKey) {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(perm)) {
        next.delete(perm);
      } else {
        next.add(perm);
      }
      return next;
    });
  }

  async function handleSaveRole(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManageRoles) return;
    setBusy(true);
    setFeedback(null);

    try {
      const endpoint = editingRoleId
        ? `/api/settings/roles/${editingRoleId}`
        : '/api/settings/roles';
      const method = editingRoleId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roleName,
          description: roleDescription,
          permissions: Array.from(selectedPerms),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: payload.error || 'No se pudo guardar el rol.',
        });
        return;
      }

      await refreshData();
      setEditorOpen(false);
      setFeedback({
        type: 'ok',
        text: editingRoleId
          ? 'Rol actualizado correctamente.'
          : 'Rol personalizado creado correctamente.',
      });
    } catch {
      setFeedback({ type: 'error', text: 'Error de red al guardar el rol.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRole(role: DynamicRoleRecord) {
    if (!canManageRoles || role.is_owner) return;
    setBusy(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/settings/roles/${role.id}`, {
        method: 'DELETE',
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: payload.error || 'No se pudo eliminar el rol.',
        });
        return;
      }
      await refreshData();
      setFeedback({ type: 'ok', text: `Rol "${role.name}" eliminado.` });
    } catch {
      setFeedback({ type: 'error', text: 'Error de red al eliminar el rol.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleMemberRoleChange(memberId: string, roleId: string) {
    if (!canManageRoles) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/settings/members/${memberId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleId }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: payload.error || 'No se pudo actualizar el rol del miembro.',
        });
        return;
      }
      await refreshData();
      setFeedback({ type: 'ok', text: 'Rol de usuario actualizado.' });
    } catch {
      setFeedback({ type: 'error', text: 'Error de red al actualizar el miembro.' });
    } finally {
      setBusy(false);
    }
  }

  async function handleMemberToggleActive(member: TenantMemberRecord) {
    if (!canManageRoles) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/settings/members/${member.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !member.is_active }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: payload.error || 'No se pudo cambiar el estado del miembro.',
        });
        return;
      }
      await refreshData();
      setFeedback({
        type: 'ok',
        text: !member.is_active
          ? 'Usuario reactivado en la organización.'
          : 'Usuario desactivado en la organización.',
      });
    } catch {
      setFeedback({ type: 'error', text: 'Error de red al actualizar estado.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Roles Dinámicos y Permisos (RBAC)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Define roles personalizados por módulo (ej. Supervisor de Campo, Laboratorista,
            Residente, Auditor) con aislamiento estricto por organización y protección del
            propietario.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewRoleEditor}
          disabled={!canManageRoles || !authenticated || !supabaseConfigured}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Nuevo rol personalizado</span>
        </button>
      </div>

      {/* Permission Warning for non-admin users */}
      {authenticated && !canManageRoles ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            Tu cuenta tiene acceso de consulta en esta vista. Solo los usuarios con el permiso{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">
              roles:manage
            </code>{' '}
            pueden crear, editar o asignar roles.
          </span>
        </div>
      ) : null}

      {feedback ? (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          ) : (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Secciones de RBAC"
        className="flex gap-2 border-b border-slate-200 pb-2"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'roles'}
          onClick={() => setActiveTab('roles')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
            activeTab === 'roles'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
          }`}
        >
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          <span>Roles ({roles.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'members'}
          onClick={() => setActiveTab('members')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
            activeTab === 'members'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Miembros ({members.length})</span>
        </button>
      </div>

      {/* Role Editor Panel */}
      {editorOpen && canManageRoles ? (
        <form
          onSubmit={handleSaveRole}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              {editingRoleId ? 'Editar rol personalizado' : 'Crear rol personalizado'}
            </h2>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              aria-label="Cerrar editor de rol"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="role-name" className="block text-sm font-medium text-slate-700">
                Nombre del rol
              </label>
              <input
                id="role-name"
                type="text"
                required
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="Ej. Supervisor de Campo"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="role-desc" className="block text-sm font-medium text-slate-700">
                Descripción operativa
              </label>
              <input
                id="role-desc"
                type="text"
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Alcance del rol dentro de la obra o laboratorio"
                className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
              />
            </div>
          </div>

          {/* Permission Matrix: Cards on Mobile, Table on Desktop */}
          <div>
            <p className="mb-3 text-sm font-semibold text-slate-800">
              Matriz de permisos por módulo
            </p>

            {/* Mobile Cards (<1024px) */}
            <div className="space-y-3 lg:hidden">
              {RBAC_MODULES.map((mod) => (
                <div
                  key={`m-perm-${mod.key}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <p className="text-sm font-semibold text-slate-900">{mod.label}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {RBAC_ACTIONS.map((act) => {
                      const key = `${mod.key}:${act.key}` as PermissionKey;
                      const checked = selectedPerms.has(key);
                      return (
                        <label
                          key={key}
                          className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs font-medium ${
                            checked
                              ? 'border-orange-500 bg-orange-50 text-orange-900'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePerm(key)}
                            className="h-4 w-4 accent-orange-600"
                          />
                          <span>{act.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>=1024px) */}
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th scope="col" className="px-4 py-3 font-semibold text-slate-700">
                      Módulo
                    </th>
                    {RBAC_ACTIONS.map((act) => (
                      <th
                        key={act.key}
                        scope="col"
                        className="px-3 py-3 text-center font-semibold text-slate-700"
                      >
                        {act.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {RBAC_MODULES.map((mod) => (
                    <tr key={`d-perm-${mod.key}`} className="hover:bg-slate-50/70">
                      <th scope="row" className="px-4 py-2.5 font-medium text-slate-900">
                        {mod.label}
                      </th>
                      {RBAC_ACTIONS.map((act) => {
                        const key = `${mod.key}:${act.key}` as PermissionKey;
                        const checked = selectedPerms.has(key);
                        return (
                          <td key={key} className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`${mod.label} - ${act.label}`}
                              checked={checked}
                              onChange={() => togglePerm(key)}
                              className="h-5 w-5 cursor-pointer accent-orange-600"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[44px] rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-60"
            >
              {busy ? 'Guardando...' : editingRoleId ? 'Guardar cambios' : 'Crear rol'}
            </button>
          </div>
        </form>
      ) : null}

      {/* ROLES TAB */}
      {activeTab === 'roles' ? (
        roles.length === 0 ? (
          <EmptyState
            icon={<Shield className="h-6 w-6" aria-hidden="true" />}
            title="Sin roles dinámicos registrados (0)"
            description={
              authenticated
                ? 'Crea tu primer rol personalizado con permisos granulares por módulo para tu equipo de obra y laboratorio.'
                : 'Inicia sesión con una cuenta activa para gestionar los roles dinámicos de tu organización.'
            }
            ctaLabel={canManageRoles && authenticated ? 'Crear primer rol' : undefined}
            onCtaClick={canManageRoles && authenticated ? openNewRoleEditor : undefined}
          />
        ) : (
          <>
            {/* Mobile Cards (<1024px) */}
            <div className="space-y-3 lg:hidden">
              {roles.map((role) => (
                <article
                  key={`m-role-${role.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900">
                        {role.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {role.description || 'Sin descripción'}
                      </p>
                    </div>
                    {role.is_owner ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                        Propietario
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600">
                    <span className="rounded-md bg-slate-100 px-2 py-1 font-medium">
                      {role.permissions.length} permisos
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-1 font-medium">
                      {role.member_count} usuarios
                    </span>
                  </div>
                  {canManageRoles ? (
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => openEditRoleEditor(role)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                        <span>Editar permisos</span>
                      </button>
                      {!role.is_owner ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteRole(role)}
                          disabled={busy}
                          aria-label={`Eliminar rol ${role.name}`}
                          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            {/* Desktop Table (>=1024px) */}
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Rol
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Permisos asignados
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Usuarios
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {roles.map((role) => (
                    <tr key={`d-role-${role.id}`} className="hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{role.name}</span>
                          {role.is_owner ? (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                              Protegido · Propietario
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {role.description || 'Sin descripción'}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium">
                          {role.permissions.length} permisos activos
                        </span>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700">
                        {role.member_count}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {canManageRoles ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditRoleEditor(role)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Editar</span>
                            </button>
                            {!role.is_owner ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteRole(role)}
                                disabled={busy}
                                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Eliminar</span>
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Solo lectura</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : null}

      {/* MEMBERS TAB */}
      {activeTab === 'members' ? (
        members.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6 text-slate-400" aria-hidden="true" />}
            title="Sin miembros vinculados (0)"
            description="Los usuarios registrados en tu organización aparecerán aquí para asignarles roles dinámicos."
          />
        ) : (
          <>
            {/* Mobile Cards (<1024px) */}
            <div className="space-y-3 lg:hidden">
              {members.map((member) => (
                <article
                  key={`m-mem-${member.id}`}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold text-slate-900">{member.full_name}</h2>
                      <p className="text-xs text-slate-500">Rol actual: {member.role_name}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        member.is_active
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {member.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  {canManageRoles ? (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-600">
                        Cambiar rol asignado
                        <select
                          value={member.role_id}
                          disabled={busy}
                          onChange={(e) => handleMemberRoleChange(member.id, e.target.value)}
                          className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleMemberToggleActive(member)}
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                      >
                        {member.is_active ? 'Desactivar acceso' : 'Reactivar acceso'}
                      </button>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            {/* Desktop Table (>=1024px) */}
            <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-600">
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Usuario
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Rol dinámico
                    </th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">
                      Estado
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right font-semibold">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {members.map((member) => (
                    <tr key={`d-mem-${member.id}`} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <span className="font-semibold text-slate-900">{member.full_name}</span>
                        {member.is_owner ? (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            Propietario
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5">
                        {canManageRoles ? (
                          <select
                            aria-label={`Rol de ${member.full_name}`}
                            value={member.role_id}
                            disabled={busy}
                            onChange={(e) => handleMemberRoleChange(member.id, e.target.value)}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-700">{member.role_name}</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            member.is_active
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {member.is_active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {canManageRoles ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleMemberToggleActive(member)}
                            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            {member.is_active ? 'Desactivar' : 'Reactivar'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Solo lectura</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : null}
    </div>
  );
}
