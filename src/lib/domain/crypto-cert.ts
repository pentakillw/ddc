import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export interface CanonicalCertificatePayload {
  certificate_code: string;
  version: number;
  parent_certificate_id: string | null;
  organization_id: string;
  organization_name: string;
  project_id: string;
  project_name: string;
  front_name: string | null;
  sample_id: string;
  folio: string;
  sample_type: 'concrete' | 'soil' | 'general';
  sampled_at: string;
  verdict: 'approved' | 'approved_with_observations' | 'rejected';
  results: Array<Record<string, unknown>>;
  evidence_hashes?: Array<{
    id: string;
    entity_type: string;
    entity_id: string;
    sha256_hex: string;
    captured_at: string;
    lat: number | null;
    lng: number | null;
    accuracy_m: number | null;
    location_source: string;
  }>;
  rules_snapshot?: Record<string, unknown>;
  computed_values?: Record<string, unknown>;
  criteria_source?: string;
  legal_notice?: string;
  issued_by_name: string;
  issued_at: string;
}

function sortKeysRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysRecursively);
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    const sorted: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      if (v !== undefined) {
        sorted[k] = sortKeysRecursively(v);
      }
    }
    return sorted;
  }
  return value;
}

export function serializeCanonicalPayload(payload: Record<string, unknown>): string {
  return JSON.stringify(sortKeysRecursively(payload));
}

export function computeSha256Hex(payload: Record<string, unknown>): string {
  const canonicalJson = serializeCanonicalPayload(payload);
  return crypto.createHash('sha256').update(canonicalJson, 'utf8').digest('hex');
}

export function verifyCanonicalHash(
  payload: Record<string, unknown>,
  expectedHashHex: string
): { valid: boolean; recomputedHash: string } {
  const recomputedHash = computeSha256Hex(payload);
  if (!/^[a-f0-9]{64}$/i.test(expectedHashHex)) {
    return { valid: false, recomputedHash };
  }
  const a = Buffer.from(recomputedHash, 'hex');
  const b = Buffer.from(expectedHashHex.toLowerCase(), 'hex');
  if (a.length !== b.length) {
    return { valid: false, recomputedHash };
  }
  return {
    valid: crypto.timingSafeEqual(a, b),
    recomputedHash,
  };
}

export function generateVerifyToken(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `DDC-CERT-${datePart}-${randomPart}`;
}

export async function generateQrPngBuffer(verifyUrl: string): Promise<Buffer> {
  return QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 180,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}

