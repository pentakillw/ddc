'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FlaskConical, Mountain, Plus, CheckCircle2, XCircle } from 'lucide-react';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import {
  calculateConcreteCompression,
  calculateSoilCompaction,
} from '@/lib/domain/qc-calculations';
import type {
  ConcreteSpecimenRecord,
  SampleRecord,
  SoilTestRecord,
} from '@/lib/domain/types';

interface TestsClientProps {
  initialConcrete: ConcreteSpecimenRecord[];
  initialSoil: SoilTestRecord[];
  samples: SampleRecord[];
}

export function TestsClient({
  initialConcrete,
  initialSoil,
  samples,
}: TestsClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'concrete' | 'soil'>('concrete');
  const [concreteRows, setConcreteRows] = useState(initialConcrete);
  const [soilRows, setSoilRows] = useState(initialSoil);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  useEffect(() => {
    setConcreteRows(initialConcrete);
  }, [initialConcrete]);

  useEffect(() => {
    setSoilRows(initialSoil);
  }, [initialSoil]);

  const concreteSamples = useMemo(
    () => samples.filter((s) => s.status !== 'certified' && s.type !== 'soil'),
    [samples]
  );
  const soilSamples = useMemo(
    () => samples.filter((s) => s.status !== 'certified' && s.type !== 'concrete'),
    [samples]
  );

  // Concrete form state
  const [cSampleId, setCSampleId] = useState(concreteSamples[0]?.id ?? '');
  const [specimenCode, setSpecimenCode] = useState('');
  const [ageDays, setAgeDays] = useState('28');
  const [diameterCm, setDiameterCm] = useState('15');
  const [targetFc, setTargetFc] = useState('250');
  const [loadKn, setLoadKn] = useState('');

  // Soil form state
  const [sSampleId, setSSampleId] = useState(soilSamples[0]?.id ?? '');
  const [layerName, setLayerName] = useState('');
  const [stationChainage, setStationChainage] = useState('');
  const [pvsmLab, setPvsmLab] = useState('1950');
  const [fieldPvs, setFieldPvs] = useState('');
  const [minCompaction, setMinCompaction] = useState('95');
  const [fieldMoisture, setFieldMoisture] = useState('');

  const concretePreview = useMemo(() => {
    const load = Number(loadKn);
    const d = Number(diameterCm);
    const tFc = Number(targetFc);
    const age = Number(ageDays);
    if (!loadKn || Number.isNaN(load) || d <= 0 || tFc <= 0) return null;
    try {
      return calculateConcreteCompression({
        loadKn: load,
        diameterCm: d,
        targetFcKgCm2: tFc,
        ageDays: age,
      });
    } catch {
      return null;
    }
  }, [loadKn, diameterCm, targetFc, ageDays]);

  const soilPreview = useMemo(() => {
    const lab = Number(pvsmLab);
    const field = Number(fieldPvs);
    const minC = Number(minCompaction);
    if (!fieldPvs || lab <= 0 || field <= 0) return null;
    try {
      return calculateSoilCompaction({
        pvsmLabKgM3: lab,
        fieldPvsKgM3: field,
        minCompactionPct: minC,
      });
    } catch {
      return null;
    }
  }, [pvsmLab, fieldPvs, minCompaction]);

  async function submitConcrete(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/tests/concrete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sample_id: cSampleId,
          specimen_code: specimenCode,
          age_days: Number(ageDays),
          diameter_cm: Number(diameterCm),
          target_fc_kg_cm2: Number(targetFc),
          load_kn: Number(loadKn),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al guardar ensayo de concreto.' });
      } else {
        setConcreteRows((prev) => [json.data, ...prev.filter((r) => r.id !== json.data.id)]);
        setFeedback({
          type: 'success',
          message: json.auto_rnc
            ? `Ensayo guardado (NO CUMPLE). Se abrió automáticamente la RNC ${json.auto_rnc.code}.`
            : `Ensayo ${specimenCode} registrado correctamente.`,
        });
        setSpecimenCode('');
        setLoadKn('');
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al guardar ensayo.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function submitSoil(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/tests/soil', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sample_id: sSampleId,
          layer_name: layerName,
          station_chainage: stationChainage || null,
          pvsm_lab_kg_m3: Number(pvsmLab),
          field_pvs_kg_m3: Number(fieldPvs),
          min_compaction_pct: Number(minCompaction),
          field_moisture_pct: fieldMoisture ? Number(fieldMoisture) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al guardar cala de terracerías.' });
      } else {
        setSoilRows((prev) => [json.data, ...prev]);
        setFeedback({
          type: 'success',
          message: json.auto_rnc
            ? `Ensayo guardado (NO CUMPLE). Se abrió automáticamente la RNC ${json.auto_rnc.code}.`
            : `Ensayo de terracerías en ${layerName} registrado correctamente.`,
        });
        setLayerName('');
        setFieldPvs('');
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al guardar ensayo.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
          MÓDULOS M3 &amp; M4 · LABORATORIO DE MATERIALES
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
          Ensayos de Concreto y Terracerías
        </h1>
      </div>

      {/* Accessible Tabs */}
      <div role="tablist" aria-label="Familias de ensayos" className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'concrete'}
          onClick={() => setActiveTab('concrete')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
            activeTab === 'concrete'
              ? 'bg-orange-600 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          <span>Concreto Hidráulico ({concreteRows.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'soil'}
          onClick={() => setActiveTab('soil')}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
            activeTab === 'soil'
              ? 'bg-orange-600 text-white'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Mountain className="h-4 w-4" aria-hidden="true" />
          <span>Terracerías y Suelos ({soilRows.length})</span>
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

      {activeTab === 'concrete' ? (
        <div className="space-y-6">
          {/* Concrete Capture Form */}
          <form
            onSubmit={submitConcrete}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Captura de Ruptura a Compresión (f_c = P / A)
              </h2>
              <span className="text-xs font-mono text-slate-500">1 kN = 101.97 kgf</span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="c-sample" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Muestreo Asociado *
                </label>
                <select
                  id="c-sample"
                  required
                  value={cSampleId}
                  onChange={(e) => setCSampleId(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Selecciona muestreo</option>
                  {concreteSamples.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.folio} — {s.element_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="c-code" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Código Espécimen / Cilindro *
                </label>
                <input
                  id="c-code"
                  type="text"
                  required
                  value={specimenCode}
                  onChange={(e) => setSpecimenCode(e.target.value)}
                  placeholder="Ej. CIL-01-28D"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="c-age" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Edad de Ruptura (días) *
                </label>
                <select
                  id="c-age"
                  value={ageDays}
                  onChange={(e) => setAgeDays(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="7">7 días (ref. ≥70%)</option>
                  <option value="14">14 días (ref. ≥85%)</option>
                  <option value="28">28 días (criterio ≥100%)</option>
                  <option value="56">56 días (criterio ≥100%)</option>
                </select>
              </div>
              <div>
                <label htmlFor="c-diam" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Diámetro (cm)
                </label>
                <input
                  id="c-diam"
                  type="number"
                  step="0.1"
                  value={diameterCm}
                  onChange={(e) => setDiameterCm(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="c-target" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  f&apos;c Diseño (kg/cm²) *
                </label>
                <input
                  id="c-target"
                  type="number"
                  required
                  value={targetFc}
                  onChange={(e) => setTargetFc(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="c-load" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Carga Máxima Prensa (kN) *
                </label>
                <input
                  id="c-load"
                  type="number"
                  step="0.01"
                  required
                  value={loadKn}
                  onChange={(e) => setLoadKn(e.target.value)}
                  placeholder="Ej. 465.2"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            {concretePreview && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <div className="space-x-4">
                  <span>
                    Esfuerzo: <strong>{concretePreview.resultFcKgCm2} kg/cm²</strong> ({concretePreview.resultFcMpa} MPa)
                  </span>
                  <span>
                    Alcance: <strong>{concretePreview.resultPctFc}%</strong> (mín. {concretePreview.requiredPctForAge}%)
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    concretePreview.pass ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {concretePreview.pass ? (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                  )}
                  {concretePreview.pass ? 'CUMPLE' : 'NO CUMPLE (Abrirá RNC)'}
                </span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !cSampleId}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Calculando...' : 'Registrar Resultado de Compresión'}</span>
              </button>
            </div>
          </form>

          {/* Concrete Results: Mobile Cards & Desktop Table */}
          {concreteRows.length === 0 ? (
            <EmptyState
              icon={<FlaskConical className="h-6 w-6" />}
              title="0 ensayos de concreto registrados"
              description="Al crear un muestreo de concreto o registrar una ruptura en prensa hidráulica, los especímenes y su % de resistencia aparecerán aquí."
              ctaLabel="Ir a crear muestreo"
              ctaHref="/inspections?new=1"
            />
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {concreteRows.map((row) => (
                  <article key={row.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-bold text-slate-900">{row.specimen_code}</p>
                        <p className="text-xs text-slate-600">
                          Edad: {row.age_days} días · f&apos;c diseño: {row.target_fc_kg_cm2} kg/cm²
                        </p>
                      </div>
                      <StatusBadge
                        label={
                          row.pass === null
                            ? 'Programado'
                            : row.pass
                              ? 'Cumple'
                              : 'No Cumple'
                        }
                        tone={row.pass === null ? 'neutral' : row.pass ? 'success' : 'danger'}
                      />
                    </div>
                    <p className="mt-2 text-sm text-slate-800">
                      {row.result_fc_kg_cm2 !== null
                        ? `${row.result_fc_kg_cm2} kg/cm² (${row.result_pct_fc}%)`
                        : `Ruptura programada: ${row.scheduled_break_date}`}
                    </p>
                  </article>
                ))}
              </div>

              <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">Espécimen</th>
                      <th scope="col" className="px-4 py-3">Edad</th>
                      <th scope="col" className="px-4 py-3">f&apos;c Diseño</th>
                      <th scope="col" className="px-4 py-3">Carga (kN)</th>
                      <th scope="col" className="px-4 py-3">f_c Real</th>
                      <th scope="col" className="px-4 py-3 text-right">Dictamen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {concreteRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">{row.specimen_code}</td>
                        <td className="px-4 py-3">{row.age_days} días</td>
                        <td className="px-4 py-3">{row.target_fc_kg_cm2} kg/cm²</td>
                        <td className="px-4 py-3">{row.load_kn ?? '—'}</td>
                        <td className="px-4 py-3">
                          {row.result_fc_kg_cm2 !== null
                            ? `${row.result_fc_kg_cm2} kg/cm² (${row.result_pct_fc}%)`
                            : `Prog: ${row.scheduled_break_date}`}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <StatusBadge
                            label={
                              row.pass === null ? 'Programado' : row.pass ? 'Cumple' : 'No Cumple'
                            }
                            tone={row.pass === null ? 'neutral' : row.pass ? 'success' : 'danger'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Soil Compaction Form */}
          <form
            onSubmit={submitSoil}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Captura de Compactación en Campo (% GC = PVS_campo / PVSM_lab × 100)
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label htmlFor="s-sample" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Muestreo Asociado *
                </label>
                <select
                  id="s-sample"
                  required
                  value={sSampleId}
                  onChange={(e) => setSSampleId(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">Selecciona muestreo</option>
                  {soilSamples.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.folio} — {s.element_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="s-layer" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Capa / Elemento *
                </label>
                <input
                  id="s-layer"
                  type="text"
                  required
                  value={layerName}
                  onChange={(e) => setLayerName(e.target.value)}
                  placeholder="Ej. Subbase hidráulica capa 1"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-station" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Cadenamiento / Tramo
                </label>
                <input
                  id="s-station"
                  type="text"
                  value={stationChainage}
                  onChange={(e) => setStationChainage(e.target.value)}
                  placeholder="Ej. 0+120 a 0+160"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-pvsm" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  PVSM Laboratorio Proctor (kg/m³) *
                </label>
                <input
                  id="s-pvsm"
                  type="number"
                  step="0.1"
                  required
                  value={pvsmLab}
                  onChange={(e) => setPvsmLab(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-pvs" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  PVS Seco Campo (kg/m³) *
                </label>
                <input
                  id="s-pvs"
                  type="number"
                  step="0.1"
                  required
                  value={fieldPvs}
                  onChange={(e) => setFieldPvs(e.target.value)}
                  placeholder="Ej. 1885"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-min" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  % GC Mínimo Especificación *
                </label>
                <input
                  id="s-min"
                  type="number"
                  step="0.5"
                  required
                  value={minCompaction}
                  onChange={(e) => setMinCompaction(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-moist" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Humedad en Campo (%)
                </label>
                <input
                  id="s-moist"
                  type="number"
                  step="0.1"
                  value={fieldMoisture}
                  onChange={(e) => setFieldMoisture(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            {soilPreview && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                <span>
                  Grado de Compactación calculado: <strong>{soilPreview.compactionPct}%</strong> (mín.{' '}
                  {soilPreview.minCompactionPct}%)
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-bold ${
                    soilPreview.pass ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {soilPreview.pass ? 'CUMPLE' : 'NO CUMPLE (Abrirá RNC)'}
                </span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !sSampleId}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{submitting ? 'Guardando...' : 'Registrar Ensayo de Terracerías'}</span>
              </button>
            </div>
          </form>

          {soilRows.length === 0 ? (
            <EmptyState
              icon={<Mountain className="h-6 w-6" />}
              title="0 ensayos de terracerías registrados"
              description="Registra tus pruebas Proctor y calas de compactación en campo para evaluar automáticamente el % GC."
              ctaLabel="Crear muestreo de terracerías"
              ctaHref="/inspections?new=1"
            />
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {soilRows.map((row) => (
                  <article key={row.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{row.layer_name}</p>
                        <p className="text-xs text-slate-600">
                          {row.station_chainage || 'Sin cadenamiento'} · PVSM {row.pvsm_lab_kg_m3} kg/m³
                        </p>
                      </div>
                      <StatusBadge
                        label={row.pass ? 'Cumple' : 'No Cumple'}
                        tone={row.pass ? 'success' : 'danger'}
                      />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-800">
                      Compactación: {row.compaction_pct}% (mín. {row.min_compaction_pct}%)
                    </p>
                  </article>
                ))}
              </div>

              <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">Capa / Tramo</th>
                      <th scope="col" className="px-4 py-3">PVSM Lab</th>
                      <th scope="col" className="px-4 py-3">PVS Campo</th>
                      <th scope="col" className="px-4 py-3">% GC</th>
                      <th scope="col" className="px-4 py-3 text-right">Dictamen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {soilRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{row.layer_name}</p>
                          <p className="text-xs text-slate-600">{row.station_chainage || '—'}</p>
                        </td>
                        <td className="px-4 py-3">{row.pvsm_lab_kg_m3} kg/m³</td>
                        <td className="px-4 py-3">{row.field_pvs_kg_m3} kg/m³</td>
                        <td className="px-4 py-3 font-semibold">
                          {row.compaction_pct}% (≥{row.min_compaction_pct}%)
                        </td>
                        <td className="px-4 py-3 text-right">
                          <StatusBadge
                            label={row.pass ? 'Cumple' : 'No Cumple'}
                            tone={row.pass ? 'success' : 'danger'}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
