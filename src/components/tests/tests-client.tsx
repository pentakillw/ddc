'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FlaskConical,
  Mountain,
  Plus,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  SlidersHorizontal,
} from 'lucide-react';
import { StatusBadge } from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DdcLocationMap } from '@/components/maps/DdcLocationMap';
import { SmartLocationButton } from '@/components/maps/SmartLocationButton';
import { EvidenceCaptureField } from '@/components/evidence/EvidenceCaptureField';
import { hasValidCoordinates, type CapturedLocation } from '@/lib/geo';
import {
  CRITERIA_SOURCE_LABEL,
  LEGAL_DISCLAIMER_TEXT,
  PRELIMINARY_VERDICT_LABELS,
  evaluateConcreteTest,
  evaluateSoilTest,
  resolveConcreteCriteria,
  resolveSoilCriteria,
  type ConcreteCriteriaConfig,
  type DensityUnit,
  type ForceUnit,
  type LengthUnit,
  type ProjectStandardRecord,
  type SoilCriteriaConfig,
  type StressUnit,
} from '@/lib/qc-engine';
import type {
  ConcreteSpecimenRecord,
  ProjectFrontRecord,
  ProjectRecord,
  SampleRecord,
  SoilTestRecord,
} from '@/lib/domain/types';

interface TestsClientProps {
  initialConcrete: ConcreteSpecimenRecord[];
  initialSoil: SoilTestRecord[];
  samples: SampleRecord[];
  projects?: ProjectRecord[];
  fronts?: ProjectFrontRecord[];
  projectStandards?: ProjectStandardRecord[];
}

