import type {
  ConcreteComputedValues,
  ConcreteCriteriaConfig,
  PreliminaryVerdict,
  SpecimenGeometry,
} from './types';
import {
  UNIT_FACTORS,
  cm2ToIn2,
  cmToIn,
  convertForceToKn,
  convertLengthToCm,
  convertStressToKgCm2,
  kgCm2ToMpa,
  kgCm2ToPsi,
  knToKgf,
  knToKip,
  knToLbf,
  roundTo,
  type ForceUnit,
  type LengthUnit,
  type StressUnit,
} from './units';

export const DEFAULT_CONCRETE_CRITERIA: ConcreteCriteriaConfig = {
  target_fc_kg_cm2: 250,
  geometry: 'cylinder',
  nominal_diameter_cm: 15,
  nominal_height_cm: 30,
  age_thresholds_pct: {
    '3': 50,
    '7': 70,
    '14': 85,
    '28': 100,
    '56': 100,
  },
  observation_margin_pct: 3,
  max_geometry_deviation_pct: 5,
};

export function resolveConcreteCriteria(
  partial?: Partial<ConcreteCriteriaConfig> | null
): ConcreteCriteriaConfig {
  const mergedThresholds: Record<string, number> = {
    ...DEFAULT_CONCRETE_CRITERIA.age_thresholds_pct,
    ...(partial?.age_thresholds_pct ?? {}),
  };

  return {
    target_fc_kg_cm2:
      partial?.target_fc_kg_cm2 && partial.target_fc_kg_cm2 > 0
        ? roundTo(partial.target_fc_kg_cm2, 2)
        : DEFAULT_CONCRETE_CRITERIA.target_fc_kg_cm2,
    target_fc_psi: partial?.target_fc_psi,
    geometry: partial?.geometry ?? DEFAULT_CONCRETE_CRITERIA.geometry,
    nominal_diameter_cm:
      partial?.nominal_diameter_cm && partial.nominal_diameter_cm > 0
        ? roundTo(partial.nominal_diameter_cm, 3)
        : DEFAULT_CONCRETE_CRITERIA.nominal_diameter_cm,
    nominal_height_cm:
      partial?.nominal_height_cm && partial.nominal_height_cm > 0
        ? roundTo(partial.nominal_height_cm, 3)
        : DEFAULT_CONCRETE_CRITERIA.nominal_height_cm,
    age_thresholds_pct: mergedThresholds,
    observation_margin_pct:
      partial?.observation_margin_pct !== undefined && partial.observation_margin_pct >= 0
        ? roundTo(partial.observation_margin_pct, 2)
        : DEFAULT_CONCRETE_CRITERIA.observation_margin_pct,
    max_geometry_deviation_pct:
      partial?.max_geometry_deviation_pct !== undefined && partial.max_geometry_deviation_pct > 0
        ? roundTo(partial.max_geometry_deviation_pct, 2)
        : DEFAULT_CONCRETE_CRITERIA.max_geometry_deviation_pct,
  };
}

export function calculateSpecimenAreaCm2(
  geometry: SpecimenGeometry,
  diameterOrWidthCm: number,
  depthCm?: number
): number {
  if (!Number.isFinite(diameterOrWidthCm) || diameterOrWidthCm <= 0) {
    throw new Error('La dimensión del espécimen debe ser mayor a cero.');
  }
  if (geometry === 'cylinder') {
    const r = diameterOrWidthCm / 2;
    return roundTo(Math.PI * r * r, 4);
  }
  if (geometry === 'cube') {
    return roundTo(diameterOrWidthCm * diameterOrWidthCm, 4);
  }
  const secondDim = depthCm && depthCm > 0 ? depthCm : diameterOrWidthCm;
  return roundTo(diameterOrWidthCm * secondDim, 4);
}

export function getConfiguredAgeThresholdPct(
  ageDays: number,
  criteria: ConcreteCriteriaConfig
): number {
  const exact = criteria.age_thresholds_pct[String(ageDays)];
  if (typeof exact === 'number' && Number.isFinite(exact) && exact > 0) {
    return exact;
  }
  if (ageDays >= 28) return criteria.age_thresholds_pct['28'] ?? 100;
  if (ageDays >= 14) return criteria.age_thresholds_pct['14'] ?? 85;
  if (ageDays >= 7) return criteria.age_thresholds_pct['7'] ?? 70;
  return criteria.age_thresholds_pct['3'] ?? 50;
}

export interface ConcreteEvaluationInput {
  loadValue: number;
  loadUnit?: ForceUnit;
  diameterValue?: number;
  diameterUnit?: LengthUnit;
  depthCm?: number;
  areaCm2Override?: number;
  targetFcValue?: number;
  targetFcUnit?: StressUnit;
  ageDays: number;
  geometry?: SpecimenGeometry;
  criteria?: Partial<ConcreteCriteriaConfig> | null;
}

/**
 * Pure parametric concrete compression engine.
 * Safe for both client live preview and authoritative server/API persistence.
 */
