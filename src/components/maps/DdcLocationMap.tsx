'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import { Layers, MapPin, AlertTriangle, Crosshair } from 'lucide-react';
import type { LocationSource } from '@/lib/domain/types';
import {
  NEUTRAL_MAP_VIEWPORT,
  evaluateGeofence,
  formatCoordinates,
  formatDistanceMeters,
  hasValidCoordinates,
  resolveMapProviderConfig,
  type GeoCoordinates,
  type MapProviderKind,
} from '@/lib/geo';

export interface DdcLocationMapProps {
  /** Active point coordinates (project, front, inspection or test) */
  lat: number | null | undefined;
  lng: number | null | undefined;
  /** Optional base reference point (e.g. project or front center) */
  referenceLat?: number | null;
  referenceLng?: number | null;
  referenceLabel?: string | null;
  /** Optional geofence radius in meters around reference point (or active point if no reference) */
  geofenceRadiusM?: number | null;
  /** Allow clicking map or dragging pin to set/adjust coordinates */
  interactive?: boolean;
  /** Visual height class (default h-64) */
  heightClassName?: string;
  /** Map label for accessibility */
  ariaLabel?: string;
  /** Callback when user places or moves pin manually */
  onLocationChange?: (next: {
    lat: number;
    lng: number;
    location_source: LocationSource;
  }) => void;
  /** Optional explicit provider override ('osm' | 'mapbox' | 'auto') */
  provider?: 'osm' | 'mapbox' | 'auto';
}