export function TestsClient({
  initialConcrete,
  initialSoil,
  samples,
  projects = [],
  fronts = [],
  projectStandards = [],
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
  const [diameterUnit, setDiameterUnit] = useState<LengthUnit>('cm');
  const [targetFc, setTargetFc] = useState('250');
  const [targetFcUnit, setTargetFcUnit] = useState<StressUnit>('kg/cm2');
  const [loadKn, setLoadKn] = useState('');
  const [loadUnit, setLoadUnit] = useState<ForceUnit>('kN');

  // Soil form state
  const [sSampleId, setSSampleId] = useState(soilSamples[0]?.id ?? '');
  const [layerName, setLayerName] = useState('');
  const [stationChainage, setStationChainage] = useState('');
  const [densityUnit, setDensityUnit] = useState<DensityUnit>('kg/m3');
  const [pvsmLab, setPvsmLab] = useState('1950');
  const [fieldPvs, setFieldPvs] = useState('');
  const [minCompaction, setMinCompaction] = useState('95');
  const [optimalMoisture, setOptimalMoisture] = useState('');
  const [fieldMoisture, setFieldMoisture] = useState('');
  const [testGeo, setTestGeo] = useState<CapturedLocation>({
    lat: null,
    lng: null,
    accuracy_m: null,
    location_source: 'project_default',
  });
  const [selectedTestId, setSelectedTestId] = useState<string | null>(
    initialConcrete[0]?.id ?? initialSoil[0]?.id ?? null
  );

  // Resolve active project & inherited standard for the selected sample
  const activeSample = useMemo(() => {
    const id = activeTab === 'concrete' ? cSampleId : sSampleId;
    return samples.find((s) => s.id === id) ?? null;
  }, [activeTab, cSampleId, sSampleId, samples]);

  const activeProject = useMemo(() => {
    if (activeSample) {
      return projects.find((p) => p.id === activeSample.project_id) ?? null;
    }
    return projects[0] ?? null;
  }, [activeSample, projects]);

  const activeFront = useMemo(() => {
    if (activeSample?.front_id) {
      return fronts.find((f) => f.id === activeSample.front_id) ?? null;
    }
    return null;
  }, [activeSample, fronts]);

  const activeGeoRef = useMemo(() => {
    if (activeFront && hasValidCoordinates(activeFront.lat, activeFront.lng)) {
      return {
        lat: activeFront.lat as number,
        lng: activeFront.lng as number,
        radius: activeFront.geofence_radius_m ?? activeProject?.geofence_radius_m ?? null,
        label: `Frente ${activeFront.code}: ${activeFront.name}`,
      };
    }
    if (activeProject && hasValidCoordinates(activeProject.lat, activeProject.lng)) {
      return {
        lat: activeProject.lat as number,
        lng: activeProject.lng as number,
        radius: activeProject.geofence_radius_m ?? null,
        label: `Obra ${activeProject.code}: ${activeProject.name}`,
      };
    }
    return { lat: null, lng: null, radius: null, label: null };
  }, [activeFront, activeProject]);

  // Inherit coordinates from active sample -> front -> project when not manually overridden
  useEffect(() => {
    if (testGeo.location_source === 'project_default') {
      const sampleLat = activeSample?.lat ?? activeSample?.gps_lat ?? null;
      const sampleLng = activeSample?.lng ?? activeSample?.gps_lng ?? null;
      const nextLat = hasValidCoordinates(sampleLat, sampleLng) ? sampleLat : activeGeoRef.lat;
      const nextLng = hasValidCoordinates(sampleLat, sampleLng) ? sampleLng : activeGeoRef.lng;
      setTestGeo({
        lat: nextLat,
        lng: nextLng,
        accuracy_m: null,
        location_source: 'project_default',
      });
    }
  }, [
    activeSample?.id,
    activeSample?.lat,
    activeSample?.lng,
    activeSample?.gps_lat,
    activeSample?.gps_lng,
    activeGeoRef.lat,
    activeGeoRef.lng,
    testGeo.location_source,
  ]);

  const activeProjectStandard = useMemo(() => {
    if (!activeProject) return null;
    return (
      projectStandards.find(
        (ps) => ps.project_id === activeProject.id && ps.category === activeTab
      ) ?? null
    );
  }, [activeProject, projectStandards, activeTab]);

  const inheritedConcreteCriteria = useMemo(
    () =>
      resolveConcreteCriteria({
        target_fc_kg_cm2: activeProject?.target_fc_kg_cm2 ?? 250,
        ...(activeProjectStandard?.category === 'concrete'
          ? (activeProjectStandard.criteria_json as Partial<ConcreteCriteriaConfig>)
          : {}),
      }),
    [activeProject, activeProjectStandard]
  );

  const inheritedSoilCriteria = useMemo(
    () =>
      resolveSoilCriteria({
        min_compaction_pct: activeProject?.min_compaction_pct ?? 95,
        ...(activeProjectStandard?.category === 'soil'
          ? (activeProjectStandard.criteria_json as Partial<SoilCriteriaConfig>)
          : {}),
      }),
    [activeProject, activeProjectStandard]
  );

  // Sync inherited project defaults when switching selected sample
  useEffect(() => {
    if (!activeSample) return;
    if (activeTab === 'concrete') {
      setTargetFc(String(inheritedConcreteCriteria.target_fc_kg_cm2));
      setTargetFcUnit('kg/cm2');
      setDiameterCm(String(inheritedConcreteCriteria.nominal_diameter_cm));
      setDiameterUnit('cm');
    } else {
      setMinCompaction(String(inheritedSoilCriteria.min_compaction_pct));
      setPvsmLab(String(inheritedSoilCriteria.gamma_d_max_kg_m3));
      setDensityUnit('kg/m3');
      setOptimalMoisture(
        inheritedSoilCriteria.optimal_moisture_pct !== null
          ? String(inheritedSoilCriteria.optimal_moisture_pct)
          : ''
      );
    }
  }, [activeSample, activeTab, inheritedConcreteCriteria, inheritedSoilCriteria]);

  const concretePreview = useMemo(() => {
    const load = Number(loadKn);
    const d = Number(diameterCm);
    const tFc = Number(targetFc);
    const age = Number(ageDays);
    if (!loadKn || Number.isNaN(load) || d <= 0 || tFc <= 0) return null;
    try {
      return evaluateConcreteTest({
        loadValue: load,
        loadUnit,
        diameterValue: d,
        diameterUnit,
        targetFcValue: tFc,
        targetFcUnit,
        ageDays: age,
        criteria: inheritedConcreteCriteria,
      });
    } catch {
      return null;
    }
  }, [
    loadKn,
    loadUnit,
    diameterCm,
    diameterUnit,
    targetFc,
    targetFcUnit,
    ageDays,
    inheritedConcreteCriteria,
  ]);

  const soilPreview = useMemo(() => {
    const lab = Number(pvsmLab);
    const field = Number(fieldPvs);
    const minC = Number(minCompaction);
    if (!fieldPvs || lab <= 0 || field <= 0) return null;
    try {
      return evaluateSoilTest({
        gammaDMaxValue: lab,
        fieldPvsValue: field,
        densityUnit,
        minCompactionPct: minC,
        optimalMoisturePct: optimalMoisture ? Number(optimalMoisture) : null,
        fieldMoisturePct: fieldMoisture ? Number(fieldMoisture) : null,
        criteria: inheritedSoilCriteria,
      });
    } catch {
      return null;
    }
  }, [
    pvsmLab,
    fieldPvs,
    densityUnit,
    minCompaction,
    optimalMoisture,
    fieldMoisture,
    inheritedSoilCriteria,
  ]);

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
          diameter_unit: diameterUnit,
          target_fc_kg_cm2: Number(targetFc),
          target_fc_unit: targetFcUnit,
          load_kn: Number(loadKn),
          load_unit: loadUnit,
          lat: testGeo.lat,
          lng: testGeo.lng,
          accuracy_m: testGeo.accuracy_m,
          location_source: testGeo.lat !== null ? testGeo.location_source : null,
          geofence_radius_m: activeGeoRef.radius,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al guardar ensayo de concreto.' });
      } else {
        setConcreteRows((prev) => [json.data, ...prev.filter((r) => r.id !== json.data.id)]);
        setSelectedTestId(json.data.id);
        setFeedback({
          type: 'success',
          message: json.requires_human_review
            ? `Ensayo ${specimenCode} registrado con snapshot inmutable. Marcado para revisión humana (${PRELIMINARY_VERDICT_LABELS[json.calculation.preliminary_verdict as keyof typeof PRELIMINARY_VERDICT_LABELS] ?? 'Revisión'}).`
            : `Ensayo ${specimenCode} registrado correctamente con snapshot inmutable.`,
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
          density_unit: densityUnit,
          min_compaction_pct: Number(minCompaction),
          optimal_moisture_pct: optimalMoisture ? Number(optimalMoisture) : null,
          field_moisture_pct: fieldMoisture ? Number(fieldMoisture) : null,
          lat: testGeo.lat,
          lng: testGeo.lng,
          accuracy_m: testGeo.accuracy_m,
          location_source: testGeo.lat !== null ? testGeo.location_source : null,
          geofence_radius_m: activeGeoRef.radius,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al guardar cala de terracerías.' });
      } else {
        setSoilRows((prev) => [json.data, ...prev]);
        setSelectedTestId(json.data.id);
        setFeedback({
          type: 'success',
          message: json.requires_human_review
            ? `Ensayo en ${layerName} registrado con snapshot inmutable. Marcado para revisión humana y posible RNC.`
            : `Ensayo de terracerías en ${layerName} registrado correctamente con snapshot inmutable.`,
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
            MÓDULOS M3 &amp; M4 · LABORATORIO DE MATERIALES
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Ensayos de Concreto y Terracerías
          </h1>
        </div>
        <Link
          href="/settings/projects#criterios-proyecto"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <SlidersHorizontal className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <span>Editar criterios del proyecto</span>
        </Link>
      </div>

      {/* Active Standard & Inherited Project Parameters Banner */}
      <section
        aria-label="Norma activa y criterios heredados del proyecto"
        className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-amber-900 px-2.5 py-0.5 font-mono font-bold text-amber-100">
              {activeProjectStandard?.standard_code ??
                (activeTab === 'concrete' ? 'CUSTOM-CONCRETE' : 'CUSTOM-SOIL')}
              {activeProjectStandard?.edition_year ? ` (${activeProjectStandard.edition_year})` : ''}
            </span>
            <span className="rounded-full border border-amber-300 bg-white px-2.5 py-0.5 font-semibold text-amber-950">
              {activeProjectStandard?.region ?? 'MX'} ·{' '}
              {activeProjectStandard?.unit_system === 'imperial' ? 'Imperial' : 'Métrico'}
            </span>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-700 border border-slate-200">
              {CRITERIA_SOURCE_LABEL}
            </span>
          </div>
          {activeProject && (
            <span className="text-xs font-semibold text-slate-700">
              Proyecto: <span className="font-mono text-orange-700">{activeProject.code}</span> · {activeProject.name}
            </span>
          )}
        </div>

        <p className="text-xs text-slate-700">
          {activeTab === 'concrete' ? (
            <>
              Parámetros heredados: <strong>f&apos;c {inheritedConcreteCriteria.target_fc_kg_cm2} kg/cm²</strong> ·
              Ø nominal <strong>{inheritedConcreteCriteria.nominal_diameter_cm} cm</strong> · Umbrales:{' '}
              7d ≥{inheritedConcreteCriteria.age_thresholds_pct['7'] ?? 70}% ·
              14d ≥{inheritedConcreteCriteria.age_thresholds_pct['14'] ?? 85}% ·
              28d ≥{inheritedConcreteCriteria.age_thresholds_pct['28'] ?? 100}%
              {activeProjectStandard?.custom_reference_label
                ? ` · Ref: ${activeProjectStandard.custom_reference_label}`
                : ''}
            </>
          ) : (
            <>
              Parámetros heredados: <strong>GC ≥{inheritedSoilCriteria.min_compaction_pct}%</strong> ·
              PVSM ref <strong>{inheritedSoilCriteria.gamma_d_max_kg_m3} kg/m³</strong>
              {inheritedSoilCriteria.optimal_moisture_pct !== null
                ? ` · Humedad óptima ${inheritedSoilCriteria.optimal_moisture_pct}% (±${inheritedSoilCriteria.moisture_tolerance_pct}%)`
                : ''}
              {activeProjectStandard?.custom_reference_label
                ? ` · Ref: ${activeProjectStandard.custom_reference_label}`
                : ''}
            </>
          )}
        </p>
        <p className="text-[11px] text-slate-600">{LEGAL_DISCLAIMER_TEXT}</p>
      </section>

      {/* Accessible Tabs */}
      <div role="tablist" aria-label="Familias de ensayos" className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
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

      {/* Active Front Map & Smart GPS Capture for Tests */}
      <section
        aria-label="Mapa del frente activo y ubicación del ensayo"
        className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm grid grid-cols-1 gap-4 lg:grid-cols-12"
      >
        <div className="lg:col-span-5 space-y-2.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Ubicación del Punto de Ensayo / Prueba
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Hereda coordenadas del muestreo o frente activo si no capturas GPS. Puedes mover el pin al punto exacto de la prueba.
            </p>
          </div>
          <SmartLocationButton
            value={testGeo}
            onChange={setTestGeo}
            referenceLat={activeGeoRef.lat}
            referenceLng={activeGeoRef.lng}
            geofenceRadiusM={activeGeoRef.radius}
            compact
          />
        </div>
        <div className="lg:col-span-7">
          <DdcLocationMap
            lat={testGeo.lat}
            lng={testGeo.lng}
            referenceLat={activeGeoRef.lat}
            referenceLng={activeGeoRef.lng}
            referenceLabel={activeGeoRef.label}
            geofenceRadiusM={activeGeoRef.radius}
            heightClassName="h-56 lg:h-60"
            ariaLabel="Mapa interactivo del punto de ensayo"
            onLocationChange={(next) =>
              setTestGeo((prev) => ({
                ...prev,
                lat: next.lat,
                lng: next.lng,
                location_source: next.location_source,
              }))
            }
          />
        </div>
      </section>

      {activeTab === 'concrete' ? (
        <div className="space-y-6">
          {/* Concrete Capture Form */}
          <form
            onSubmit={submitConcrete}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Captura de Ruptura a Compresión (f_c = P / A)
              </h2>
              <span className="text-xs font-mono text-slate-500">
                Métrico / Imperial · Snapshot inmutable
              </span>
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
                  <option value="7">7 días (ref. ≥{inheritedConcreteCriteria.age_thresholds_pct['7'] ?? 70}%)</option>
                  <option value="14">14 días (ref. ≥{inheritedConcreteCriteria.age_thresholds_pct['14'] ?? 85}%)</option>
                  <option value="28">28 días (criterio ≥{inheritedConcreteCriteria.age_thresholds_pct['28'] ?? 100}%)</option>
                  <option value="56">56 días (criterio ≥{inheritedConcreteCriteria.age_thresholds_pct['56'] ?? 100}%)</option>
                </select>
              </div>
              <div>
                <label htmlFor="c-diam" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Diámetro ({diameterUnit})
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="c-diam"
                    type="number"
                    step="0.01"
                    value={diameterCm}
                    onChange={(e) => setDiameterCm(e.target.value)}
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <select
                    aria-label="Unidad de diámetro"
                    value={diameterUnit}
                    onChange={(e) => setDiameterUnit(e.target.value as LengthUnit)}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs font-semibold"
                  >
                    <option value="cm">cm</option>
                    <option value="mm">mm</option>
                    <option value="in">in</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="c-target" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  f&apos;c Diseño ({targetFcUnit === 'kg/cm2' ? 'kg/cm²' : targetFcUnit}) *
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="c-target"
                    type="number"
                    step="0.1"
                    required
                    value={targetFc}
                    onChange={(e) => setTargetFc(e.target.value)}
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <select
                    aria-label="Unidad de f'c diseño"
                    value={targetFcUnit}
                    onChange={(e) => setTargetFcUnit(e.target.value as StressUnit)}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs font-semibold"
                  >
                    <option value="kg/cm2">kg/cm²</option>
                    <option value="MPa">MPa</option>
                    <option value="psi">psi</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="c-load" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Carga Máxima Prensa ({loadUnit}) *
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="c-load"
                    type="number"
                    step="0.01"
                    required
                    value={loadKn}
                    onChange={(e) => setLoadKn(e.target.value)}
                    placeholder="Ej. 465.2"
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <select
                    aria-label="Unidad de carga"
                    value={loadUnit}
                    onChange={(e) => setLoadUnit(e.target.value as ForceUnit)}
                    className="min-h-[44px] rounded-lg border border-slate-300 bg-slate-50 px-2 text-xs font-semibold"
                  >
                    <option value="kN">kN</option>
                    <option value="kgf">kgf</option>
                    <option value="lbf">lbf</option>
                    <option value="kip">kip</option>
                  </select>
                </div>
              </div>
            </div>

            {concretePreview && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Esfuerzo: <strong>{concretePreview.result_fc_kg_cm2} kg/cm²</strong> ({concretePreview.result_fc_mpa} MPa · {concretePreview.result_fc_psi} psi)
                    </span>
                    <span>
                      Alcance: <strong>{concretePreview.result_pct_fc}%</strong> (mín. {concretePreview.required_pct_for_age}%)
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      concretePreview.pass && !concretePreview.requires_human_review
                        ? 'text-emerald-700'
                        : concretePreview.preliminary_verdict === 'OBSERVATION' || concretePreview.preliminary_verdict === 'MANUAL_REVIEW'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {concretePreview.pass ? (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {concretePreview.pass
                        ? 'CUMPLE'
                        : PRELIMINARY_VERDICT_LABELS[concretePreview.preliminary_verdict]}
                    </span>
                  </span>
                </div>

                {concretePreview.requires_human_review && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="font-bold">
                        Revisión humana requerida (no rechaza estructura automáticamente)
                      </p>
                      {concretePreview.review_reasons.map((reason) => (
                        <p key={reason}>{reason}</p>
                      ))}
                    </div>
                  </div>
                )}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                Captura de Compactación en Campo (% GC = PVS_campo / PVSM_lab × 100)
              </h2>
              <select
                aria-label="Unidad de densidad"
                value={densityUnit}
                onChange={(e) => setDensityUnit(e.target.value as DensityUnit)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-slate-50 px-3 text-xs font-semibold"
              >
                <option value="kg/m3">kg/m³ (Métrico)</option>
                <option value="g/cm3">g/cm³ (Métrico)</option>
                <option value="pcf">pcf (Imperial)</option>
              </select>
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
                  PVSM Laboratorio Proctor ({densityUnit}) *
                </label>
                <input
                  id="s-pvsm"
                  type="number"
                  step="0.001"
                  required
                  value={pvsmLab}
                  onChange={(e) => setPvsmLab(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="s-pvs" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  PVS Seco Campo ({densityUnit}) *
                </label>
                <input
                  id="s-pvs"
                  type="number"
                  step="0.001"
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
                <label htmlFor="s-opt-moist" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                  Humedad Óptima Proctor (%)
                </label>
                <input
                  id="s-opt-moist"
                  type="number"
                  step="0.1"
                  value={optimalMoisture}
                  onChange={(e) => setOptimalMoisture(e.target.value)}
                  placeholder="Opcional"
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
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      Grado de Compactación calculado: <strong>{soilPreview.compaction_pct}%</strong> (mín.{' '}
                      {soilPreview.min_compaction_pct}%)
                    </span>
                    <span className="text-xs text-slate-600 self-center">
                      ({soilPreview.field_pvs_g_cm3} g/cm³ · {soilPreview.field_pvs_pcf} pcf)
                    </span>
                    {soilPreview.moisture_deviation_pct !== null && (
                      <span className="text-xs font-semibold text-slate-700 self-center">
                        Δ Humedad: {soilPreview.moisture_deviation_pct > 0 ? '+' : ''}
                        {soilPreview.moisture_deviation_pct}%
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      soilPreview.pass && !soilPreview.requires_human_review
                        ? 'text-emerald-700'
                        : soilPreview.preliminary_verdict === 'OBSERVATION' || soilPreview.preliminary_verdict === 'MANUAL_REVIEW'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {soilPreview.pass
                      ? 'CUMPLE'
                      : PRELIMINARY_VERDICT_LABELS[soilPreview.preliminary_verdict]}
                  </span>
                </div>

                {soilPreview.requires_human_review && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" aria-hidden="true" />
                    <div className="space-y-0.5">
                      <p className="font-bold">
                        Revisión humana requerida (sugiere apertura de RNC sin rechazo automático)
                      </p>
                      {soilPreview.review_reasons.map((reason) => (
                        <p key={reason}>{reason}</p>
                      ))}
                    </div>
                  </div>
                )}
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

      {/* Stamped Photographic Evidence for Active / Selected Test */}
      {(() => {
        const selectedConcrete =
          activeTab === 'concrete'
            ? concreteRows.find((r) => r.id === selectedTestId) ?? concreteRows[0] ?? null
            : null;
        const selectedSoil =
          activeTab === 'soil'
            ? soilRows.find((r) => r.id === selectedTestId) ?? soilRows[0] ?? null
            : null;
        const activeTest = selectedConcrete ?? selectedSoil;
        if (!activeTest) return null;
        const linkedSample = samples.find((s) => s.id === activeTest.sample_id);
        const linkedProject = projects.find((p) => p.id === linkedSample?.project_id) ?? activeProject;
        if (!linkedProject) return null;
        const refCode = selectedConcrete
          ? selectedConcrete.specimen_code
          : `${selectedSoil?.sample_folio ?? 'CALA'}-${selectedSoil?.layer_name ?? 'SUELO'}`;

        return (
          <EvidenceCaptureField
            projectId={linkedProject.id}
            projectName={linkedProject.name}
            frontName={linkedSample?.front_name ?? activeFront?.name ?? null}
            entityType="test"
            entityId={activeTest.id}
            referenceCode={refCode}
            lat={activeTest.lat ?? testGeo.lat}
            lng={activeTest.lng ?? testGeo.lng}
            accuracyM={activeTest.accuracy_m ?? testGeo.accuracy_m}
            locationSource={activeTest.location_source ?? testGeo.location_source}
            disabled={activeTest.sample_status === 'certified'}
          />
        );
      })()}
    </div>
  );
}