export function evaluateConcreteTest(
  input: ConcreteEvaluationInput
): ConcreteComputedValues {
  const criteria = resolveConcreteCriteria(input.criteria);

  if (!Number.isFinite(input.loadValue) || input.loadValue < 0) {
    throw new Error('La carga aplicada no puede ser negativa.');
  }

  const geometry = input.geometry ?? criteria.geometry;
  const loadKnRaw = convertForceToKn(input.loadValue, input.loadUnit ?? 'kN');
  const loadKn = roundTo(loadKnRaw, 4);
  const loadKgfRaw = loadKnRaw * UNIT_FACTORS.KN_TO_KGF;
  const loadKgf = knToKgf(loadKnRaw, 2);
  const loadLbf = knToLbf(loadKnRaw, 2);
  const loadKip = knToKip(loadKnRaw, 3);

  const diameterCm =
    input.diameterValue !== undefined && Number.isFinite(input.diameterValue) && input.diameterValue > 0
      ? roundTo(convertLengthToCm(input.diameterValue, input.diameterUnit ?? 'cm'), 3)
      : criteria.nominal_diameter_cm;
  const diameterIn = cmToIn(diameterCm, 3);

  const areaCm2 =
    input.areaCm2Override && input.areaCm2Override > 0
      ? roundTo(input.areaCm2Override, 4)
      : calculateSpecimenAreaCm2(geometry, diameterCm, input.depthCm);
  const areaIn2 = cm2ToIn2(areaCm2, 4);

  const targetFcKgCm2 =
    input.targetFcValue !== undefined && Number.isFinite(input.targetFcValue) && input.targetFcValue > 0
      ? roundTo(convertStressToKgCm2(input.targetFcValue, input.targetFcUnit ?? 'kg/cm2'), 2)
      : criteria.target_fc_kg_cm2;

  if (targetFcKgCm2 <= 0) {
    throw new Error("El f'c de diseño debe ser mayor a cero.");
  }

  const resultFcKgCm2 = roundTo(loadKgfRaw / areaCm2, 2);
  const resultFcMpa = kgCm2ToMpa(resultFcKgCm2, 2);
  const resultFcPsi = kgCm2ToPsi(resultFcKgCm2, 1);
  const targetFcMpa = kgCm2ToMpa(targetFcKgCm2, 2);
  const targetFcPsi = kgCm2ToPsi(targetFcKgCm2, 1);

  const resultPctFc = roundTo((resultFcKgCm2 / targetFcKgCm2) * 100, 2);
  const requiredPctForAge = getConfiguredAgeThresholdPct(input.ageDays, criteria);
  const pass = resultPctFc >= requiredPctForAge;

  const reviewReasons: string[] = [];

  // Operational safety checks (NO blind automation)
  const nominalDiam = criteria.nominal_diameter_cm;
  const diamDeviationPct =
    nominalDiam > 0 ? Math.abs((diameterCm - nominalDiam) / nominalDiam) * 100 : 0;

  if (diamDeviationPct > criteria.max_geometry_deviation_pct) {
    reviewReasons.push(
      `Inconsistencia geométrica: dimensión medida (${diameterCm} cm) difiere ${roundTo(diamDeviationPct, 1)}% respecto al nominal configurado (${nominalDiam} cm).`
    );
  }

  if (diameterCm < 5 || diameterCm > 35) {
    reviewReasons.push(
      `Dimensión de espécimen fuera de rango operativo habitual (${diameterCm} cm); verificar calibración y captura.`
    );
  }

  if (loadKnRaw === 0) {
    reviewReasons.push('Carga máxima igual a 0; confirmar lectura de prensa antes de dictaminar.');
  }

  if (resultPctFc > 220) {
    reviewReasons.push(
      `Resultado inusualmente alto (${resultPctFc}% de f'c); verificar unidad de carga y área seccional.`
    );
  }

  let preliminaryVerdict: PreliminaryVerdict = 'PASS';
  let suggestRnc = false;

  if (!pass) {
    const gap = requiredPctForAge - resultPctFc;
    if (gap <= criteria.observation_margin_pct && input.ageDays < 28) {
      preliminaryVerdict = 'OBSERVATION';
      reviewReasons.push(
        `Resultado a ${input.ageDays} días (${resultPctFc}%) cercano al umbral configurado (${requiredPctForAge}%); requiere seguimiento técnico.`
      );
    } else {
      preliminaryVerdict = 'FAIL_RNC';
      suggestRnc = true;
      reviewReasons.push(
        `Resultado (${resultPctFc}%) por debajo del criterio configurado (${requiredPctForAge}%) para ${input.ageDays} días; se sugiere abrir RNC y dictamen del Responsable Técnico.`
      );
    }
  } else if (reviewReasons.length > 0) {
    preliminaryVerdict = 'MANUAL_REVIEW';
  }

  const requiresHumanReview = reviewReasons.length > 0 || !pass;

  return {
    geometry,
    diameter_cm: diameterCm,
    diameter_in: diameterIn,
    area_cm2: areaCm2,
    area_in2: areaIn2,
    load_kn: roundTo(loadKn, 3),
    load_kgf: loadKgf,
    load_lbf: loadLbf,
    load_kip: loadKip,
    result_fc_kg_cm2: resultFcKgCm2,
    result_fc_mpa: resultFcMpa,
    result_fc_psi: resultFcPsi,
    target_fc_kg_cm2: targetFcKgCm2,
    target_fc_mpa: targetFcMpa,
    target_fc_psi: targetFcPsi,
    age_days: input.ageDays,
    result_pct_fc: resultPctFc,
    required_pct_for_age: requiredPctForAge,
    pass,
    preliminary_verdict: preliminaryVerdict,
    requires_human_review: requiresHumanReview,
    review_reasons: reviewReasons,
    suggest_rnc: suggestRnc,
  };
}
