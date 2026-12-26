'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ClipboardCheck,
  Plus,
  Lock,
  ArrowRight,
  Search,
  MapPin,
  Thermometer,
  X,
} from 'lucide-react';
import {
  StatusBadge,
  sampleStatusToTone,
  verdictToTone,
} from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import { DdcLocationMap } from '@/components/maps/DdcLocationMap';
import { SmartLocationButton } from '@/components/maps/SmartLocationButton';
import { EvidenceCaptureField } from '@/components/evidence/EvidenceCaptureField';
import {
  formatCoordinates,
  hasValidCoordinates,
  type CapturedLocation,
} from '@/lib/geo';
import {
  SAMPLE_STATUS_LABELS,
  SAMPLE_VERDICT_LABELS,
  getNextSampleStatuses,
  isSampleLocked,
} from '@/lib/domain/qc-calculations';
import type {
  ProjectFrontRecord,
  ProjectRecord,
  SampleRecord,
  SampleStatus,
  SampleType,
} from '@/lib/domain/types';

interface InspectionsClientProps {
  initialSamples: SampleRecord[];
  projects: ProjectRecord[];
  fronts: ProjectFrontRecord[];
  initialOpenCreate?: boolean;
  initialSelectedId?: string;
  initialFrontId?: string;
}

const SAMPLE_TYPE_LABELS: Record<SampleType, string> = {
  concrete: 'Concreto Hidráulico',
  soil: 'Terracerías y Suelos',
  general: 'Inspección General',
};

