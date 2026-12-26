'use client';

import React, { useMemo, useState } from 'react';
import {
  LocateFixed,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import type { LocationSource } from '@/lib/domain/types';
import {
  LOCATION_SOURCE_LABELS,
  evaluateGeofence,
  formatCoordinates,
  formatDistanceMeters,
  hasValidCoordinates,
  type CapturedLocation,
} from '@/lib/geo';

export interface SmartLocationButtonProps {
  value: CapturedLocation;
  onChange: (next: CapturedLocation) => void;
  /** Optional reference center (project or front base coordinates) for geofence evaluation */
  referenceLat?: number | null;
  referenceLng?: number | null;
  geofenceRadiusM?: number | null;
  /** Optional callback to open/focus map for manual pin adjustment */
  onManualAdjustRequest?: () => void;
  disabled?: boolean;
  compact?: boolean;
}

export function SmartLocationButton({
  value,
  onChange,
  referenceLat = null,
  referenceLng = null,
  geofenceRadiusM = null,
  onManualAdjustRequest,
  disabled = false,
  compact = false,
}: SmartLocationButtonProps) {
  const [locating, setLocating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const hasCoords = hasValidCoordinates(value.lat, value.lng);
  const hasRef = hasValidCoordinates(referenceLat, referenceLng);

  const geofence = useMemo(() => {
    return evaluateGeofence(
      hasCoords ? { lat: value.lat as number, lng: value.lng as number } : null,
      hasRef ? { lat: referenceLat as number, lng: referenceLng as number } : null,
      geofenceRadiusM
    );
  }, [hasCoords, value.lat, value.lng, hasRef, referenceLat, referenceLng, geofenceRadiusM]);

  const weakSignal =
    value.accuracy_m !== null &&
    Number.isFinite(value.accuracy_m) &&
    value.accuracy_m > 50;

  function handleCaptureGps() {
    setErrorMsg(null);
    setConfirmed(false);

    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setErrorMsg(
        'Este dispositivo o navegador no soporta geolocalización GPS. Ajusta el pin manualmente en el mapa.'
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        const nextAcc =
          typeof position.coords.accuracy === 'number' &&
          Number.isFinite(position.coords.accuracy)
            ? Math.round(position.coords.accuracy * 10) / 10
            : null;

        onChange({
          lat: nextLat,
          lng: nextLng,
          accuracy_m: nextAcc,
          location_source: 'gps',
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMsg(
            'Permiso de ubicación denegado. Habilita el GPS en los ajustes del navegador o coloca el pin manualmente en el mapa.'
          );
        } else if (err.code === err.TIMEOUT) {
          setErrorMsg(
            'Tiempo agotado al obtener señal GPS de alta precisión. Intenta nuevamente a cielo abierto o ajusta el pin en el mapa.'
          );
        } else {
          setErrorMsg(
            'Señal GPS no disponible en este momento. Puedes fijar el punto exacto con el pin manual en el mapa.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }

  function handleResetToProjectDefault() {
    if (!hasRef) return;
    setErrorMsg(null);
    setConfirmed(false);
    onChange({
      lat: referenceLat as number,
      lng: referenceLng as number,
      accuracy_m: null,
      location_source: 'project_default',
    });
  }

  const sourceBadgeTone: Record<LocationSource, string> = {
    gps: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    manual_pin: 'bg-amber-100 text-amber-950 border-amber-200',
    project_default: 'bg-slate-100 text-slate-800 border-slate-200',
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-3">
      {/* Primary Tactile Actions (>= 44px) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || locating}
          onClick={handleCaptureGps}
          className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{locating ? 'Obteniendo GPS...' : hasCoords ? 'Actualizar GPS' : 'Capturar GPS'}</span>
        </button>

        {hasCoords && !confirmed && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setConfirmed(true)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>Confirmar ubicación</span>
          </button>
        )}

        {onManualAdjustRequest && (
          <button
            type="button"
            disabled={disabled}
            onClick={onManualAdjustRequest}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
          >
            <MapPin className="h-4 w-4 text-orange-600" aria-hidden="true" />
            <span>Mover pin en mapa</span>
          </button>
        )}

        {hasRef && value.location_source !== 'project_default' && (
          <button
            type="button"
            disabled={disabled}
            onClick={handleResetToProjectDefault}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Usar base del frente</span>
          </button>
        )}
      </div>

      {/* Live Telemetry Badges */}
      <div className={`flex flex-wrap items-center gap-2 text-xs ${compact ? '' : 'pt-0.5'}`}>
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono font-semibold text-slate-800">
          {formatCoordinates(value.lat, value.lng)}
        </span>

        {value.accuracy_m !== null && Number.isFinite(value.accuracy_m) && (
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono font-bold ${
              weakSignal
                ? 'border-amber-300 bg-amber-100 text-amber-950'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            ±{Math.round(value.accuracy_m)}m
          </span>
        )}

        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold ${
            sourceBadgeTone[value.location_source]
          }`}
        >
          {LOCATION_SOURCE_LABELS[value.location_source]}
        </span>

        {geofence.status !== 'unconfigured' && (
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-bold ${
              geofence.status === 'within_radius'
                ? 'border-emerald-300 bg-emerald-100 text-emerald-950'
                : 'border-red-300 bg-red-100 text-red-950'
            }`}
          >
            {geofence.status === 'within_radius' ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>within_radius · {formatDistanceMeters(geofence.distanceMeters)}</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>outside_radius · {formatDistanceMeters(geofence.distanceMeters)}</span>
              </>
            )}
          </span>
        )}

        {confirmed && (
          <span className="inline-flex items-center gap-1 text-emerald-800 font-semibold">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Confirmada
          </span>
        )}
      </div>

      {/* Weak signal warning */}
      {weakSignal && (
        <p role="status" className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Señal GPS débil (±{Math.round(value.accuracy_m as number)}m). Si estás bajo techo o estructura metálica, puedes mover el pin manualmente en el mapa para mayor precisión.
        </p>
      )}

      {/* Error message */}
      {errorMsg && (
        <p role="alert" className="text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