export async function generateQrDataUrl(verifyUrl: string): Promise<string> {
  return QRCode.toDataURL(verifyUrl, {
    width: 180,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
}

export interface CertificatePdfInput {
  certificateCode: string;
  version: number;
  organizationName: string;
  projectName: string;
  projectLocation: string;
  frontName: string | null;
  sampleFolio: string;
  sampleType: string;
  verdictLabel: string;
  issuedByName: string;
  issuedAtIso: string;
  sha256Hash: string;
  verifyUrl: string;
  resultsSummary: Array<{ label: string; value: string; status: string }>;
  standardReference?: string | null;
  criteriaSource?: string | null;
  legalDisclaimer?: string | null;
}

function sanitizeWinAnsi(value: string): string {
  return value
    .replace(/≥/g, '>=')
    .replace(/≤/g, '<=')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
}

export async function generateCertificatePdfBytes(
  input: CertificatePdfInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const { width, height } = page.getSize();

  // Header band (DDC dark charcoal)
  page.drawRectangle({
    x: 0,
    y: height - 96,
    width,
    height: 96,
    color: rgb(0.07, 0.07, 0.08),
  });

  // Orange accent bar
  page.drawRectangle({
    x: 0,
    y: height - 101,
    width,
    height: 5,
    color: rgb(0.918, 0.345, 0.047),
  });

  // Embed official DDC emblem in header band when available
  let textStartX = 40;
  try {
    const emblemPath = path.join(process.cwd(), 'public', 'images', 'ddc-emblem.png');
    const emblemBytes = await fs.readFile(emblemPath);
    const emblemImg = await pdfDoc.embedPng(emblemBytes);
    const emblemSize = 68;
    page.drawImage(emblemImg, {
      x: 34,
      y: height - 82,
      width: emblemSize,
      height: emblemSize,
    });
    textStartX = 114;
  } catch {
    // Fallback gracefully to text-only header if asset is unavailable
  }

  page.drawText('DDC — DELEGACION DE LA CONSTRUCCION', {
    x: textStartX,
    y: height - 42,
    size: 15,
    font: fontBold,
    color: rgb(0.96, 0.62, 0.04),
  });

  page.drawText('CERTIFICADO OFICIAL DE CONTROL DE CALIDAD (INMUTABLE)', {
    x: textStartX,
    y: height - 62,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.9, 0.9, 0.92),
  });

  page.drawText(sanitizeWinAnsi(`Folio Certificado: ${input.certificateCode} (v${input.version})`), {
    x: textStartX,
    y: height - 80,
    size: 9,
    font: fontMono,
    color: rgb(0.75, 0.75, 0.78),
  });

  // Metadata section
  let y = height - 135;
  const drawField = (label: string, val: string) => {
    page.drawText(sanitizeWinAnsi(label), {
      x: 40,
      y,
      size: 9,
      font: fontBold,
      color: rgb(0.35, 0.38, 0.42),
    });
    page.drawText(sanitizeWinAnsi(val), {
      x: 195,
      y,
      size: 10,
      font: fontRegular,
      color: rgb(0.08, 0.09, 0.11),
    });
    y -= 20;
  };

  drawField('Organizacion / Laboratorio:', input.organizationName);
  drawField('Proyecto / Obra:', input.projectName);
  drawField('Ubicacion:', input.projectLocation);
  drawField('Frente de Obra:', input.frontName || 'General');
  drawField('Folio de Muestreo:', input.sampleFolio);
  drawField('Tipo de Control:', input.sampleType);
  drawField('Dictamen Tecnico:', input.verdictLabel);
  drawField('Criterios de Calculo:', input.criteriaSource || 'Configurado por la organizacion');
  if (input.standardReference) {
    drawField('Referencia Normativa:', input.standardReference);
  }
  drawField('Responsable Tecnico:', input.issuedByName);
  drawField('Fecha de Emision (UTC):', input.issuedAtIso);

  // Results table header
  y -= 14;
  page.drawText('RESULTADOS DE ENSAYOS Y VERIFICACION', {
    x: 40,
    y,
    size: 11,
    font: fontBold,
    color: rgb(0.07, 0.07, 0.08),
  });
  y -= 16;

  page.drawRectangle({
    x: 40,
    y: y - 4,
    width: width - 80,
    height: 20,
    color: rgb(0.94, 0.95, 0.96),
  });

  page.drawText('Concepto / Especimen', { x: 48, y: y + 2, size: 9, font: fontBold, color: rgb(0.15, 0.15, 0.18) });
  page.drawText('Resultado Medido', { x: 270, y: y + 2, size: 9, font: fontBold, color: rgb(0.15, 0.15, 0.18) });
  page.drawText('Criterio', { x: 445, y: y + 2, size: 9, font: fontBold, color: rgb(0.15, 0.15, 0.18) });
  y -= 24;

  const rows =
    input.resultsSummary.length > 0
      ? input.resultsSummary
      : [{ label: 'Inspeccion de campo', value: 'Registrada en sistema', status: input.verdictLabel }];

  for (const row of rows.slice(0, 14)) {
    page.drawText(sanitizeWinAnsi(row.label).slice(0, 36), { x: 48, y, size: 9, font: fontRegular, color: rgb(0.12, 0.12, 0.14) });
    page.drawText(sanitizeWinAnsi(row.value).slice(0, 28), { x: 270, y, size: 9, font: fontRegular, color: rgb(0.12, 0.12, 0.14) });
    page.drawText(sanitizeWinAnsi(row.status).slice(0, 18), { x: 445, y, size: 9, font: fontBold, color: rgb(0.12, 0.12, 0.14) });
    y -= 18;
  }

  // Legal disclaimer above cryptographic footer
  const disclaimerText =
    input.legalDisclaimer ||
    'DDC ejecuta calculos parametricos con los criterios definidos por el cliente y no reemplaza ni redistribuye normas vigentes.';
  page.drawText(sanitizeWinAnsi(disclaimerText).slice(0, 118), {
    x: 40,
    y: 168,
    size: 7.2,
    font: fontRegular,
    color: rgb(0.38, 0.4, 0.44),
  });

  // Cryptographic verification footer box
  const footerY = 48;
  page.drawRectangle({
    x: 40,
    y: footerY,
    width: width - 80,
    height: 112,
    borderColor: rgb(0.82, 0.84, 0.87),
    borderWidth: 1,
    color: rgb(0.98, 0.98, 0.99),
  });

  const qrBuffer = await generateQrPngBuffer(input.verifyUrl);
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  page.drawImage(qrImage, {
    x: width - 138,
    y: footerY + 12,
    width: 88,
    height: 88,
  });

  page.drawText('SELLO CRIPTOGRAFICO SHA-256 Y VERIFICACION PUBLICA', {
    x: 52,
    y: footerY + 90,
    size: 9,
    font: fontBold,
    color: rgb(0.918, 0.345, 0.047),
  });

  page.drawText(`Hash corto: ${input.sha256Hash.slice(0, 16)}...`, {
    x: 52,
    y: footerY + 72,
    size: 8.5,
    font: fontMono,
    color: rgb(0.1, 0.1, 0.12),
  });

  page.drawText(`SHA-256: ${input.sha256Hash.slice(0, 32)}`, {
    x: 52,
    y: footerY + 56,
    size: 7.5,
    font: fontMono,
    color: rgb(0.25, 0.27, 0.3),
  });
  page.drawText(`         ${input.sha256Hash.slice(32)}`, {
    x: 52,
    y: footerY + 45,
    size: 7.5,
    font: fontMono,
    color: rgb(0.25, 0.27, 0.3),
  });

  page.drawText(`Verificar en: ${input.verifyUrl}`, {
    x: 52,
    y: footerY + 24,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.15, 0.25, 0.45),
  });

  return pdfDoc.save();
}