export function DdcLocationMap({
  lat,
  lng,
  referenceLat = null,
  referenceLng = null,
  referenceLabel = null,
  geofenceRadiusM = null,
  interactive = true,
  heightClassName = 'h-64',
  ariaLabel = 'Mapa interactivo de ubicación DDC',
  onLocationChange,
  provider,
}: DdcLocationMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const tileLayerRef = useRef<import('leaflet').TileLayer | null>(null);
  const activeMarkerRef = useRef<import('leaflet').Marker | null>(null);
  const refMarkerRef = useRef<import('leaflet').Marker | null>(null);
  const geofenceCircleRef = useRef<import('leaflet').Circle | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const onChangeRef = useRef(onLocationChange);
  onChangeRef.current = onLocationChange;

  const providerConfig = useMemo(() => resolveMapProviderConfig(provider), [provider]);
  const [selectedProvider, setSelectedProvider] = useState<MapProviderKind>(
    providerConfig.activeProvider
  );
  const [tileError, setTileError] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const hasActivePoint = hasValidCoordinates(lat, lng);
  const hasRefPoint = hasValidCoordinates(referenceLat, referenceLng);

  const activePoint = useMemo<GeoCoordinates | null>(
    () => (hasActivePoint ? { lat: lat as number, lng: lng as number } : null),
    [hasActivePoint, lat, lng]
  );
  const refPoint = useMemo<GeoCoordinates | null>(
    () =>
      hasRefPoint
        ? { lat: referenceLat as number, lng: referenceLng as number }
        : null,
    [hasRefPoint, referenceLat, referenceLng]
  );

  const geofence = useMemo(
    () => evaluateGeofence(activePoint, refPoint, geofenceRadiusM),
    [activePoint, refPoint, geofenceRadiusM]
  );

  // Initialize Leaflet map client-side only (SSR safe)
  useEffect(() => {
    let cancelled = false;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      leafletRef.current = L;

      const initialCenter: [number, number] = activePoint
        ? [activePoint.lat, activePoint.lng]
        : refPoint
          ? [refPoint.lat, refPoint.lng]
          : [NEUTRAL_MAP_VIEWPORT.lat, NEUTRAL_MAP_VIEWPORT.lng];
      const initialZoom = activePoint || refPoint ? 16 : NEUTRAL_MAP_VIEWPORT.zoom;

      const map = L.map(containerRef.current, {
        center: initialCenter,
        zoom: initialZoom,
        zoomControl: true,
        attributionControl: true,
      });

      map.on('click', (ev: import('leaflet').LeafletMouseEvent) => {
        if (!interactive || !onChangeRef.current) return;
        const nextLat = Number(ev.latlng.lat.toFixed(6));
        const nextLng = Number(ev.latlng.lng.toFixed(6));
        onChangeRef.current({
          lat: nextLat,
          lng: nextLng,
          location_source: 'manual_pin',
        });
      });

      mapRef.current = map;
      setMapReady(true);
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      tileLayerRef.current = null;
      activeMarkerRef.current = null;
      refMarkerRef.current = null;
      geofenceCircleRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update tile layer when provider changes
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
      tileLayerRef.current = null;
    }
    setTileError(false);

    const useMapbox =
      selectedProvider === 'mapbox' && Boolean(providerConfig.mapboxToken);

    const tileUrl = useMapbox
      ? `https://api.mapbox.com/styles/v1/${providerConfig.mapboxStyle}/tiles/256/{z}/{x}/{y}@2x?access_token=${providerConfig.mapboxToken}`
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

    const attribution = useMapbox
      ? '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

    const layer = L.tileLayer(tileUrl, {
      attribution,
      maxZoom: 19,
    });

    layer.on('tileerror', () => {
      setTileError(true);
    });

    layer.addTo(map);
    tileLayerRef.current = layer;
  }, [mapReady, selectedProvider, providerConfig.mapboxToken, providerConfig.mapboxStyle]);

  // Sync markers, geofence circle, and camera view
  useEffect(() => {
    if (!mapReady || !mapRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const map = mapRef.current;

    // Reference marker (Project / Front base)
    if (refMarkerRef.current) {
      refMarkerRef.current.remove();
      refMarkerRef.current = null;
    }

    if (refPoint) {
      const refIcon = L.divIcon({
        className: 'ddc-ref-marker',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#0f172a;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.45);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      const marker = L.marker([refPoint.lat, refPoint.lng], {
        icon: refIcon,
        interactive: false,
      }).addTo(map);
      if (referenceLabel) {
        marker.bindTooltip(referenceLabel, { direction: 'top', offset: [0, -8] });
      }
      refMarkerRef.current = marker;
    }

    // Geofence circle
    if (geofenceCircleRef.current) {
      geofenceCircleRef.current.remove();
      geofenceCircleRef.current = null;
    }

    const circleCenter = refPoint ?? activePoint;
    if (circleCenter && typeof geofenceRadiusM === 'number' && geofenceRadiusM > 0) {
      const strokeColor =
        geofence.status === 'outside_radius'
          ? '#dc2626'
          : geofence.status === 'within_radius'
            ? '#059669'
            : '#ea580c';

      geofenceCircleRef.current = L.circle([circleCenter.lat, circleCenter.lng], {
        radius: geofenceRadiusM,
        color: strokeColor,
        weight: 2,
        fillColor: strokeColor,
        fillOpacity: 0.12,
        dashArray: '6 4',
      }).addTo(map);
    }

    // Active pin marker
    if (activeMarkerRef.current) {
      activeMarkerRef.current.remove();
      activeMarkerRef.current = null;
    }

    if (activePoint) {
      const activeIcon = L.divIcon({
        className: 'ddc-active-marker',
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:#ea580c;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(234,88,12,0.55);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:9999px;background:#ffffff;"></div></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      const marker = L.marker([activePoint.lat, activePoint.lng], {
        icon: activeIcon,
        draggable: interactive,
      }).addTo(map);

      if (interactive) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeRef.current?.({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
            location_source: 'manual_pin',
          });
        });
      }

      activeMarkerRef.current = marker;
      map.setView([activePoint.lat, activePoint.lng], Math.max(map.getZoom(), 16), {
        animate: true,
      });
    } else if (refPoint) {
      map.setView([refPoint.lat, refPoint.lng], 15, { animate: true });
    }
  }, [
    mapReady,
    activePoint,
    refPoint,
    referenceLabel,
    geofenceRadiusM,
    geofence.status,
    interactive,
  ]);

  function handleRecenter() {
    if (!mapRef.current) return;
    if (activePoint) {
      mapRef.current.setView([activePoint.lat, activePoint.lng], 17, { animate: true });
    } else if (refPoint) {
      mapRef.current.setView([refPoint.lat, refPoint.lng], 16, { animate: true });
    }
  }

  return (
    <div
      className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm"
      role="region"
      aria-label={ariaLabel}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="h-4 w-4 shrink-0 text-orange-600" aria-hidden="true" />
          <span className="font-mono font-semibold text-slate-800 truncate">
            {formatCoordinates(lat, lng)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {geofence.status !== 'unconfigured' && (
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                geofence.status === 'within_radius'
                  ? 'bg-emerald-100 text-emerald-900'
                  : 'bg-red-100 text-red-900'
              }`}
            >
              {geofence.status === 'within_radius'
                ? `Dentro de radio (${formatDistanceMeters(geofence.distanceMeters)})`
                : `Fuera de radio (${formatDistanceMeters(geofence.distanceMeters)})`}
            </span>
          )}

          {(activePoint || refPoint) && (
            <button
              type="button"
              onClick={handleRecenter}
              title="Centrar mapa en el pin"
              aria-label="Centrar mapa en el pin"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <div className="inline-flex items-center rounded-md border border-slate-300 bg-white p-0.5">
            <Layers className="h-3.5 w-3.5 mx-1.5 text-slate-500" aria-hidden="true" />
            <button
              type="button"
              onClick={() => setSelectedProvider('osm')}
              className={`rounded px-2 py-1 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                selectedProvider === 'osm'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              OSM
            </button>
            <button
              type="button"
              disabled={!providerConfig.mapboxToken}
              onClick={() => setSelectedProvider('mapbox')}
              title={
                providerConfig.mapboxToken
                  ? 'Usar proveedor Mapbox'
                  : 'Requiere NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN'
              }
              className={`rounded px-2 py-1 text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:opacity-40 disabled:cursor-not-allowed ${
                selectedProvider === 'mapbox'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Mapbox
            </button>
          </div>
        </div>
      </div>

      {/* Fallback or tile error notice */}
      {(providerConfig.fallbackNotice || tileError) && (
        <div
          role="status"
          className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          <span>
            {tileError
              ? 'No fue posible cargar mosaicos del mapa (sin red o proveedor bloqueado). Puedes seguir capturando GPS o ingresando coordenadas manualmente.'
              : providerConfig.fallbackNotice}
          </span>
        </div>
      )}

      {/* Map Canvas */}
      <div className={`relative w-full ${heightClassName} bg-slate-100`}>
        <div ref={containerRef} className="h-full w-full z-0" />

        {!hasActivePoint && !hasRefPoint && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[400] rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs text-slate-700 shadow-sm">
            {interactive
              ? 'Sin ubicación registrada aún. Usa "Capturar GPS" o haz clic en el mapa para colocar el pin.'
              : 'Este registro no cuenta con coordenadas geográficas guardadas.'}
          </div>
        )}
      </div>

      {/* Interactive hint footer */}
      {interactive && (
        <div className="border-t border-slate-100 bg-white px-3 py-1.5 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>Haz clic en el mapa o arrastra el pin naranja para ajustar el punto exacto.</span>
          {geofenceRadiusM && geofenceRadiusM > 0 ? (
            <span className="font-mono text-slate-700">Geocerca: {Math.round(geofenceRadiusM)} m</span>
          ) : null}
        </div>
      )}
    </div>
  );
}
