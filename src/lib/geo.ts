import type { LocationSource } from '@/lib/domain/types';

export type MapProviderKind = 'osm' | 'mapbox';
export type GeofenceStatus = 'within_radius' | 'outside_radius' | 'unconfigured';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface CapturedLocation {
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  location_source: LocationSource;
}

export interface MapProviderConfig {
  requestedProvider: 'osm' | 'mapbox' | 'auto';
  activeProvider: MapProviderKind;
  mapboxToken: string | null;
  mapboxStyle: string;
  fallbackNotice: string | null;
}

export const LOCATION_SOURCE_LABELS: Record<LocationSource, string> = {
  gps: 'GPS en campo',
  manual_pin: 'Pin manual',
  project_default: 'Ubicación base de obra',
};

/**
 * Neutral default viewport center when an entity has no saved coordinates yet.
 * Used ONLY for map camera framing — never persisted as entity data (Zero Demo Data).
 */
export const NEUTRAL_MAP_VIEWPORT = {
  lat: 23.6345,
  lng: -102.5528,
  zoom: 5,
} as const;

export function hasValidCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined
): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Great-circle Haversine distance in meters between two WGS84 points.
 */
export function haversineDistanceMeters(a: GeoCoordinates, b: GeoCoordinates): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 10) / 10;
}

export function evaluateGeofence(
  point: GeoCoordinates | null,
  center: GeoCoordinates | null,
  radiusMeters: number | null | undefined
): { status: GeofenceStatus; distanceMeters: number | null } {
  if (
    !point ||
    !center ||
    typeof radiusMeters !== 'number' ||
    !Number.isFinite(radiusMeters) ||
    radiusMeters <= 0
  ) {
    return { status: 'unconfigured', distanceMeters: null };
  }

  const distanceMeters = haversineDistanceMeters(point, center);
  return {
    status: distanceMeters <= radiusMeters ? 'within_radius' : 'outside_radius',
    distanceMeters,
  };
}

export function formatCoordinates(
  lat: number | null | undefined,
  lng: number | null | undefined
): string {
  if (!hasValidCoordinates(lat, lng)) {
    return 'Sin coordenadas';
  }
  return `${(lat as number).toFixed(6)}, ${(lng as number).toFixed(6)}`;
}

export function formatDistanceMeters(meters: number | null | undefined): string {
  if (typeof meters !== 'number' || !Number.isFinite(meters)) return '—';
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}

export function resolveMapProviderConfig(
  preferredProvider?: 'osm' | 'mapbox' | 'auto'
): MapProviderConfig {
  const envProviderRaw = (
    preferredProvider ??
    process.env.NEXT_PUBLIC_MAP_PROVIDER ??
    'auto'
  ).toLowerCase();

  const requestedProvider: 'osm' | 'mapbox' | 'auto' =
    envProviderRaw === 'mapbox'
      ? 'mapbox'
      : envProviderRaw === 'osm'
        ? 'osm'
        : 'auto';

  const token = (process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? '').trim() || null;
  const style = (process.env.NEXT_PUBLIC_MAPBOX_STYLE ?? 'mapbox/streets-v12').trim();

  if (requestedProvider === 'mapbox') {
    if (token) {
      return {
        requestedProvider,
        activeProvider: 'mapbox',
        mapboxToken: token,
        mapboxStyle: style,
        fallbackNotice: null,
      };
    }
    return {
      requestedProvider,
      activeProvider: 'osm',
      mapboxToken: null,
      mapboxStyle: style,
      fallbackNotice:
        'Mapbox seleccionado sin token (NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN). Usando mapa OpenStreetMap (OSM) automáticamente.',
    };
  }

  if (requestedProvider === 'auto' && token) {
    return {
      requestedProvider,
      activeProvider: 'mapbox',
      mapboxToken: token,
      mapboxStyle: style,
      fallbackNotice: null,
    };
  }

  return {
    requestedProvider,
    activeProvider: 'osm',
    mapboxToken: token,
    mapboxStyle: style,
    fallbackNotice: null,
  };
}
