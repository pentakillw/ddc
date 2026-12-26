'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Plus, CheckCircle2, X } from 'lucide-react';
import { StatusBadge, rncSeverityToTone } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import {
  RNC_SEVERITY_LABELS,
  RNC_STATUS_LABELS,
} from '@/lib/domain/qc-calculations';
import type {
  NonConformityRecord,
  ProjectRecord,
  RncSeverity,
  RncStatus,
  SampleRecord,
} from '@/lib/domain/types';

interface RncClientProps {
  initialRncs: NonConformityRecord[];
  projects: ProjectRecord[];
  samples: SampleRecord[];
  initialSelectedId?: string;
}

export function RncClient({ initialRncs, projects, samples, initialSelectedId }: RncClientProps) {
  const router = useRouter();
  const [rncs, setRncs] = useState(initialRncs);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedRnc, setSelectedRnc] = useState<NonConformityRecord | null>(
    (initialSelectedId ? initialRncs.find((r) => r.id === initialSelectedId) : null) ??
      initialRncs[0] ??
      null
  );

  useEffect(() => {
    setRncs(initialRncs);
  }, [initialRncs]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Create form
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [sampleId, setSampleId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<RncSeverity>('high');
  const [assignedTo, setAssignedTo] = useState('');

  const projectSamples = useMemo(
    () => samples.filter((s) => !projectId || s.project_id === projectId),
    [samples, projectId]
  );

  // Closure form
  const [rootCause, setRootCause] = useState(selectedRnc?.root_cause ?? '');
  const [correctiveAction, setCorrectiveAction] = useState(selectedRnc?.corrective_action ?? '');

  function selectRnc(rnc: NonConformityRecord) {
    setSelectedRnc(rnc);
    setRootCause(rnc.root_cause ?? '');
    setCorrectiveAction(rnc.corrective_action ?? '');
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/rnc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          sample_id: sampleId || null,
          title,
          description,
          severity,
          assigned_to: assignedTo || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'No se pudo abrir la RNC.' });
      } else {
        setRncs((prev) => [json.data, ...prev]);
        selectRnc(json.data);
        setShowCreate(false);
        setTitle('');
        setDescription('');
        setFeedback({ type: 'success', message: `No Conformidad ${json.data.code} abierta.` });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al crear RNC.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(rncId: string, nextStatus: RncStatus) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/rnc', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: rncId,
          status: nextStatus,
          root_cause: rootCause || null,
          corrective_action: correctiveAction || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'No se pudo actualizar la RNC.' });
      } else {
        setRncs((prev) => prev.map((r) => (r.id === rncId ? { ...r, ...json.data } : r)));
        setSelectedRnc((prev) => (prev && prev.id === rncId ? { ...prev, ...json.data } : prev));
        setFeedback({
          type: 'success',
          message: `RNC actualizada a "${RNC_STATUS_LABELS[nextStatus]}".`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al actualizar RNC.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
            MÓDULO M5 · GESTIÓN DE INCIDENCIAS
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Reportes de No Conformidad — RNC ({rncs.length})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700"
        >
          {showCreate ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          <span>{showCreate ? 'Cerrar' : 'Abrir RNC'}</span>
        </button>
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

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">Abrir Reporte de No Conformidad</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rnc-project" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Proyecto *
              </label>
              <select
                id="rnc-project"
                required
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setSampleId('');
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Selecciona proyecto</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rnc-sample" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Muestreo / Inspección (Opcional)
              </label>
              <select
                id="rnc-sample"
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Sin muestreo vinculado</option>
                {projectSamples.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.folio} — {s.element_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rnc-title" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Título de la Desviación *
              </label>
              <input
                id="rnc-title"
                type="text"
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rnc-severity" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Severidad *
              </label>
              <select
                id="rnc-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as RncSeverity)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="critical">Crítica</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="rnc-desc" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Descripción Técnica *
              </label>
              <textarea
                id="rnc-desc"
                required
                minLength={5}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rnc-assigned" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Responsable Asignado
              </label>
              <input
                id="rnc-assigned"
                type="text"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 px-4 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !projectId}
              className="min-h-[44px] rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Guardar RNC'}
            </button>
          </div>
        </form>
      )}

      {rncs.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="0 Reportes de No Conformidad"
          description="Cuando un ensayo no cumpla los criterios mínimos o detectes una desviación en campo, se gestionará aquí con causa raíz y cierre trazable."
          ctaLabel="Abrir primera RNC"
          onCtaClick={() => setShowCreate(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-3">
            {/* Mobile Cards */}
            <div className="space-y-3 lg:hidden">
              {rncs.map((rnc) => (
                <button
                  key={rnc.id}
                  type="button"
                  onClick={() => selectRnc(rnc)}
                  className={`w-full text-left rounded-xl border bg-white p-4 shadow-sm transition-colors ${
                    selectedRnc?.id === rnc.id ? 'border-orange-500 ring-1 ring-orange-500/30' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">{rnc.code}</span>
                    <StatusBadge
                      label={RNC_SEVERITY_LABELS[rnc.severity] ?? rnc.severity}
                      tone={rncSeverityToTone(rnc.severity)}
                    />
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{rnc.title}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Estado: {RNC_STATUS_LABELS[rnc.status]}
                  </p>
                </button>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Código / Desviación</th>
                    <th scope="col" className="px-4 py-3">Severidad</th>
                    <th scope="col" className="px-4 py-3 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rncs.map((rnc) => (
                    <tr
                      key={rnc.id}
                      onClick={() => selectRnc(rnc)}
                      className={`cursor-pointer ${
                        selectedRnc?.id === rnc.id ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-mono font-bold text-slate-900">{rnc.code}</p>
                        <p className="text-xs text-slate-600">{rnc.title}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          label={RNC_SEVERITY_LABELS[rnc.severity] ?? rnc.severity}
                          tone={rncSeverityToTone(rnc.severity)}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <StatusBadge
                          label={RNC_STATUS_LABELS[rnc.status]}
                          tone={rnc.status === 'closed' ? 'success' : 'warning'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* RNC Detail & Traceable Closure Panel */}
          <aside className="lg:col-span-5">
            {selectedRnc && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="font-mono text-base font-extrabold text-slate-900">
                      {selectedRnc.code}
                    </p>
                    <p className="text-sm font-semibold text-slate-700">{selectedRnc.title}</p>
                  </div>
                  <StatusBadge
                    label={RNC_STATUS_LABELS[selectedRnc.status]}
                    tone={selectedRnc.status === 'closed' ? 'success' : 'warning'}
                  />
                </div>
                <p className="text-sm text-slate-700">{selectedRnc.description}</p>

                <div className="space-y-3 border-t border-slate-100 pt-3">
                  <div>
                    <label htmlFor="rnc-root-cause" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                      Causa Raíz (Obligatorio para cierre)
                    </label>
                    <textarea
                      id="rnc-root-cause"
                      rows={2}
                      disabled={selectedRnc.status === 'closed'}
                      value={rootCause}
                      onChange={(e) => setRootCause(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="rnc-action" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                      Plan de Acción Correctiva (Obligatorio para cierre)
                    </label>
                    <textarea
                      id="rnc-action"
                      rows={2}
                      disabled={selectedRnc.status === 'closed'}
                      value={correctiveAction}
                      onChange={(e) => setCorrectiveAction(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                    />
                  </div>

                  {selectedRnc.status !== 'closed' && (
                    <div className="flex flex-wrap gap-2">
                      {selectedRnc.status === 'open' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleStatusUpdate(selectedRnc.id, 'in_progress')}
                          className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          Pasar a En Proceso
                        </button>
                      )}
                      {selectedRnc.status !== 'in_review' && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleStatusUpdate(selectedRnc.id, 'in_review')}
                          className="min-h-[44px] rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                        >
                          Enviar a Revisión
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleStatusUpdate(selectedRnc.id, 'closed')}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Cerrar RNC</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