export function InspectionsClient({
  initialSamples,
  projects,
  fronts,
  initialOpenCreate = false,
  initialSelectedId,
  initialFrontId,
}: InspectionsClientProps) {
  const router = useRouter();
  const [samples, setSamples] = useState<SampleRecord[]>(initialSamples);

  useEffect(() => {
    setSamples(initialSamples);
  }, [initialSamples]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId ?? initialSamples[0]?.id ?? null
  );
  const [showForm, setShowForm] = useState(initialOpenCreate);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Create form state
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '');
  const [frontId, setFrontId] = useState('');
  const [type, setType] = useState<SampleType>('concrete');
  const [elementName, setElementName] = useState('');
  const [controlType, setControlType] = useState('Muestreo en Campo');
  const [locationDetail, setLocationDetail] = useState('');
  const [deliveryTicket, setDeliveryTicket] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [slumpCm, setSlumpCm] = useState('');
  const [temperatureC, setTemperatureC] = useState('');
  const [targetFc, setTargetFc] = useState('250');
  const [notes, setNotes] = useState('');
  const [createGeo, setCreateGeo] = useState<CapturedLocation>({
    lat: null,
    lng: null,
    accuracy_m: null,
    location_source: 'project_default',
  });
  const [relocating, setRelocating] = useState(false);
  const [detailGeo, setDetailGeo] = useState<CapturedLocation>({
    lat: null,
    lng: null,
    accuracy_m: null,
    location_source: 'project_default',
  });

  const filteredSamples = useMemo(() => {
    return samples.filter((s) => {
      if (initialFrontId && s.front_id !== initialFrontId) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.folio.toLowerCase().includes(q) ||
          s.element_name.toLowerCase().includes(q) ||
          (s.front_name ?? '').toLowerCase().includes(q) ||
          s.inspector_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [samples, initialFrontId, statusFilter, search]);

  const selectedSample = useMemo(
    () => samples.find((s) => s.id === selectedId) ?? filteredSamples[0] ?? null,
    [samples, selectedId, filteredSamples]
  );

  const projectFronts = useMemo(
    () => fronts.filter((f) => !projectId || f.project_id === projectId),
    [fronts, projectId]
  );

  // Active reference coordinates for the create form (Front base -> Project base)
  const createRefGeo = useMemo(() => {
    const f = fronts.find((item) => item.id === frontId);
    const p = projects.find((item) => item.id === projectId);
    if (f && hasValidCoordinates(f.lat, f.lng)) {
      return {
        lat: f.lat as number,
        lng: f.lng as number,
        radius: f.geofence_radius_m ?? p?.geofence_radius_m ?? null,
        label: `Frente ${f.code}: ${f.name}`,
      };
    }
    if (p && hasValidCoordinates(p.lat, p.lng)) {
      return {
        lat: p.lat as number,
        lng: p.lng as number,
        radius: p.geofence_radius_m ?? null,
        label: `Obra ${p.code}: ${p.name}`,
      };
    }
    return { lat: null, lng: null, radius: null, label: null };
  }, [fronts, projects, frontId, projectId]);

  // Inherit front/project coordinates when not manually captured via GPS/pin
  useEffect(() => {
    if (createGeo.location_source === 'project_default') {
      setCreateGeo({
        lat: createRefGeo.lat,
        lng: createRefGeo.lng,
        accuracy_m: null,
        location_source: 'project_default',
      });
    }
  }, [createRefGeo.lat, createRefGeo.lng, createGeo.location_source]);

  // Reference base coordinates for selected sample
  const selectedRefGeo = useMemo(() => {
    if (!selectedSample) return { lat: null, lng: null, radius: null, label: null };
    const f = fronts.find((item) => item.id === selectedSample.front_id);
    const p = projects.find((item) => item.id === selectedSample.project_id);
    if (f && hasValidCoordinates(f.lat, f.lng)) {
      return {
        lat: f.lat as number,
        lng: f.lng as number,
        radius: f.geofence_radius_m ?? p?.geofence_radius_m ?? null,
        label: `Frente ${f.code}: ${f.name}`,
      };
    }
    if (p && hasValidCoordinates(p.lat, p.lng)) {
      return {
        lat: p.lat as number,
        lng: p.lng as number,
        radius: p.geofence_radius_m ?? null,
        label: `Obra ${p.code}: ${p.name}`,
      };
    }
    return { lat: null, lng: null, radius: null, label: null };
  }, [selectedSample, fronts, projects]);

  useEffect(() => {
    if (!selectedSample) return;
    setRelocating(false);
    setDetailGeo({
      lat: selectedSample.lat ?? selectedSample.gps_lat ?? selectedRefGeo.lat,
      lng: selectedSample.lng ?? selectedSample.gps_lng ?? selectedRefGeo.lng,
      accuracy_m: selectedSample.accuracy_m ?? null,
      location_source:
        selectedSample.location_source ??
        (hasValidCoordinates(selectedSample.lat ?? selectedSample.gps_lat, selectedSample.lng ?? selectedSample.gps_lng)
          ? 'gps'
          : 'project_default'),
    });
  }, [selectedSample, selectedRefGeo.lat, selectedRefGeo.lng]);

  async function handleSaveRelocation() {
    if (!selectedSample || !hasValidCoordinates(detailGeo.lat, detailGeo.lng)) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/inspections', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedSample.id,
          lat: detailGeo.lat,
          lng: detailGeo.lng,
          accuracy_m: detailGeo.accuracy_m,
          location_source: detailGeo.location_source,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'No se pudo re-ubicar la inspección.' });
      } else {
        setSamples((prev) =>
          prev.map((s) =>
            s.id === selectedSample.id
              ? {
                  ...s,
                  lat: detailGeo.lat,
                  lng: detailGeo.lng,
                  gps_lat: detailGeo.lat,
                  gps_lng: detailGeo.lng,
                  accuracy_m: detailGeo.accuracy_m,
                  location_source: detailGeo.location_source,
                }
              : s
          )
        );
        setRelocating(false);
        setFeedback({
          type: 'success',
          message: `Ubicación actualizada (${formatCoordinates(detailGeo.lat, detailGeo.lng)}).`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al actualizar la ubicación.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/inspections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: projectId,
          front_id: frontId || null,
          type,
          element_name: elementName,
          control_type: controlType,
          location_detail: locationDetail || null,
          delivery_ticket: deliveryTicket || null,
          supplier_name: supplierName || null,
          slump_cm: slumpCm ? Number(slumpCm) : null,
          temperature_c: temperatureC ? Number(temperatureC) : null,
          target_fc_kg_cm2: Number(targetFc || 250),
          lat: createGeo.lat,
          lng: createGeo.lng,
          gps_lat: createGeo.lat,
          gps_lng: createGeo.lng,
          accuracy_m: createGeo.accuracy_m,
          location_source: createGeo.lat !== null ? createGeo.location_source : null,
          geofence_radius_m: createRefGeo.radius,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'No se pudo registrar la inspección.' });
      } else {
        const matchedProject = projects.find((p) => p.id === projectId);
        const matchedFront = fronts.find((f) => f.id === frontId);
        const enrichedSample: SampleRecord = {
          ...json.data,
          project_name: json.data.project_name ?? matchedProject?.name,
          front_name: json.data.front_name ?? matchedFront?.name ?? null,
        };
        setFeedback({ type: 'success', message: `Inspección ${enrichedSample.folio} registrada correctamente.` });
        setSamples((prev) => [enrichedSample, ...prev]);
        setSelectedId(enrichedSample.id);
        setShowForm(false);
        setElementName('');
        setLocationDetail('');
        setDeliveryTicket('');
        setNotes('');
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al guardar la inspección.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransition(sampleId: string, nextStatus: SampleStatus) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/inspections/${sampleId}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ next_status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', message: json.error || 'Transición rechazada.' });
      } else {
        setSamples((prev) =>
          prev.map((s) => (s.id === sampleId ? { ...s, status: json.data.status } : s))
        );
        setFeedback({
          type: 'success',
          message: `Estado actualizado a "${SAMPLE_STATUS_LABELS[nextStatus]}".`,
        });
        router.refresh();
      }
    } catch {
      setFeedback({ type: 'error', message: 'Error de red al cambiar estado.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
            MÓDULO M2 · OPERACIÓN EN CAMPO
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
            Inspecciones y Muestreos ({samples.length})
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-700"
        >
          {showForm ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
          <span>{showForm ? 'Cerrar formulario' : 'Nueva Inspección'}</span>
        </button>
      </div>

      {/* Feedback Banner */}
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

      {/* Create Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">Registrar Muestreo / Inspección</h2>
          {projects.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              Primero registra al menos un Proyecto en{' '}
              <a href="/settings/projects" className="font-bold underline">
                Configuración → Proyectos
              </a>{' '}
              para vincular tus inspecciones.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="insp-project" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Proyecto / Obra *
              </label>
              <select
                id="insp-project"
                required
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setFrontId('');
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Selecciona una obra</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="insp-front" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Frente de Obra
              </label>
              <select
                id="insp-front"
                value={frontId}
                onChange={(e) => setFrontId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">Sin frente específico</option>
                {projectFronts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="insp-type" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Familia de Control *
              </label>
              <select
                id="insp-type"
                value={type}
                onChange={(e) => setType(e.target.value as SampleType)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="concrete">Concreto Hidráulico</option>
                <option value="soil">Terracerías y Suelos</option>
                <option value="general">Inspección General</option>
              </select>
            </div>

            <div>
              <label htmlFor="insp-element" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Elemento Estructural / Tramo *
              </label>
              <input
                id="insp-element"
                type="text"
                required
                value={elementName}
                onChange={(e) => setElementName(e.target.value)}
                placeholder="Ej. Losa nivel 1 / Capa subrasante"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="insp-control" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Tipo de Control *
              </label>
              <input
                id="insp-control"
                type="text"
                required
                value={controlType}
                onChange={(e) => setControlType(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            <div>
              <label htmlFor="insp-location" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                Ubicación / Cadenamiento
              </label>
              <input
                id="insp-location"
                type="text"
                value={locationDetail}
                onChange={(e) => setLocationDetail(e.target.value)}
                placeholder="Eje, nivel o cadenamiento"
                className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>

            {type === 'concrete' && (
              <>
                <div>
                  <label htmlFor="insp-ticket" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Remisión / Proveedor
                  </label>
                  <input
                    id="insp-ticket"
                    type="text"
                    value={deliveryTicket}
                    onChange={(e) => setDeliveryTicket(e.target.value)}
                    placeholder="Folio de remisión"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="insp-slump" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Revenimiento (cm)
                  </label>
                  <input
                    id="insp-slump"
                    type="number"
                    step="0.5"
                    min="0"
                    value={slumpCm}
                    onChange={(e) => setSlumpCm(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="insp-temp" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Temperatura (°C)
                  </label>
                  <input
                    id="insp-temp"
                    type="number"
                    step="0.1"
                    value={temperatureC}
                    onChange={(e) => setTemperatureC(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="insp-fc" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    f&apos;c Diseño (kg/cm²)
                  </label>
                  <input
                    id="insp-fc"
                    type="number"
                    min="50"
                    value={targetFc}
                    onChange={(e) => setTargetFc(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="insp-supplier" className="block text-xs font-bold uppercase text-slate-700 mb-1">
                    Concretera / Planta
                  </label>
                  <input
                    id="insp-supplier"
                    type="text"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </>
            )}
          </div>

          {/* GPS + Interactive Map Section */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 pt-2 border-t border-slate-100">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-bold uppercase text-slate-700">
                Geolocalización del Muestreo (GPS / Pin en Mapa)
              </p>
              <p className="text-xs text-slate-500">
                Si no capturas GPS, se heredan automáticamente las coordenadas base del frente activo.
              </p>
              <SmartLocationButton
                value={createGeo}
                onChange={setCreateGeo}
                referenceLat={createRefGeo.lat}
                referenceLng={createRefGeo.lng}
                geofenceRadiusM={createRefGeo.radius}
              />
            </div>
            <div className="lg:col-span-7">
              <DdcLocationMap
                lat={createGeo.lat}
                lng={createGeo.lng}
                referenceLat={createRefGeo.lat}
                referenceLng={createRefGeo.lng}
                referenceLabel={createRefGeo.label}
                geofenceRadiusM={createRefGeo.radius}
                heightClassName="h-60 lg:h-64"
                ariaLabel="Mapa de ubicación del muestreo en campo"
                onLocationChange={(next) =>
                  setCreateGeo((prev) => ({
                    ...prev,
                    lat: next.lat,
                    lng: next.lng,
                    location_source: next.location_source,
                  }))
                }
              />
            </div>
          </div>

          <div>
            <label htmlFor="insp-notes" className="block text-xs font-bold uppercase text-slate-700 mb-1">
              Observaciones de Campo
            </label>
            <textarea
              id="insp-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !projectId}
              className="min-h-[44px] rounded-lg bg-orange-600 px-5 text-sm font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : 'Guardar Inspección'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="insp-search" className="sr-only">
            Buscar por folio, elemento o inspector
          </label>
          <input
            id="insp-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por folio, elemento, frente o inspector..."
            className="min-h-[44px] w-full rounded-lg border border-slate-300 pl-9 pr-3 text-sm"
          />
        </div>
        <div className="sm:w-56">
          <label htmlFor="insp-status-filter" className="sr-only">
            Filtrar por estado
          </label>
          <select
            id="insp-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="all">Todos los estados</option>
            <option value="draft">Borrador</option>
            <option value="sampled">Muestreado en Campo</option>
            <option value="testing">En Curado / Ensayo</option>
            <option value="pending_review">Pendiente de Revisión</option>
            <option value="certified">Emitido / Certificado</option>
          </select>
        </div>
      </div>

      {/* Empty State or Responsive Cards + Desktop Table/Detail Split */}
      {filteredSamples.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-6 w-6" />}
          title="No hay inspecciones registradas"
          description="Crea la primera inspección o muestreo real en campo para iniciar la máquina de estados QC."
          ctaLabel="Registrar primera inspección"
          onCtaClick={() => setShowForm(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Collection: Mobile Cards (<1024px) & Desktop Table (>=1024px) */}
          <div className="lg:col-span-7 space-y-3">
            {/* Mobile Tactile Cards */}
            <div className="space-y-3 lg:hidden">
              {filteredSamples.map((sample) => {
                const nextStatuses = getNextSampleStatuses(sample.status);
                const locked = isSampleLocked(sample.status);
                return (
                  <article
                    key={sample.id}
                    className={`rounded-xl border bg-white p-4 shadow-sm ${
                      selectedSample?.id === sample.id
                        ? 'border-orange-500 ring-1 ring-orange-500'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {sample.folio}
                        </span>
                        <p className="text-xs font-medium text-slate-500">
                          {SAMPLE_TYPE_LABELS[sample.type]}
                        </p>
                      </div>
                      <StatusBadge
                        label={SAMPLE_STATUS_LABELS[sample.status]}
                        tone={sampleStatusToTone(sample.status)}
                      />
                    </div>
                    <p className="mt-2 text-sm font-semibold text-slate-900">
                      {sample.element_name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {sample.front_name || sample.project_name || 'Sin frente'} · {sample.inspector_name}
                    </p>
                    {hasValidCoordinates(sample.lat ?? sample.gps_lat, sample.lng ?? sample.gps_lng) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-slate-700">
                          <MapPin className="h-3 w-3 text-orange-600" aria-hidden="true" />
                          {formatCoordinates(sample.lat ?? sample.gps_lat, sample.lng ?? sample.gps_lng)}
                        </span>
                        {sample.accuracy_m != null && (
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono font-bold text-emerald-900">
                            ±{Math.round(sample.accuracy_m)}m
                          </span>
                        )}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setSelectedId(sample.id)}
                        className="min-h-[44px] rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        Ver detalle
                      </button>
                      {locked ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          Bloqueado (Certificado)
                        </span>
                      ) : (
                        nextStatuses.map((next) => (
                          <button
                            key={next}
                            type="button"
                            disabled={submitting}
                            onClick={() => handleTransition(sample.id, next)}
                            className="min-h-[44px] inline-flex items-center gap-1 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700"
                          >
                            <span>Avanzar a {SAMPLE_STATUS_LABELS[next]}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ))
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Dense Table */}
            <div className="hidden lg:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th scope="col" className="px-4 py-3">Folio / Elemento</th>
                    <th scope="col" className="px-4 py-3">Tipo</th>
                    <th scope="col" className="px-4 py-3">Estado</th>
                    <th scope="col" className="px-4 py-3 text-right">Dictamen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSamples.map((sample) => (
                    <tr
                      key={sample.id}
                      onClick={() => setSelectedId(sample.id)}
                      className={`cursor-pointer transition-colors ${
                        selectedSample?.id === sample.id
                          ? 'bg-orange-50/70'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-mono font-bold text-slate-900">{sample.folio}</p>
                        <p className="text-xs text-slate-600">{sample.element_name}</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {SAMPLE_TYPE_LABELS[sample.type]}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          label={SAMPLE_STATUS_LABELS[sample.status]}
                          tone={sampleStatusToTone(sample.status)}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <StatusBadge
                          label={SAMPLE_VERDICT_LABELS[sample.verdict] ?? sample.verdict}
                          tone={verdictToTone(sample.verdict)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detail Split Panel */}
          <aside className="lg:col-span-5">
            {selectedSample && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <p className="font-mono text-base font-extrabold text-slate-900">
                      {selectedSample.folio}
                    </p>
                    <p className="text-sm font-semibold text-slate-700">
                      {selectedSample.element_name}
                    </p>
                  </div>
                  <StatusBadge
                    label={SAMPLE_STATUS_LABELS[selectedSample.status]}
                    tone={sampleStatusToTone(selectedSample.status)}
                  />
                </div>

                {isSampleLocked(selectedSample.status) && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                    <Lock className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" aria-hidden="true" />
                    <p>
                      <strong>Registro inmutable:</strong> este muestreo ya fue certificado. Para
                      correcciones, genera una enmienda versionada (v2+) en{' '}
                      <a href="/certificates" className="font-bold underline">
                        Certificados
                      </a>
                      .
                    </p>
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="font-bold uppercase text-slate-500">Proyecto / Frente</dt>
                    <dd className="mt-0.5 text-sm text-slate-900">
                      {selectedSample.project_name || '—'} / {selectedSample.front_name || 'General'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-slate-500">Inspector</dt>
                    <dd className="mt-0.5 text-sm text-slate-900">{selectedSample.inspector_name}</dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-slate-500">Control</dt>
                    <dd className="mt-0.5 text-sm text-slate-900">{selectedSample.control_type}</dd>
                  </div>
                  <div>
                    <dt className="font-bold uppercase text-slate-500">Remisión</dt>
                    <dd className="mt-0.5 text-sm text-slate-900">
                      {selectedSample.delivery_ticket || 'N/A'}
                    </dd>
                  </div>
                  {selectedSample.slump_cm !== null && (
                    <div>
                      <dt className="font-bold uppercase text-slate-500">Revenimiento</dt>
                      <dd className="mt-0.5 text-sm text-slate-900">{selectedSample.slump_cm} cm</dd>
                    </div>
                  )}
                  {selectedSample.temperature_c !== null && (
                    <div className="flex items-center gap-1.5">
                      <Thermometer className="h-4 w-4 text-orange-600" aria-hidden="true" />
                      <div>
                        <dt className="font-bold uppercase text-slate-500">Temperatura</dt>
                        <dd className="text-sm text-slate-900">{selectedSample.temperature_c} °C</dd>
                      </div>
                    </div>
                  )}
                  {selectedSample.location_detail && (
                    <div className="col-span-2 flex items-start gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-500 mt-0.5" aria-hidden="true" />
                      <div>
                        <dt className="font-bold uppercase text-slate-500">Ubicación</dt>
                        <dd className="text-sm text-slate-900">{selectedSample.location_detail}</dd>
                      </div>
                    </div>
                  )}
                </dl>

                {/* Embedded Map & Re-locate Control */}
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Ubicación en Mapa y Geocerca
                    </p>
                    {!isSampleLocked(selectedSample.status) && (
                      <button
                        type="button"
                        onClick={() => setRelocating((v) => !v)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-3 text-xs font-semibold text-orange-900 hover:bg-orange-100"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{relocating ? 'Cancelar re-ubicación' : 'Re-ubicar punto'}</span>
                      </button>
                    )}
                  </div>

                  <DdcLocationMap
                    lat={detailGeo.lat}
                    lng={detailGeo.lng}
                    referenceLat={selectedRefGeo.lat}
                    referenceLng={selectedRefGeo.lng}
                    referenceLabel={selectedRefGeo.label}
                    geofenceRadiusM={selectedRefGeo.radius}
                    interactive={relocating && !isSampleLocked(selectedSample.status)}
                    heightClassName="h-56"
                    ariaLabel={`Mapa de ubicación de inspección ${selectedSample.folio}`}
                    onLocationChange={(next) =>
                      setDetailGeo((prev) => ({
                        ...prev,
                        lat: next.lat,
                        lng: next.lng,
                        location_source: next.location_source,
                      }))
                    }
                  />

                  {relocating && !isSampleLocked(selectedSample.status) && (
                    <div className="space-y-2">
                      <SmartLocationButton
                        value={detailGeo}
                        onChange={setDetailGeo}
                        referenceLat={selectedRefGeo.lat}
                        referenceLng={selectedRefGeo.lng}
                        geofenceRadiusM={selectedRefGeo.radius}
                        compact
                      />
                      <button
                        type="button"
                        disabled={submitting || !hasValidCoordinates(detailGeo.lat, detailGeo.lng)}
                        onClick={handleSaveRelocation}
                        className="min-h-[44px] w-full rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        {submitting ? 'Guardando ubicación...' : 'Guardar nueva ubicación'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Stamped Photo Evidence Capture */}
                <div className="border-t border-slate-100 pt-4">
                  <EvidenceCaptureField
                    projectId={selectedSample.project_id}
                    projectName={selectedSample.project_name || 'Proyecto DDC'}
                    frontName={selectedSample.front_name}
                    entityType="inspection"
                    entityId={selectedSample.id}
                    referenceCode={selectedSample.folio}
                    lat={detailGeo.lat}
                    lng={detailGeo.lng}
                    accuracyM={detailGeo.accuracy_m}
                    locationSource={detailGeo.location_source}
                    disabled={isSampleLocked(selectedSample.status)}
                    onRelocateRequest={
                      !isSampleLocked(selectedSample.status)
                        ? () => setRelocating(true)
                        : undefined
                    }
                  />
                </div>

                {!isSampleLocked(selectedSample.status) && (
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Transiciones permitidas (Máquina de Estados QC)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {getNextSampleStatuses(selectedSample.status).map((next) => (
                        <button
                          key={next}
                          type="button"
                          disabled={submitting}
                          onClick={() => handleTransition(selectedSample.id, next)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
                        >
                          <span>Pasar a {SAMPLE_STATUS_LABELS[next]}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
