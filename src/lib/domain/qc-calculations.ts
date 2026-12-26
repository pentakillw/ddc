import type { RncStatus, SampleStatus, UserRole } from './types';

const KN_TO_KGF = 101.971621;
const KG_CM2_TO_MPA = 0.0980665;

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function calculateCylinderAreaCm2(diameterCm = 15): number {
  if (diameterCm <= 0) {
    throw new Error('Cylinder diameter must be greater than zero.');
  }
  const radius = diameterCm / 2;
  return roundTo(Math.PI * radius * radius, 4);
}

export interface ConcreteCalculationInput {
  loadKn: number;
  diameterCm?: number;
  areaCm2?: number;
  targetFcKgCm2: number;
  ageDays: number;
}

export interface ConcreteCalculationResult {
  areaCm2: number;
  loadKgf: number;
  resultFcKgCm2: number;
  resultFcMpa: number;
  resultPctFc: number;
  requiredPctForAge: number;
  pass: boolean;
}

export function getRequiredConcretePctByAge(ageDays: number): number {
  if (ageDays >= 28) return 100;
  if (ageDays >= 14) return 85;
  if (ageDays >= 7) return 70;
  return 50;
}

export function calculateConcreteCompression(
  input: ConcreteCalculationInput
): ConcreteCalculationResult {
  if (input.loadKn < 0) {
    throw new Error('Load in kN cannot be negative.');
  }
  if (input.targetFcKgCm2 <= 0) {
    throw new Error('Target f\'c must be greater than zero.');
  }

  const areaCm2 =
    input.areaCm2 && input.areaCm2 > 0
      ? roundTo(input.areaCm2, 4)
      : calculateCylinderAreaCm2(input.diameterCm ?? 15);

  const loadKgf = input.loadKn * KN_TO_KGF;
  const resultFcKgCm2 = roundTo(loadKgf / areaCm2, 2);
  const resultFcMpa = roundTo(resultFcKgCm2 * KG_CM2_TO_MPA, 2);
  const resultPctFc = roundTo((resultFcKgCm2 / input.targetFcKgCm2) * 100, 2);
  const requiredPctForAge = getRequiredConcretePctByAge(input.ageDays);
  const pass = resultPctFc >= requiredPctForAge;

  return {
    areaCm2,
    loadKgf: roundTo(loadKgf, 2),
    resultFcKgCm2,
    resultFcMpa,
    resultPctFc,
    requiredPctForAge,
    pass,
  };
}

export function generateConcreteBreakSchedule(
  sampledAtIso: string,
  ages: number[] = [7, 14, 28]
): Array<{ ageDays: number; scheduledBreakDate: string }> {
  const baseDate = new Date(sampledAtIso);
  if (Number.isNaN(baseDate.getTime())) {
    throw new Error('Invalid sampling date.');
  }

  return ages.map((ageDays) => {
    const breakDate = new Date(baseDate.getTime());
    breakDate.setUTCDate(breakDate.getUTCDate() + ageDays);
    return {
      ageDays,
      scheduledBreakDate: breakDate.toISOString().slice(0, 10),
    };
  });
}

export interface SoilCompactionInput {
  pvsmLabKgM3: number;
  fieldPvsKgM3: number;
  minCompactionPct?: number;
}

export interface SoilCompactionResult {
  compactionPct: number;
  minCompactionPct: number;
  pass: boolean;
}

export function calculateSoilCompaction(
  input: SoilCompactionInput
): SoilCompactionResult {
  if (input.pvsmLabKgM3 <= 0 || input.fieldPvsKgM3 <= 0) {
    throw new Error('PVSM lab and field PVS must be greater than zero.');
  }

  const minCompactionPct = input.minCompactionPct ?? 95;
  const compactionPct = roundTo((input.fieldPvsKgM3 / input.pvsmLabKgM3) * 100, 2);
  const pass = compactionPct >= minCompactionPct;

  return {
    compactionPct,
    minCompactionPct,
    pass,
  };
}

