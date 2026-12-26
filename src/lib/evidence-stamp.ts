import type { LocationSource } from '@/lib/domain/types';
import { LOCATION_SOURCE_LABELS, formatCoordinates } from '@/lib/geo';

export interface EvidenceStampMetadata {
  referenceCode: string;
  projectName: string;
  frontName?: string | null;
  lat: number | null;
  lng: number | null;
  accuracyM: number | null;
  locationSource: LocationSource;
  capturedAt: Date;
  sha256Hex: string;
}

/**
 * Formats a Date into America/Mexico_City local timestamp for technical stamps.
 */
export function formatMexicoCityTimestamp(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return 'Fecha no disponible';

  const formatted = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);

  return `${formatted} (CDMX)`;
}

/**
 * Computes SHA-256 hex digest of an unaltered Blob/File using Web Crypto API.
 */
export async function computeFileSha256Hex(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

function loadImageElement(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo decodificar la imagen para aplicar el sello técnico.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Generates a derived JPEG image with a dark technical DDC metadata band at the bottom,
 * keeping the original file completely untouched for cryptographic integrity.
 */
export async function renderStampedEvidenceImage(
  file: Blob,
  meta: EvidenceStampMetadata
): Promise<Blob> {
  const img = await loadImageElement(file);

  // Cap derived image max dimension to 1600px for crisp mobile/report rendering without huge payloads
  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const width = Math.max(480, Math.round((img.naturalWidth || 800) * scale));
  const photoHeight = Math.max(320, Math.round((img.naturalHeight || 600) * scale));
  const bandHeight = Math.max(112, Math.round(width * 0.13));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = photoHeight + bandHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto gráfico Canvas 2D no disponible en este navegador.');
  }

  // Draw original photo
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, photoHeight + bandHeight);
  ctx.drawImage(img, 0, 0, width, photoHeight);

  // Orange accent divider line
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, photoHeight, width, 4);

  // Technical stamp band background
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, photoHeight + 4, width, bandHeight - 4);

  const padX = Math.max(14, Math.round(width * 0.02));
  const baseFont = Math.max(11, Math.min(18, Math.round(width * 0.0155)));
  const smallFont = Math.max(10, Math.round(baseFont * 0.85));

  // Brand mark (top-left of band)
  const y1 = photoHeight + 4 + Math.round(bandHeight * 0.28);
  const y2 = photoHeight + 4 + Math.round(bandHeight * 0.56);
  const y3 = photoHeight + 4 + Math.round(bandHeight * 0.83);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fb923c';
  ctx.font = `700 ${baseFont}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText(`DDC · ${meta.referenceCode}`, padX, y1);

  // Timestamp (top-right of band)
  const timestampText = formatMexicoCityTimestamp(meta.capturedAt);
  ctx.fillStyle = '#f8fafc';
  ctx.font = `600 ${smallFont}px ui-monospace, SFMono-Regular, monospace`;
  const tsWidth = ctx.measureText(timestampText).width;
  ctx.fillText(timestampText, Math.max(padX, width - padX - tsWidth), y1);

  // Project / Front line
  const projectLabel = meta.frontName
    ? `${meta.projectName} · Frente: ${meta.frontName}`
    : meta.projectName;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `500 ${smallFont}px ui-sans-serif, system-ui, sans-serif`;
  ctx.fillText(projectLabel.slice(0, 80), padX, y2);

  // GPS + Accuracy + Source line
  const coordsLabel = formatCoordinates(meta.lat, meta.lng);
  const accLabel =
    meta.accuracyM !== null && Number.isFinite(meta.accuracyM)
      ? `±${Math.round(meta.accuracyM)}m`
      : 'Sin precisión GPS';
  const sourceLabel = LOCATION_SOURCE_LABELS[meta.locationSource];
  const geoLine = `GPS: ${coordsLabel} · ${accLabel} · ${sourceLabel}`;

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 ${smallFont}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText(geoLine.slice(0, 92), padX, y3);

  // SHA-256 short fingerprint (bottom-right)
  const hashTag = `SHA-256: ${meta.sha256Hex.slice(0, 14)}…`;
  const hashWidth = ctx.measureText(hashTag).width;
  if (width - padX - hashWidth > padX + ctx.measureText(geoLine.slice(0, 56)).width + 12) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(hashTag, width - padX - hashWidth, y3);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('No se pudo exportar la imagen derivada con sello técnico.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      0.86
    );
  });
}
