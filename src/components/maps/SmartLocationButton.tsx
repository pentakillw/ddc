'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  LocateFixed,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  RotateCcw,
  ShieldAlert,
  RefreshCw,
  X,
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

type GeoPermissionState = 'granted' | 'prompt' | 'denied' | 'unknown';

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
  const [permissionState, setPermissionState] = useState<GeoPermissionState>('unknown');
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [deniedDetail, setDeniedDetail] = useState<string | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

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

  const requestPosition = useCallback((highAccuracy: boolean) => {
    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setErrorMsg(
        'Este dispositivo o navegador no soporta geolocalización GPS.'
      );
      setLocating(false);
      return;
    }

    if (!window.isSecureContext) {
      setErrorMsg(
        'La captura GPS requiere una conexión segura (HTTPS). Abre DDC mediante https:// para habilitar el permiso de ubicación.'
      );
      setLocating(false);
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

        onChangeRef.current({
          lat: nextLat,
          lng: nextLng,
          accuracy_m: nextAcc,
          location_source: 'gps',
        });
        setPermissionState('granted');
        setShowPermissionModal(false);
        setDeniedDetail(null);
        setErrorMsg(null);
        setLocating(false);
      },
      (err) => {
        // On desktop PCs without hardware GPS, highAccuracy can timeout or fail with POSITION_UNAVAILABLE.
        // Automatically retry once using standard network/Wi-Fi triangulation before failing.
        if (highAccuracy && (err.code === err.POSITION_UNAVAILABLE || err.code === err.TIMEOUT)) {
          requestPosition(false);
          return;
        }

        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionState('denied');
          const rawMsg = (err.message || '').toLowerCase();
          if (rawMsg.includes('permissions policy') || rawMsg.includes('feature policy')) {
            setDeniedDetail(
              'El navegador bloqueó el GPS por política de permisos en caché. Recarga la página (Ctrl+Shift+R) y vuelve a intentarlo.'
            );
          } else {
            setDeniedDetail(
              'Tu navegador o sistema operativo tiene bloqueado el acceso a la ubicación para este sitio.'
            );
          }
          setShowPermissionModal(true);
          setErrorMsg(
            'Permiso de ubicación obligatorio para usar Capturar GPS. Autoriza el acceso a tu ubicación para continuar.'
          );
        } else if (err.code === err.TIMEOUT) {
          setErrorMsg(
            'Tiempo agotado al obtener señal GPS. Intenta nuevamente a cielo abierto o verifica que el servicio de ubicación del equipo esté encendido.'
          );
        } else {
          setErrorMsg(
            'No fue posible obtener la señal de ubicación en este equipo. Verifica que la ubicación de Windows/móvil esté activada y vuelve a intentar.'
          );
        }
      },
      {
        enableHighAccuracy: highAccuracy,
        timeout: highAccuracy ? 12000 : 10000,
        maximumAge: highAccuracy ? 0 : 60000,
      }
    );
  }, []);

  // Observe live browser geolocation permission changes so granting permission auto-captures GPS
  useEffect(() => {
    if (typeof window === 'undefined' || !('permissions' in navigator)) return;
    let active = true;
    let permStatus: PermissionStatus | null = null;

    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (!active) return;
        permStatus = status;
        setPermissionState(status.state as GeoPermissionState);

        status.onchange = () => {
          if (!active) return;
          const nextState = status.state as GeoPermissionState;
          setPermissionState(nextState);
          if (nextState === 'granted') {
            setShowPermissionModal(false);
            setDeniedDetail(null);
            setErrorMsg(null);
            requestPosition(true);
          }
        };
      })
      .catch(() => {
        // Safari/older browsers may not support permissions.query('geolocation')
      });

    return () => {
      active = false;
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [requestPosition]);

  async function handleCaptureGps() {
    setErrorMsg(null);
    setConfirmed(false);

    if (typeof window === 'undefined' || !('geolocation' in navigator)) {
      setErrorMsg(
        'Este dispositivo o navegador no soporta geolocalización GPS.'
      );
      return;
    }

    // Re-check live permission state before calling geolocation
    if ('permissions' in navigator) {
      try {
        const status = await navigator.permissions.query({ name: 'geolocation' });
        const liveState = status.state as GeoPermissionState;
        setPermissionState(liveState);
        if (liveState === 'denied') {
          setDeniedDetail(
            'El navegador tiene configurado el permiso de ubicación en "Bloquear" para este sitio.'
          );
          setShowPermissionModal(true);
          setErrorMsg(
            'Debes habilitar el permiso de ubicación en tu navegador para usar la captura GPS.'
          );
          return;
        }
      } catch {
        // Proceed directly to getCurrentPosition
      }
    }

    requestPosition(true);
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

        {permissionState === 'denied' && (
          <button
            type="button"
            onClick={() => setShowPermissionModal(true)}
            className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-100 px-2.5 py-0.5 font-bold text-red-900 hover:bg-red-200"
          >
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Permiso GPS bloqueado · Activar</span>
          </button>
        )}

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
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-900 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <span>{errorMsg}</span>
          {permissionState === 'denied' && (
            <button
              type="button"
              onClick={() => setShowPermissionModal(true)}
              className="font-bold underline text-red-950 hover:text-orange-700"
            >
              Ver cómo habilitar GPS
            </button>
          )}
        </div>
      )}

      {/* Mandatory Permission Gate Modal when GPS is blocked */}
      {showPermissionModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ddc-geo-perm-title"
          className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-700">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="ddc-geo-perm-title" className="text-base font-extrabold text-slate-900">
                    Permiso de ubicación obligatorio
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Para usar la captura GPS de DDC debes autorizar el acceso a tu ubicación en el navegador.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPermissionModal(false)}
                aria-label="Cerrar ventana"
                className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {deniedDetail && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                {deniedDetail}
              </p>
            )}

            <ol className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-800">
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                  1
                </span>
                <span>
                  Haz clic en el <strong>icono de ajustes / candado</strong> a la izquierda de la barra de direcciones (<code className="font-mono">delegacionddc.vercel.app</code>).
                </span>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                  2
                </span>
                <span>
                  En <strong>Ubicación (Location)</strong> cambia el permiso a <strong>Permitir</strong> (o restablece permisos del sitio).
                </span>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                  3
                </span>
                <span>
                  En Windows/Android/iOS verifica que el interruptor de <strong>Servicios de Ubicación</strong> del dispositivo esté encendido. Al autorizarlo, DDC capturará tu posición automáticamente.
                </span>
              </li>
            </ol>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
              <button
                type="button"
                onClick={() => setShowPermissionModal(false)}
                className="min-h-[44px] rounded-lg border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={locating}
                onClick={() => requestPosition(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-xs font-semibold text-white hover:bg-orange-700 disabled:opacity-50"
              >
                {locating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Ya autoricé el permiso · Reintentar GPS</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