// -----------------------------------------------------------------------------
// QC Domain State Machine Guard (qc-domain-guard)
// -----------------------------------------------------------------------------

const ALLOWED_SAMPLE_TRANSITIONS: Record<SampleStatus, SampleStatus[]> = {
  draft: ['sampled'],
  sampled: ['testing'],
  testing: ['pending_review'],
  pending_review: ['testing'], // Certification must occur exclusively via /api/certificates
  certified: [], // Immutable once certified
};

const TRANSITION_ROLE_MATRIX: Record<string, UserRole[]> = {
  'draft->sampled': ['admin', 'field_tech', 'technical_manager'],
  'sampled->testing': ['admin', 'lab_tech', 'technical_manager'],
  'testing->pending_review': ['admin', 'lab_tech', 'technical_manager'],
  'pending_review->certified': ['admin', 'technical_manager'],
  'pending_review->testing': ['admin', 'technical_manager'],
};

export function isSampleLocked(status: SampleStatus): boolean {
  return status === 'certified';
}

export function getNextSampleStatuses(current: SampleStatus): SampleStatus[] {
  return ALLOWED_SAMPLE_TRANSITIONS[current] ?? [];
}

export function canTransitionSampleStatus(
  from: SampleStatus,
  to: SampleStatus,
  role?: UserRole
): { allowed: boolean; reason?: string } {
  if (from === 'certified') {
    return {
      allowed: false,
      reason: 'El registro ya está certificado y bloqueado. Emite una revisión v2+ en Certificados.',
    };
  }

  const nextOptions = ALLOWED_SAMPLE_TRANSITIONS[from] ?? [];
  if (!nextOptions.includes(to)) {
    return {
      allowed: false,
      reason: `Transición inválida de "${from}" a "${to}".`,
    };
  }

  if (role) {
    const key = `${from}->${to}`;
    const allowedRoles = TRANSITION_ROLE_MATRIX[key] ?? [];
    if (!allowedRoles.includes(role)) {
      return {
        allowed: false,
        reason: `El rol "${role}" no tiene permisos para ejecutar la transición ${from} → ${to}.`,
      };
    }
  }

  return { allowed: true };
}

export function canCloseRnc(
  status: RncStatus,
  rootCause: string | null | undefined,
  correctiveAction: string | null | undefined
): { allowed: boolean; reason?: string } {
  if (status === 'closed') {
    return { allowed: false, reason: 'La No Conformidad ya se encuentra cerrada.' };
  }
  if (!rootCause || rootCause.trim().length < 3) {
    return { allowed: false, reason: 'Debes capturar la causa raíz antes de cerrar la RNC.' };
  }
  if (!correctiveAction || correctiveAction.trim().length < 3) {
    return {
      allowed: false,
      reason: 'Debes capturar el plan de acción correctiva antes de cerrar la RNC.',
    };
  }
  return { allowed: true };
}

export const SAMPLE_STATUS_LABELS: Record<SampleStatus, string> = {
  draft: 'Borrador',
  sampled: 'Muestreado en Campo',
  testing: 'En Curado / Ensayo',
  pending_review: 'Pendiente de Revisión',
  certified: 'Emitido / Certificado',
};

export const SAMPLE_VERDICT_LABELS: Record<string, string> = {
  pending: 'En Proceso',
  approved: 'Aprobado',
  approved_with_observations: 'Con Observaciones',
  rejected: 'No Conforme (RNC)',
};

export const RNC_STATUS_LABELS: Record<RncStatus, string> = {
  open: 'Abierta',
  in_progress: 'En Proceso',
  in_review: 'En Revisión',
  closed: 'Cerrada',
};

export const RNC_SEVERITY_LABELS: Record<string, string> = {
  low: 'Baja',
  medium: 'Media',
  high: 'Alta',
  critical: 'Crítica',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  field_tech: 'Técnico de Campo',
  lab_tech: 'Laboratorista',
  technical_manager: 'Responsable Técnico',
  client_viewer: 'Cliente (Lectura)',
};
