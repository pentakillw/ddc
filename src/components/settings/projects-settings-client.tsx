'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  MapPin,
  Users,
  Plus,
  SlidersHorizontal,
  CheckSquare,
  ShieldAlert,
  Save,
} from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { DdcLocationMap } from '@/components/maps/DdcLocationMap';
import { SmartLocationButton } from '@/components/maps/SmartLocationButton';
import { formatCoordinates, hasValidCoordinates, type CapturedLocation } from '@/lib/geo';
import { ROLE_LABELS } from '@/lib/domain/qc-calculations';
import {
  CRITERIA_SOURCE_LABEL,
  LEGAL_DISCLAIMER_TEXT,
  kgCm2ToMpa,
  kgCm2ToPsi,
  kgM3ToPcf,
  resolveConcreteCriteria,
  resolveSoilCriteria,
  type ProjectStandardRecord,
  type StandardCatalogRecord,
  type StandardRegion,
  type UnitSystem,
} from '@/lib/qc-engine';
import type {
  ProjectFrontRecord,
  ProjectRecord,
  UserProfile,
} from '@/lib/domain/types';

interface ProjectsSettingsClientProps {
  initialProjects: ProjectRecord[];
  initialFronts: ProjectFrontRecord[];
  profiles: UserProfile[];
  standardsCatalog?: StandardCatalogRecord[];
  initialProjectStandards?: ProjectStandardRecord[];
}

