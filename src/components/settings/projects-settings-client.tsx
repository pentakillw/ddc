'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, MapPin, Users, Plus } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { ROLE_LABELS } from '@/lib/domain/qc-calculations';
import type {
  ProjectFrontRecord,
  ProjectRecord,
  UserProfile,
} from '@/lib/domain/types';

interface ProjectsSettingsClientProps {
  initialProjects: ProjectRecord[];
  initialFronts: ProjectFrontRecord[];
  profiles: UserProfile[];
}

export function ProjectsSettingsClient({
  initialProjects,
  initialFronts,
  profiles,
}: ProjectsSettingsClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [fronts, setFronts] = useState(initialFronts);

  useEffect(() => {
    setProjects(initialProjects);
  }, [initialProjects]);

  useEffect(() => {
    setFronts(initialFronts);
  }, [initialFronts]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Project form
  const [pCode, setPCode] = useState('');
  const [pClient, setPClient] = useState('');
  const [pName, setPName] = useState('');
  const [pLocation, setPLocation] = useState('');
  const [pFc, setPFc] = useState('250');
  const [pCompaction, setPCompaction] = useState('95');

  // Front form
  const [fProjectId, setFProjectId] = useState(initialProjects[0]?.id ?? '');
  const [fCode, setFCode] = useState('');
  const [fName, setFName] = useState('');
  const [fSector, setFSector] = useState('');
  const [fResponsible, setFResponsible] = useState('');

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'project',
          code: pCode,
          client_name: pClient,
          name: pName,
          location: pLocation,
          target_fc_kg_cm2: Number(pFc),
          min_compaction_pct: Number(pCompaction),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al registrar proyecto.' });
      } else {
        setProjects((prev) => [json.data, ...prev]);
        setFProjectId(json.data.id);
        setPCode('');
        setPClient('');
        setPName('');
        setPLocation('');
        setFeedback({ type: 'success', message: `Proyecto ${json.data.name} registrado.` });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al crear proyecto.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateFront(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'front',
          project_id: fProjectId,
          code: fCode,
          name: fName,
          sector: fSector || null,
          responsible_name: fResponsible || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al registrar frente.' });
      } else {
        setFronts((prev) => [json.data, ...prev]);
        setFCode('');
        setFName('');
        setFSector('');
        setFResponsible('');
        setFeedback({ type: 'success', message: `Frente ${json.data.name} registrado.` });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al crear frente.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
          MÓDULO M1 · CONFIGURACIÓN MULTI-TENANT
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
          Proyectos, Frentes de Obra y Roles
        </h1>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {/* Forms Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* New Project */}
        <form
          onSubmit={handleCreateProject}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-orange-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">Alta de Proyecto / Obra</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="p-code" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Código *
              </label>
              <input
                id="p-code"
                required
                value={pCode}
                onChange={(e) => setPCode(e.target.value)}
                placeholder="Ej. OBRA-001"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-client" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Cliente / Constructora *
              </label>
              <input
                id="p-client"
                required
                value={pClient}
                onChange={(e) => setPClient(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="p-name" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Nombre de la Obra *
              </label>
              <input
                id="p-name"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="p-loc" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Ubicación *
              </label>
              <input
                id="p-loc"
                required
                value={pLocation}
                onChange={(e) => setPLocation(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-fc" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                f&apos;c Diseño Base (kg/cm²)
              </label>
              <input
                id="p-fc"
                type="number"
                value={pFc}
                onChange={(e) => setPFc(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-gc" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                % Compactación Mín.
              </label>
              <input
                id="p-gc"
                type="number"
                value={pCompaction}
                onChange={(e) => setPCompaction(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Registrar Proyecto</span>
          </button>
        </form>

        {/* New Work Front */}
        <form
          onSubmit={handleCreateFront}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-orange-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">Alta de Frente de Obra</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="f-project" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Proyecto *
              </label>
              <select
                id="f-project"
                required
                value={fProjectId}
                onChange={(e) => setFProjectId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Selecciona un proyecto</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="f-code" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Código Frente *
              </label>
              <input
                id="f-code"
                required
                value={fCode}
                onChange={(e) => setFCode(e.target.value)}
                placeholder="Ej. F-01"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="f-name" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Nombre del Frente *
              </label>
              <input
                id="f-name"
                required
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="f-sector" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Sector / Tramo
              </label>
              <input
                id="f-sector"
                value={fSector}
                onChange={(e) => setFSector(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="f-resp" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Responsable de Frente
              </label>
              <input
                id="f-resp"
                value={fResponsible}
                onChange={(e) => setFResponsible(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting || !fProjectId}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Registrar Frente</span>
          </button>
        </form>
      </div>

      {/* Registered Projects & Users */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-lg font-bold text-slate-900">
            Proyectos Registrados ({projects.length}) · Frentes ({fronts.length})
          </h2>
          {projects.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="0 proyectos registrados"
              description="Registra tu primera obra real usando el formulario superior para habilitar frentes, muestreos y certificados."
            />
          ) : (
            <div className="space-y-2.5">
              {projects.map((p) => {
                const projectFronts = fronts.filter((f) => f.project_id === p.id);
                return (
                  <div key={p.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        <span className="font-mono text-orange-600">{p.code}</span> · {p.name}
                      </p>
                      <p className="text-xs text-slate-600">
                        Cliente: {p.client_name} · {p.location} · f&apos;c {p.target_fc_kg_cm2} kg/cm² · GC ≥{p.min_compaction_pct}%
                      </p>
                    </div>
                    {projectFronts.length > 0 && (
                      <div className="border-t border-slate-200 pt-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Frentes de Obra ({projectFronts.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {projectFronts.map((f) => (
                            <span
                              key={f.id}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700"
                            >
                              <span className="font-mono font-semibold text-orange-700">{f.code}</span>
                              <span>{f.name}</span>
                              {f.sector ? <span className="text-slate-400">({f.sector})</span> : null}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-orange-600" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">
              Usuarios y Roles del Tenant ({profiles.length})
            </h2>
          </div>
          {profiles.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="0 usuarios vinculados en sesión"
              description="Los usuarios se crean mediante Supabase Auth y se asocian a un tenant en la tabla public.profiles con su rol RBAC (admin, field_tech, lab_tech, technical_manager, client_viewer)."
            />
          ) : (
            <div className="space-y-2.5">
              {profiles.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">{user.full_name}</p>
                    <p className="text-xs text-slate-600">{ROLE_LABELS[user.role]}</p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      user.is_active
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {user.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
