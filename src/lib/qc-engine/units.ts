/**
 * Pure unit conversion utilities for DDC Parametric QC Engine.
 * Supports exact conversion between Metric (SI / MKS) and Imperial (US Customary)
 * with explicit deterministic rounding.
 */

export const UNIT_FACTORS = {
  // Force
  KN_TO_KGF: 101.97162129779,
  KGF_TO_KN: 0.00980665,
  KN_TO_LBF: 224.80894309971,
  LBF_TO_KN: 0.0044482216152605,
  KIP_TO_LBF: 1000,
  KIP_TO_KN: 4.4482216152605,
  KN_TO_KIP: 0.22480894309971,

  // Length
  IN_TO_CM: 2.54,
  CM_TO_IN: 1 / 2.54,
  CM_TO_MM: 10,
  MM_TO_CM: 0.1,
  IN_TO_MM: 25.4,
  MM_TO_IN: 1 / 25.4,

  // Area
  IN2_TO_CM2: 6.4516,
  CM2_TO_IN2: 1 / 6.4516,

  // Stress / Pressure
  KG_CM2_TO_MPA: 0.0980665,
  MPA_TO_KG_CM2: 10.197162129779,
  KG_CM2_TO_PSI: 14.22334330712,
  PSI_TO_KG_CM2: 0.070306957964017,
  MPA_TO_PSI: 145.03773773,
  PSI_TO_MPA: 0.006894757293168,

  // Density / Unit Weight
  KG_M3_TO_G_CM3: 0.001,
  G_CM3_TO_KG_M3: 1000,
  KG_M3_TO_PCF: 0.062427960576145,
  PCF_TO_KG_M3: 16.01846337396,
  G_CM3_TO_PCF: 62.427960576145,
  PCF_TO_G_CM3: 0.01601846337396,
} as const;

export function roundTo(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) {
    throw new Error('Cannot round non-finite numeric value.');
  }
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

// --- Force conversions ---
export function knToKgf(kn: number, decimals = 2): number {
  return roundTo(kn * UNIT_FACTORS.KN_TO_KGF, decimals);
}

export function kgfToKn(kgf: number, decimals = 4): number {
  return roundTo(kgf * UNIT_FACTORS.KGF_TO_KN, decimals);
}

export function knToLbf(kn: number, decimals = 2): number {
  return roundTo(kn * UNIT_FACTORS.KN_TO_LBF, decimals);
}

export function lbfToKn(lbf: number, decimals = 4): number {
  return roundTo(lbf * UNIT_FACTORS.LBF_TO_KN, decimals);
}

export function knToKip(kn: number, decimals = 3): number {
  return roundTo(kn * UNIT_FACTORS.KN_TO_KIP, decimals);
}

export function kipToKn(kip: number, decimals = 4): number {
  return roundTo(kip * UNIT_FACTORS.KIP_TO_KN, decimals);
}

export type ForceUnit = 'kN' | 'kgf' | 'lbf' | 'kip';

export function convertForceToKn(value: number, unit: ForceUnit): number {
  switch (unit) {
    case 'kN':
      return value;
    case 'kgf':
      return value * UNIT_FACTORS.KGF_TO_KN;
    case 'lbf':
      return value * UNIT_FACTORS.LBF_TO_KN;
    case 'kip':
      return value * UNIT_FACTORS.KIP_TO_KN;
  }
}

// --- Length & Area conversions ---
export type LengthUnit = 'cm' | 'mm' | 'in';

export function convertLengthToCm(value: number, unit: LengthUnit): number {
  switch (unit) {
    case 'cm':
      return value;
    case 'mm':
      return value * UNIT_FACTORS.MM_TO_CM;
    case 'in':
      return value * UNIT_FACTORS.IN_TO_CM;
  }
}

export function cmToIn(cm: number, decimals = 3): number {
  return roundTo(cm * UNIT_FACTORS.CM_TO_IN, decimals);
}

export function inToCm(inches: number, decimals = 3): number {
  return roundTo(inches * UNIT_FACTORS.IN_TO_CM, decimals);
}

export function cm2ToIn2(cm2: number, decimals = 4): number {
  return roundTo(cm2 * UNIT_FACTORS.CM2_TO_IN2, decimals);
}

// --- Stress / Pressure conversions ---
export type StressUnit = 'kg/cm2' | 'MPa' | 'psi';

export function convertStressToKgCm2(value: number, unit: StressUnit): number {
  switch (unit) {
    case 'kg/cm2':
      return value;
    case 'MPa':
      return value * UNIT_FACTORS.MPA_TO_KG_CM2;
    case 'psi':
      return value * UNIT_FACTORS.PSI_TO_KG_CM2;
  }
}

export function kgCm2ToMpa(kgCm2: number, decimals = 2): number {
  return roundTo(kgCm2 * UNIT_FACTORS.KG_CM2_TO_MPA, decimals);
}

export function kgCm2ToPsi(kgCm2: number, decimals = 1): number {
  return roundTo(kgCm2 * UNIT_FACTORS.KG_CM2_TO_PSI, decimals);
}

export function psiToKgCm2(psi: number, decimals = 2): number {
  return roundTo(psi * UNIT_FACTORS.PSI_TO_KG_CM2, decimals);
}

export function mpaToPsi(mpa: number, decimals = 1): number {
  return roundTo(mpa * UNIT_FACTORS.MPA_TO_PSI, decimals);
}

// --- Density / Unit Weight conversions ---
export type DensityUnit = 'kg/m3' | 'g/cm3' | 'pcf';

export function convertDensityToKgM3(value: number, unit: DensityUnit): number {
  switch (unit) {
    case 'kg/m3':
      return value;
    case 'g/cm3':
      return value * UNIT_FACTORS.G_CM3_TO_KG_M3;
    case 'pcf':
      return value * UNIT_FACTORS.PCF_TO_KG_M3;
  }
}

export function kgM3ToGCm3(kgM3: number, decimals = 3): number {
  return roundTo(kgM3 * UNIT_FACTORS.KG_M3_TO_G_CM3, decimals);
}

export function kgM3ToPcf(kgM3: number, decimals = 2): number {
  return roundTo(kgM3 * UNIT_FACTORS.KG_M3_TO_PCF, decimals);
}

export function pcfToKgM3(pcf: number, decimals = 2): number {
  return roundTo(pcf * UNIT_FACTORS.PCF_TO_KG_M3, decimals);
}