export function ProjectsSettingsClient({
  initialProjects,
  initialFronts,
  profiles,
  standardsCatalog = [],
  initialProjectStandards = [],
}: ProjectsSettingsClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState(initialProjects);
  const [fronts, setFronts] = useState(initialFronts);
  const [projectStandards, setProjectStandards] = useState(initialProjectStandards);

  useEffect(() => {
    setProjects(initialProjects);
  }, [initialProjects]);

  useEffect(() => {
    setFronts(initialFronts);
  }, [initialFronts]);

  useEffect(() => {
    setProjectStandards(initialProjectStandards);
  }, [initialProjectStandards]);

  const [submitting, setSubmitting] = useState(false);
  const [savingCriteria, setSavingCriteria] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Project form
  const [pCode, setPCode] = useState('');
  const [pClient, setPClient] = useState('');
  const [pName, setPName] = useState('');
  const [pLocation, setPLocation] = useState('');
  const [pFc, setPFc] = useState('250');
  const [pCompaction, setPCompaction] = useState('95');
  const [pGeo, setPGeo] = useState<CapturedLocation>({
    lat: null,
    lng: null,
    accuracy_m: null,
    location_source: 'manual_pin',
  });
  const [pGeofenceRadius, setPGeofenceRadius] = useState('');
  const [pZoneRef, setPZoneRef] = useState('');

  // Front form
  const [fProjectId, setFProjectId] = useState(initialProjects[0]?.id ?? '');
  const [fCode, setFCode] = useState('');
  const [fName, setFName] = useState('');
  const [fSector, setFSector] = useState('');
  const [fResponsible, setFResponsible] = useState('');
  const [fGeo, setFGeo] = useState<CapturedLocation>({
    lat: null,
    lng: null,
    accuracy_m: null,
    location_source: 'manual_pin',
  });
  const [fGeofenceRadius, setFGeofenceRadius] = useState('');
  const [fZoneRef, setFZoneRef] = useState('');

  // Base Location & Geofence Editor for existing projects / fronts
  const [geoTargetKind, setGeoTargetKind] = useState<'project' | 'front'>('project');
  const [geoTargetId, setGeoTargetId] = useState(initialProjects[0]?.id ?? '');
  const [editGeo, setEditGeo] = useState<CapturedLocation>({
    lat: initialProjects[0]?.lat ?? null,
    lng: initialProjects[0]?.lng ?? null,
    accuracy_m: initialProjects[0]?.accuracy_m ?? null,
    location_source: initialProjects[0]?.location_source ?? 'manual_pin',
  });
  const [editGeofenceRadius, setEditGeofenceRadius] = useState(
    initialProjects[0]?.geofence_radius_m ? String(initialProjects[0].geofence_radius_m) : ''
  );
  const [editZoneRef, setEditZoneRef] = useState(initialProjects[0]?.zone_reference ?? '');
  const [savingLocation, setSavingLocation] = useState(false);

  // Project Standards Criteria form
  const [cProjectId, setCProjectId] = useState(initialProjects[0]?.id ?? '');
  const [cCategory, setCCategory] = useState<'concrete' | 'soil'>('concrete');
  const [cStandardId, setCStandardId] = useState('');
  const [cRegion, setCRegion] = useState<StandardRegion>('MX');
  const [cUnitSystem, setCUnitSystem] = useState<UnitSystem>('metric');
  const [cEditionYear, setCEditionYear] = useState('');
  const [cCustomLabel, setCCustomLabel] = useState('');

  // Concrete numeric criteria
  const [cTargetFc, setCTargetFc] = useState('250');
  const [cNominalDiam, setCNominalDiam] = useState('15');
  const [cPct7, setCPct7] = useState('70');
  const [cPct14, setCPct14] = useState('85');
  const [cPct28, setCPct28] = useState('100');

  // Soil numeric criteria
  const [sMinCompaction, setSMinCompaction] = useState('95');
  const [sGammaDMax, setSGammaDMax] = useState('1950');
  const [sOptMoisture, setSOptMoisture] = useState('');
  const [sMoistTol, setSMoistTol] = useState('2');

  const filteredCatalog = useMemo(
    () => standardsCatalog.filter((s) => s.category === cCategory),
    [standardsCatalog, cCategory]
  );

  // Load existing criteria when project or category changes
  useEffect(() => {
    if (!cProjectId) return;
    const existing = projectStandards.find(
      (ps) => ps.project_id === cProjectId && ps.category === cCategory
    );
    const proj = projects.find((p) => p.id === cProjectId);

    if (existing) {
      setCStandardId(existing.standard_id ?? '');
      setCRegion(existing.region);
      setCUnitSystem(existing.unit_system);
      setCEditionYear(existing.edition_year ? String(existing.edition_year) : '');
      setCCustomLabel(existing.custom_reference_label ?? '');
      if (cCategory === 'concrete') {
        const cc = resolveConcreteCriteria(existing.criteria_json);
        setCTargetFc(String(cc.target_fc_kg_cm2));
        setCNominalDiam(String(cc.nominal_diameter_cm));
        setCPct7(String(cc.age_thresholds_pct['7'] ?? 70));
        setCPct14(String(cc.age_thresholds_pct['14'] ?? 85));
        setCPct28(String(cc.age_thresholds_pct['28'] ?? 100));
      } else {
        const sc = resolveSoilCriteria(existing.criteria_json);
        setSMinCompaction(String(sc.min_compaction_pct));
        setSGammaDMax(String(sc.gamma_d_max_kg_m3));
        setSOptMoisture(sc.optimal_moisture_pct !== null ? String(sc.optimal_moisture_pct) : '');
        setSMoistTol(String(sc.moisture_tolerance_pct));
      }
    } else {
      setCStandardId('');
      setCRegion('MX');
      setCUnitSystem('metric');
      setCEditionYear('');
      setCCustomLabel('');
      setCTargetFc(String(proj?.target_fc_kg_cm2 ?? 250));
      setCNominalDiam('15');
      setCPct7('70');
      setCPct14('85');
      setCPct28('100');
      setSMinCompaction(String(proj?.min_compaction_pct ?? 95));
      setSGammaDMax('1950');
      setSOptMoisture('');
      setSMoistTol('2');
    }
  }, [cProjectId, cCategory, projectStandards, projects]);

  function handleSelectCatalogStandard(standardId: string) {
    setCStandardId(standardId);
    const match = standardsCatalog.find((s) => s.id === standardId);
    if (match) {
      setCRegion(match.region);
      setCUnitSystem(match.default_unit_system);
      setCEditionYear(match.edition_year ? String(match.edition_year) : '');
    }
  }

  async function handleSaveProjectStandard(e: React.FormEvent) {
    e.preventDefault();
    if (!cProjectId) return;
    setSavingCriteria(true);
    setFeedback(null);

    const criteriaJson =
      cCategory === 'concrete'
        ? {
            target_fc_kg_cm2: Number(cTargetFc),
            geometry: 'cylinder',
            nominal_diameter_cm: Number(cNominalDiam),
            age_thresholds_pct: {
              '3': 50,
              '7': Number(cPct7),
              '14': Number(cPct14),
              '28': Number(cPct28),
              '56': Number(cPct28),
            },
          }
        : {
            min_compaction_pct: Number(sMinCompaction),
            gamma_d_max_kg_m3: Number(sGammaDMax),
            optimal_moisture_pct: sOptMoisture ? Number(sOptMoisture) : null,
            moisture_tolerance_pct: Number(sMoistTol),
          };

    try {
      const res = await fetch(`/api/projects/${cProjectId}/standards`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: cCategory,
          standard_id: cStandardId || null,
          region: cRegion,
          unit_system: cUnitSystem,
          edition_year: cEditionYear ? Number(cEditionYear) : null,
          custom_reference_label: cCustomLabel.trim() || null,
          criteria_json: criteriaJson,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al guardar criterios.' });
      } else {
        setProjectStandards((prev) => [
          json.data,
          ...prev.filter(
            (item) => !(item.project_id === cProjectId && item.category === cCategory)
          ),
        ]);
        setFeedback({
          type: 'success',
          message:
            json.notice ||
            'Criterios guardados (Configurado por la organización). Los certificados ya emitidos no se recalculan.',
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al guardar criterios del proyecto.' });
    } finally {
      setSavingCriteria(false);
    }
  }

  // Sync location editor when target selection changes
  useEffect(() => {
    if (geoTargetKind === 'project') {
      const target = projects.find((p) => p.id === geoTargetId) ?? projects[0];
      if (!target) return;
      if (target.id !== geoTargetId) setGeoTargetId(target.id);
      setEditGeo({
        lat: target.lat ?? null,
        lng: target.lng ?? null,
        accuracy_m: target.accuracy_m ?? null,
        location_source: target.location_source ?? 'manual_pin',
      });
      setEditGeofenceRadius(target.geofence_radius_m ? String(target.geofence_radius_m) : '');
      setEditZoneRef(target.zone_reference ?? '');
    } else {
      const target = fronts.find((f) => f.id === geoTargetId) ?? fronts[0];
      if (!target) return;
      if (target.id !== geoTargetId) setGeoTargetId(target.id);
      setEditGeo({
        lat: target.lat ?? null,
        lng: target.lng ?? null,
        accuracy_m: target.accuracy_m ?? null,
        location_source: target.location_source ?? 'manual_pin',
      });
      setEditGeofenceRadius(target.geofence_radius_m ? String(target.geofence_radius_m) : '');
      setEditZoneRef(target.zone_reference ?? '');
    }
  }, [geoTargetKind, geoTargetId, projects, fronts]);

  async function handleSaveBaseLocation(e: React.FormEvent) {
    e.preventDefault();
    if (!geoTargetId) return;
    setSavingLocation(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: geoTargetKind,
          id: geoTargetId,
          lat: editGeo.lat,
          lng: editGeo.lng,
          accuracy_m: editGeo.accuracy_m,
          location_source: editGeo.location_source,
          geofence_radius_m: editGeofenceRadius ? Number(editGeofenceRadius) : null,
          zone_reference: editZoneRef.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al guardar ubicación base.' });
      } else {
        if (geoTargetKind === 'project') {
          setProjects((prev) =>
            prev.map((p) => (p.id === geoTargetId ? { ...p, ...json.data } : p))
          );
        } else {
          setFronts((prev) =>
            prev.map((f) => (f.id === geoTargetId ? { ...f, ...json.data } : f))
          );
        }
        setFeedback({
          type: 'success',
          message: `Ubicación base y geocerca guardadas correctamente (${formatCoordinates(editGeo.lat, editGeo.lng)}).`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al guardar ubicación base.' });
    } finally {
      setSavingLocation(false);
    }
  }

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
          lat: pGeo.lat,
          lng: pGeo.lng,
          accuracy_m: pGeo.accuracy_m,
          location_source: pGeo.lat !== null ? pGeo.location_source : null,
          geofence_radius_m: pGeofenceRadius ? Number(pGeofenceRadius) : null,
          zone_reference: pZoneRef.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Error al registrar proyecto.' });
      } else {
        setProjects((prev) => [json.data, ...prev]);
        setFProjectId(json.data.id);
        setCProjectId(json.data.id);
        setPCode('');
        setPClient('');
        setPName('');
        setPLocation('');
        setPGeo({ lat: null, lng: null, accuracy_m: null, location_source: 'manual_pin' });
        setPGeofenceRadius('');
        setPZoneRef('');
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
          lat: fGeo.lat,
          lng: fGeo.lng,
          accuracy_m: fGeo.accuracy_m,
          location_source: fGeo.lat !== null ? fGeo.location_source : null,
          geofence_radius_m: fGeofenceRadius ? Number(fGeofenceRadius) : null,
          zone_reference: fZoneRef.trim() || null,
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
        setFGeo({ lat: null, lng: null, accuracy_m: null, location_source: 'manual_pin' });
        setFGeofenceRadius('');
        setFZoneRef('');
        setFeedback({ type: 'success', message: `Frente ${json.data.name} registrado.` });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al crear frente.' });
    } finally {
      setSubmitting(false);
    }
  }

  const targetFcNum = Number(cTargetFc) || 250;
  const gammaNum = Number(sGammaDMax) || 1950;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
          MÓDULO M1 · CONFIGURACIÓN MULTI-TENANT
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
          Proyectos, Frentes de Obra y Criterios Paramétricos
        </h1>
      </div>

      {/* Onboarding Checklist Panel */}
      <section
        aria-label="Guía de configuración de proyecto"
        className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/80 to-white p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <CheckSquare className="h-5 w-5 shrink-0 text-orange-600 mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                ¿Qué necesitas para configurar tu proyecto?
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Prepara estos 4 datos de tu contrato de obra para que los ensayos hereden tus
                criterios automáticamente (<strong className="text-slate-800">{CRITERIA_SOURCE_LABEL}</strong>).
              </p>
            </div>
          </div>
          <a
            href="#criterios-proyecto"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Editar criterios del proyecto</span>
          </a>
        </div>

        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <li className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="font-bold text-slate-900">1. Región y unidades</p>
            <p className="mt-1 text-slate-600">
              Elige referencia <code className="font-mono">MX</code>, <code className="font-mono">US</code> o{' '}
              <code className="font-mono">BOTH</code> y sistema Métrico o Imperial.
            </p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="font-bold text-slate-900">2. Código y edición de contrato</p>
            <p className="mt-1 text-slate-600">
              Selecciona el código de referencia ligera, año de edición y etiqueta contractual.
            </p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="font-bold text-slate-900">3. Parámetros de concreto</p>
            <p className="mt-1 text-slate-600">
              Define f&apos;c de diseño, diámetro nominal del espécimen y umbrales por edad (7, 14, 28 d).
            </p>
          </li>
          <li className="rounded-lg border border-slate-200 bg-white p-3">
            <p className="font-bold text-slate-900">4. Parámetros de terracerías</p>
            <p className="mt-1 text-slate-600">
              Captura % GC mínimo, PVSM (<code className="font-mono">gamma_d_max</code>), humedad óptima y tolerancia.
            </p>
          </li>
        </ol>
      </section>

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
            <div>
              <label htmlFor="p-geofence" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Radio Geocerca (m)
              </label>
              <input
                id="p-geofence"
                type="number"
                min="10"
                step="10"
                placeholder="Ej. 250"
                value={pGeofenceRadius}
                onChange={(e) => setPGeofenceRadius(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="p-zone" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Referencia de Zona
              </label>
              <input
                id="p-zone"
                type="text"
                placeholder="Ej. Acceso Norte / Km 14+200"
                value={pZoneRef}
                onChange={(e) => setPZoneRef(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <SmartLocationButton
            value={pGeo}
            onChange={setPGeo}
            geofenceRadiusM={pGeofenceRadius ? Number(pGeofenceRadius) : null}
            compact
          />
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
            <div>
              <label htmlFor="f-geofence" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Radio Geocerca (m)
              </label>
              <input
                id="f-geofence"
                type="number"
                min="10"
                step="10"
                placeholder="Ej. 150"
                value={fGeofenceRadius}
                onChange={(e) => setFGeofenceRadius(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="f-zone" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Referencia de Zona
              </label>
              <input
                id="f-zone"
                type="text"
                placeholder="Ej. Eje A-D / Cimentación"
                value={fZoneRef}
                onChange={(e) => setFZoneRef(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>
          <SmartLocationButton
            value={fGeo}
            onChange={setFGeo}
            geofenceRadiusM={fGeofenceRadius ? Number(fGeofenceRadius) : null}
            compact
          />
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

      {/* Interactive Base Location & Geofence Map Editor */}
      {projects.length > 0 && (
        <section
          id="ubicacion-proyectos"
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-5 scroll-mt-20"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <MapPin className="h-5 w-5 text-orange-600 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Ubicación Base y Geocerca (Proyectos y Frentes)
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Fija el punto base en el mapa o con GPS y define un radio opcional de geocerca para validar muestreos y ensayos en campo.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveBaseLocation} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="geo-kind" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Tipo de entidad
                  </label>
                  <select
                    id="geo-kind"
                    value={geoTargetKind}
                    onChange={(e) => {
                      const nextKind = e.target.value as 'project' | 'front';
                      setGeoTargetKind(nextKind);
                      setGeoTargetId(
                        nextKind === 'project'
                          ? projects[0]?.id ?? ''
                          : fronts[0]?.id ?? ''
                      );
                    }}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="project">Proyecto / Obra</option>
                    <option value="front" disabled={fronts.length === 0}>
                      Frente de Obra ({fronts.length})
                    </option>
                  </select>
                </div>

                <div>
                  <label htmlFor="geo-target" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Seleccionar {geoTargetKind === 'project' ? 'Proyecto' : 'Frente'}
                  </label>
                  <select
                    id="geo-target"
                    value={geoTargetId}
                    onChange={(e) => setGeoTargetId(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {geoTargetKind === 'project'
                      ? projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {p.name}
                          </option>
                        ))
                      : fronts.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.code} — {f.name}
                          </option>
                        ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="geo-lat" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Latitud
                  </label>
                  <input
                    id="geo-lat"
                    type="number"
                    step="0.000001"
                    min="-90"
                    max="90"
                    value={editGeo.lat ?? ''}
                    onChange={(e) =>
                      setEditGeo((prev) => ({
                        ...prev,
                        lat: e.target.value ? Number(e.target.value) : null,
                        location_source: 'manual_pin',
                      }))
                    }
                    placeholder="Ej. 19.432608"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="geo-lng" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Longitud
                  </label>
                  <input
                    id="geo-lng"
                    type="number"
                    step="0.000001"
                    min="-180"
                    max="180"
                    value={editGeo.lng ?? ''}
                    onChange={(e) =>
                      setEditGeo((prev) => ({
                        ...prev,
                        lng: e.target.value ? Number(e.target.value) : null,
                        location_source: 'manual_pin',
                      }))
                    }
                    placeholder="Ej. -99.133209"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 font-mono text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="geo-radius" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Radio Geocerca (m)
                  </label>
                  <input
                    id="geo-radius"
                    type="number"
                    min="10"
                    step="10"
                    value={editGeofenceRadius}
                    onChange={(e) => setEditGeofenceRadius(e.target.value)}
                    placeholder="Opcional (ej. 200)"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="geo-zone" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Referencia de Zona
                  </label>
                  <input
                    id="geo-zone"
                    type="text"
                    value={editZoneRef}
                    onChange={(e) => setEditZoneRef(e.target.value)}
                    placeholder="Puerta, tramo o sector"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <SmartLocationButton
                value={editGeo}
                onChange={setEditGeo}
                geofenceRadiusM={editGeofenceRadius ? Number(editGeofenceRadius) : null}
              />

              <button
                type="submit"
                disabled={savingLocation || !geoTargetId}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{savingLocation ? 'Guardando ubicación...' : 'Guardar Ubicación Base'}</span>
              </button>
            </div>

            <div className="lg:col-span-7">
              <DdcLocationMap
                lat={editGeo.lat}
                lng={editGeo.lng}
                geofenceRadiusM={editGeofenceRadius ? Number(editGeofenceRadius) : null}
                heightClassName="h-72 lg:h-80"
                ariaLabel="Mapa interactivo de ubicación base del proyecto o frente"
                onLocationChange={(next) =>
                  setEditGeo((prev) => ({
                    ...prev,
                    lat: next.lat,
                    lng: next.lng,
                    location_source: next.location_source,
                  }))
                }
              />
            </div>
          </form>
        </section>
      )}

      {/* Parametric Project Standards Editor */}
      <section
        id="criterios-proyecto"
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-5 scroll-mt-20"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-orange-600 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Criterios Paramétricos del Proyecto
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Metadatos de referencia normativa combinados con tus parámetros numéricos de contrato.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
            {CRITERIA_SOURCE_LABEL}
          </span>
        </div>

        <form onSubmit={handleSaveProjectStandard} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="cs-project" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Proyecto *
              </label>
              <select
                id="cs-project"
                required
                value={cProjectId}
                onChange={(e) => setCProjectId(e.target.value)}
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
              <label htmlFor="cs-category" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Familia de Ensayo *
              </label>
              <select
                id="cs-category"
                value={cCategory}
                onChange={(e) => setCCategory(e.target.value as 'concrete' | 'soil')}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="concrete">Concreto Hidráulico</option>
                <option value="soil">Terracerías y Suelos</option>
              </select>
            </div>

            <div>
              <label htmlFor="cs-standard" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Código de Referencia (Catálogo)
              </label>
              <select
                id="cs-standard"
                value={cStandardId}
                onChange={(e) => handleSelectCatalogStandard(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Personalizado por contrato</option>
                {filteredCatalog.map((std) => (
                  <option key={std.id} value={std.id}>
                    {std.code} ({std.region}{std.edition_year ? ` · ${std.edition_year}` : ''})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cs-region" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Región de Referencia
              </label>
              <select
                id="cs-region"
                value={cRegion}
                onChange={(e) => setCRegion(e.target.value as StandardRegion)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="MX">MX (México)</option>
                <option value="US">US (Estados Unidos)</option>
                <option value="BOTH">BOTH (Binacional MX / US)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cs-units" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Sistema de Unidades
              </label>
              <select
                id="cs-units"
                value={cUnitSystem}
                onChange={(e) => setCUnitSystem(e.target.value as UnitSystem)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="metric">Métrico (kN, cm, kg/cm², MPa, kg/m³)</option>
                <option value="imperial">Imperial (lbf, kip, in, psi, pcf)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cs-edition" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Año de Edición (Metadato)
              </label>
              <input
                id="cs-edition"
                type="number"
                min={1950}
                max={2100}
                value={cEditionYear}
                onChange={(e) => setCEditionYear(e.target.value)}
                placeholder="Ej. 2021"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="cs-label" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Etiqueta de Contrato / Especificación Particular
              </label>
              <input
                id="cs-label"
                value={cCustomLabel}
                onChange={(e) => setCCustomLabel(e.target.value)}
                placeholder="Ej. Especificación Técnica Contrato Obra Civil — Cláusula 4.2"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
          </div>

          {/* Numeric Parameters by Category */}
          {cCategory === 'concrete' ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Parámetros Numéricos de Concreto ({CRITERIA_SOURCE_LABEL})
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label htmlFor="cc-fc" className="block text-xs font-semibold text-slate-700 mb-1">
                    f&apos;c Diseño (kg/cm²)
                  </label>
                  <input
                    id="cc-fc"
                    type="number"
                    step="1"
                    required
                    value={cTargetFc}
                    onChange={(e) => setCTargetFc(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    ≈ {kgCm2ToMpa(targetFcNum)} MPa · {kgCm2ToPsi(targetFcNum)} psi
                  </p>
                </div>
                <div>
                  <label htmlFor="cc-diam" className="block text-xs font-semibold text-slate-700 mb-1">
                    Diámetro Nominal (cm)
                  </label>
                  <input
                    id="cc-diam"
                    type="number"
                    step="0.1"
                    required
                    value={cNominalDiam}
                    onChange={(e) => setCNominalDiam(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cc-7" className="block text-xs font-semibold text-slate-700 mb-1">
                    Umbral 7 días (%)
                  </label>
                  <input
                    id="cc-7"
                    type="number"
                    step="1"
                    required
                    value={cPct7}
                    onChange={(e) => setCPct7(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cc-14" className="block text-xs font-semibold text-slate-700 mb-1">
                    Umbral 14 días (%)
                  </label>
                  <input
                    id="cc-14"
                    type="number"
                    step="1"
                    required
                    value={cPct14}
                    onChange={(e) => setCPct14(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cc-28" className="block text-xs font-semibold text-slate-700 mb-1">
                    Umbral 28 días (%)
                  </label>
                  <input
                    id="cc-28"
                    type="number"
                    step="1"
                    required
                    value={cPct28}
                    onChange={(e) => setCPct28(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Parámetros Numéricos de Terracerías ({CRITERIA_SOURCE_LABEL})
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="sc-gc" className="block text-xs font-semibold text-slate-700 mb-1">
                    % GC Mínimo
                  </label>
                  <input
                    id="sc-gc"
                    type="number"
                    step="0.5"
                    required
                    value={sMinCompaction}
                    onChange={(e) => setSMinCompaction(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sc-gamma" className="block text-xs font-semibold text-slate-700 mb-1">
                    PVSM / gamma_d_max (kg/m³)
                  </label>
                  <input
                    id="sc-gamma"
                    type="number"
                    step="1"
                    required
                    value={sGammaDMax}
                    onChange={(e) => setSGammaDMax(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                  <p className="mt-1 font-mono text-[11px] text-slate-500">
                    ≈ {kgM3ToPcf(gammaNum)} pcf
                  </p>
                </div>
                <div>
                  <label htmlFor="sc-opt" className="block text-xs font-semibold text-slate-700 mb-1">
                    Humedad Óptima (%)
                  </label>
                  <input
                    id="sc-opt"
                    type="number"
                    step="0.1"
                    value={sOptMoisture}
                    onChange={(e) => setSOptMoisture(e.target.value)}
                    placeholder="Opcional"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="sc-tol" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tolerancia Humedad (±%)
                  </label>
                  <input
                    id="sc-tol"
                    type="number"
                    step="0.1"
                    value={sMoistTol}
                    onChange={(e) => setSMoistTol(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-xs text-slate-600 max-w-2xl">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
              <p>
                {LEGAL_DISCLAIMER_TEXT} Editar estos criterios nunca recalcula retroactivamente
                certificados ya sellados con SHA-256 + QR.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingCriteria || !cProjectId}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{savingCriteria ? 'Guardando...' : 'Guardar Criterios'}</span>
            </button>
          </div>
        </form>
      </section>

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
                const pStandards = projectStandards.filter((ps) => ps.project_id === p.id);
                return (
                  <div key={p.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        <span className="font-mono text-orange-600">{p.code}</span> · {p.name}
                      </p>
                      <p className="text-xs text-slate-600">
                        Cliente: {p.client_name} · {p.location} · f&apos;c {p.target_fc_kg_cm2} kg/cm² · GC ≥{p.min_compaction_pct}%
                      </p>
                      {hasValidCoordinates(p.lat, p.lng) && (
                        <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-emerald-800">
                          <MapPin className="h-3 w-3 text-orange-600" aria-hidden="true" />
                          <span>{formatCoordinates(p.lat, p.lng)}</span>
                          {p.geofence_radius_m ? <span>· Radio {Math.round(p.geofence_radius_m)}m</span> : null}
                          {p.zone_reference ? <span>· {p.zone_reference}</span> : null}
                        </p>
                      )}
                    </div>
                    {pStandards.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {pStandards.map((ps) => (
                          <span
                            key={ps.id}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-950"
                          >
                            <span className="font-mono font-bold">{ps.standard_code}</span>
                            <span>· {ps.region}</span>
                            <span>· {ps.unit_system === 'imperial' ? 'Imperial' : 'Métrico'}</span>
                          </span>
                        ))}
                      </div>
                    )}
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
