'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Loader2,
  ShieldCheck,
  MapPin,
  ExternalLink,
  AlertTriangle,
  Crosshair,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  EvidenceAttachmentRecord,
  EvidenceEntityType,
  LocationSource,
} from '@/lib/domain/types';
import {
  computeFileSha256Hex,
  formatMexicoCityTimestamp,
  renderStampedEvidenceImage,
} from '@/lib/evidence-stamp';
import { LOCATION_SOURCE_LABELS, formatCoordinates } from '@/lib/geo';

export interface EvidenceCaptureFieldProps {
  projectId: string;
  projectName: string;
  frontName?: string | null;
  entityType: EvidenceEntityType;
  entityId: string;
  referenceCode: string;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  locationSource: LocationSource;
  disabled?: boolean;
  /** Optional callback for mobile/desktop re-locate button on evidence cards */
  onRelocateRequest?: () => void;
  /** Optional callback fired when a new evidence attachment is saved */
  onUploaded?: (attachment: EvidenceAttachmentRecord) => void;
}

export function EvidenceCaptureField({
  projectId,
  projectName,
  frontName = null,
  entityType,
  entityId,
  referenceCode,
  lat,
  lng,
  accuracyM,
  locationSource,
  disabled = false,
  onRelocateRequest,
  onUploaded,
}: EvidenceCaptureFieldProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<EvidenceAttachmentRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(
    null
  );

  const fetchEvidence = useCallback(async () => {
    if (!entityId) return;
    setLoadingList(true);
    try {
      const res = await fetch(
        `/api/evidence?entity_type=${encodeURIComponent(entityType)}&entity_id=${encodeURIComponent(entityId)}`
      );
      if (res.ok) {
        const json = await res.json();
        setItems(Array.isArray(json.data) ? json.data : []);
      }
    } catch {
      // Keep current list on transient network error
    } finally {
      setLoadingList(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    fetchEvidence();
  }, [fetchEvidence]);

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'Solo se permiten archivos de imagen (JPG, PNG, WEBP).' });
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'La imagen excede el tamaño máximo permitido (15 MB).' });
      return;
    }

    setUploading(true);
    setFeedback(null);

    try {
      const capturedAt = new Date();
      // 1. Compute SHA-256 of unaltered original file
      const sha256Hex = await computeFileSha256Hex(file);

      // 2. Render derived image with DDC technical metadata band
      const stampedBlob = await renderStampedEvidenceImage(file, {
        referenceCode,
        projectName,
        frontName,
        lat,
        lng,
        accuracyM,
        locationSource,
        capturedAt,
        sha256Hex,
      });

      const formData = new FormData();
      formData.append('original_file', file, file.name || `evidence-${Date.now()}.jpg`);
      formData.append('stamped_file', stampedBlob, `stamped-${Date.now()}.jpg`);
      formData.append('project_id', projectId);
      formData.append('entity_type', entityType);
      formData.append('entity_id', entityId);
      formData.append('captured_at', capturedAt.toISOString());
      formData.append('location_source', locationSource);
      formData.append('client_sha256_hex', sha256Hex);
      if (lat !== null && Number.isFinite(lat)) formData.append('lat', String(lat));
      if (lng !== null && Number.isFinite(lng)) formData.append('lng', String(lng));
      if (accuracyM !== null && Number.isFinite(accuracyM)) {
        formData.append('accuracy_m', String(accuracyM));
      }

      const res = await fetch('/api/evidence', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();

      if (!res.ok) {
        setFeedback({
          type: 'error',
          message: json.error || 'No se pudo subir la evidencia fotográfica.',
        });
      } else {
        const created = json.data as EvidenceAttachmentRecord;
        setItems((prev) => [created, ...prev]);
        setFeedback({
          type: 'success',
          message: `Evidencia sellada y verificada (SHA-256: ${created.sha256_hex.slice(0, 12)}…).`,
        });
        onUploaded?.(created);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Error al procesar o subir la evidencia fotográfica.',
      });
    } finally {
      setUploading(false);
    }
  }

  return (
    <section
      aria-label="Evidencia fotográfica con sello técnico"
      className="rounded-xl border border-slate-200 bg-white p-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Camera className="h-4 w-4 text-orange-600" aria-hidden="true" />
            <span>Evidencia Fotográfica Sellada ({items.length})</span>
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Se almacena el original íntegro con SHA-256 y una copia con banda técnica DDC + GPS + hora CDMX.
          </p>
        </div>
      </div>

      {/* Hidden inputs: direct rear camera & gallery */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Tomar foto con cámara trasera"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelected}
        className="sr-only"
        aria-label="Seleccionar fotografía desde galería"
      />

      {/* Action Buttons (>= 44px tactile targets) */}
      {!disabled && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={uploading}
            onClick={() => cameraInputRef.current?.click()}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Camera className="h-4 w-4 text-orange-400" aria-hidden="true" />
            )}
            <span>{uploading ? 'Sellando y subiendo...' : 'Tomar foto (Cámara)'}</span>
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => galleryInputRef.current?.click()}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
          >
            <Upload className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <span>Subir de galería</span>
          </button>

          {onRelocateRequest && (
            <button
              type="button"
              disabled={uploading}
              onClick={onRelocateRequest}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-3.5 text-xs font-semibold text-orange-900 hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <Crosshair className="h-4 w-4" aria-hidden="true" />
              <span>Re-ubicar</span>
            </button>
          )}
        </div>
      )}

      {/* Feedback */}
      {feedback && (
        <div
          role="alert"
          className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
            feedback.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Evidence Cards */}
      {loadingList ? (
        <p className="text-xs text-slate-500 flex items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Cargando evidencias...
        </p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center text-xs text-slate-600">
          <ImageIcon className="h-5 w-5 mx-auto text-slate-400 mb-1.5" aria-hidden="true" />
          Sin fotografías adjuntas aún. Toma o sube la primera evidencia real para incluir su huella SHA-256 en el certificado.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((ev) => (
            <article
              key={ev.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden shadow-sm flex flex-col"
            >
              {/* Stamped thumbnail */}
              <div className="relative aspect-[16/10] w-full bg-slate-900 overflow-hidden">
                {ev.stamped_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ev.stamped_url}
                    alt={`Evidencia sellada ${referenceCode}`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    Vista previa privada
                  </div>
                )}

                {ev.accuracy_m !== null && (
                  <span className="absolute top-2 right-2 rounded-full bg-slate-950/85 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                    GPS ±{Math.round(ev.accuracy_m)}m
                  </span>
                )}
              </div>

              {/* Card Body */}
              <div className="p-3 space-y-2 text-xs flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-slate-800">
                      SHA-256: {ev.sha256_hex.slice(0, 12)}…
                    </span>
                    <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {LOCATION_SOURCE_LABELS[ev.location_source]}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 flex items-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0 text-orange-600" aria-hidden="true" />
                    <span className="font-mono truncate">{formatCoordinates(ev.lat, ev.lng)}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatMexicoCityTimestamp(ev.captured_at)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                  {ev.stamped_url && (
                    <a
                      href={ev.stamped_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      <span>Ver sellada</span>
                    </a>
                  )}
                  {ev.original_url && (
                    <a
                      href={ev.original_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <ShieldCheck className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                      <span>Original</span>
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
