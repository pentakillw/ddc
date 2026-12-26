export interface PlanDefinition {
  id?: string;
  slug: string;
  name: string;
  tagline: string;
  monthlyPriceMxn: number;
  annualPriceMxn: number;
  currency: 'MXN';
  maxProjects: number | null;
  maxFronts: number | null;
  maxUsers: number | null;
  maxCertificatesMonth: number | null;
  supportTier: string;
  features: string[];
  highlighted?: boolean;
  sortOrder: number;
}

export const DEFAULT_PLANS: PlanDefinition[] = [
  {
    slug: 'obra-esencial',
    name: 'Obra / Esencial',
    tagline:
      'Para constructoras y residencias con control de calidad en campo y certificados trazables.',
    monthlyPriceMxn: 2900,
    annualPriceMxn: 29000,
    currency: 'MXN',
    maxProjects: 3,
    maxFronts: 12,
    maxUsers: 8,
    maxCertificatesMonth: 120,
    supportTier: 'Soporte por ticket en horario laboral CDMX',
    features: [
      'Hasta 3 obras activas y 12 frentes de trabajo',
      'Hasta 8 usuarios con roles personalizados (RBAC)',
      '120 certificados inmutables SHA-256 + QR al mes',
      'Módulos de Concreto, Terracerías y RNC',
      'Verificador público QR en /verify/[code]',
    ],
    sortOrder: 1,
  },
  {
    slug: 'supervision-pro',
    name: 'Supervisión Pro',
    tagline:
      'Para firmas de supervisión, gerencias de proyecto y operaciones multifrente.',
    monthlyPriceMxn: 6900,
    annualPriceMxn: 69000,
    currency: 'MXN',
    maxProjects: 12,
    maxFronts: 60,
    maxUsers: 30,
    maxCertificatesMonth: 600,
    supportTier: 'Soporte prioritario en horario laboral CDMX',
    features: [
      'Hasta 12 obras activas y 60 frentes de trabajo',
      'Hasta 30 usuarios con matriz granular de permisos',
      '600 certificados inmutables SHA-256 + QR al mes',
      'Revisiones versionadas de certificados y bitácora',
      'Exportación PDF con sello criptográfico y QR',
    ],
    highlighted: true,
    sortOrder: 2,
  },
  {
    slug: 'laboratorio-corporativo',
    name: 'Laboratorio & Corporativo',
    tagline:
      'Para laboratorios acreditados, concesionarias e infraestructura a gran escala.',
    monthlyPriceMxn: 14900,
    annualPriceMxn: 149000,
    currency: 'MXN',
    maxProjects: null,
    maxFronts: null,
    maxUsers: null,
    maxCertificatesMonth: null,
    supportTier: 'Soporte dedicado en horario laboral CDMX + onboarding',
    features: [
      'Obras, frentes y usuarios ilimitados',
      'Emisión ilimitada de certificados SHA-256 + QR',
      'Roles personalizados granulares por módulo y frente',
      'Seguimiento técnico prioritario y capacitación inicial',
      'Integración de facturación y auditoría extendida',
    ],
    sortOrder: 3,
  },
];

export function formatMxn(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPlanLimit(value: number | null, unit: string): string {
  if (value === null) return 'Ilimitado';
  return `${value.toLocaleString('es-MX')} ${unit}`;
}
