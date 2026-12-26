import type {
  PreliminaryVerdict,
  SoilComputedValues,
  SoilCriteriaConfig,
} from './types';
import {
  convertDensityToKgM3,
  kgM3ToGCm3,
  kgM3ToPcf,
  roundTo,
  type DensityUnit,
} from './units';

export const DEFAULT_SOIL_CRITERIA: SoilCriteriaConfig = {
  min_compaction_pct: 95,
  gamma_d_max_kg_m3: 1950,
  optimal_moisture_pct: null,
  moisture_tolerance_pct: 2,
  observation_margin_pct: 1,
};

export function resolveSoilCriteria(
  partial?: Partial<SoilCriteriaConfig> | null
): SoilCriteriaConfig {
  return {
    min_compaction_pct:
      partial?.min_compaction_pct && partial.min_compaction_pct > 0
        ? roundTo(partial.min_compaction_pct, 2)
        : DEFAULT_SOIL_CRITERIA.min_compaction_pct,
    gamma_d_max_kg_m3:
      partial?.gamma_d_max_kg_m3 && partial.gamma_d_max_kg_m3 > 0
        ? roundTo(partial.gamma_d_max_kg_m3, 2)
        : DEFAULT_SOIL_CRITERIA.gamma_d_max_kg_m3,
    optimal_moisture_pct:
      partial?.optimal_moisture_pct !== undefined && partial.optimal_moisture_pct !== null
        ? roundTo(partial.optimal_moisture_pct, 2)
        : DEFAULT_SOIL_CRITERIA.optimal_moisture_pct,
    moisture_tolerance_pct:
      partial?.moisture_tolerance_pct !== undefined && partial.moisture_tolerance_pct >= 0
        ? roundTo(partial.moisture_tolerance_pct, 2)
        : DEFAULT_SOIL_CRITERIA.moisture_tolerance_pct,
    observation_margin_pct:
      partial?.observation_margin_pct !== undefined && partial.observation_margin_pct >= 0
        ? roundTo(partial.observation_margin_pct, 2)
        : DEFAULT_SOIL_CRITERIA.observation_margin_pct,
  };
}

export interface SoilEvaluationInput {
  gammaDMaxValue: number;
  fieldPvsValue: number;
  densityUnit?: DensityUnit;
  minCompactionPct?: number;
  optimalMoisturePct?: number | null;
  fieldMoisturePct?: number | null;
  moistureTolerancePct?: number;
  criteria?: Partial<SoilCriteriaConfig> | null;
}

/**
 * Pure parametric soil compaction engine.
 * Computes % GC = (field_pvs / gamma_d_max) * 100 and moisture deviation
 * against organization-configured criteria without blind rejection.
 */
export function evaluateSoilTest(input: SoilEvaluationInput): SoilComputedValues {
  const criteria = resolveSoilCriteria(input.criteria);
  const unit = input.densityUnit ?? 'kg/m3';

  const gammaDMaxKgM3Raw = convertDensityToKgM3(input.gammaDMaxValue, unit);
  const fieldPvsKgM3Raw = convertDensityToKgM3(input.fieldPvsValue, unit);

  if (!Number.isFinite(gammaDMaxKgM3Raw) || gammaDMaxKgM3Raw <= 0) {
    throw new Error('El peso volumétrico seco máximo (PVSM) debe ser mayor a cero.');
  }
  if (!Number.isFinite(fieldPvsKgM3Raw) || fieldPvsKgM3Raw <= 0) {
    throw new Error('El peso volumétrico seco de campo (PVS) debe ser mayor a cero.');
  }

  const minCompactionPct =
    input.minCompactionPct !== undefined && Number.isFinite(input.minCompactionPct) && input.minCompactionPct > 0
      ? roundTo(input.minCompactionPct, 2)
      : criteria.min_compaction_pct;

  const gammaDMaxKgM3 = roundTo(gammaDMaxKgM3Raw, 2);
  const fieldPvsKgM3 = roundTo(fieldPvsKgM3Raw, 2);
  const compactionPct = roundTo((fieldPvsKgM3Raw / gammaDMaxKgM3Raw) * 100, 2);

  const optimalMoisturePct =
    input.optimalMoisturePct !== undefined && input.optimalMoisturePct !== null
      ? roundTo(input.optimalMoisturePct, 2)
      : criteria.optimal_moisture_pct;

  const fieldMoisturePct =
    input.fieldMoisturePct !== undefined && input.fieldMoisturePct !== null
      ? roundTo(input.fieldMoisturePct, 2)
      : null;

  const moistureTolerancePct =
    input.moistureTolerancePct !== undefined && Number.isFinite(input.moistureTolerancePct)
      ? roundTo(input.moistureTolerancePct, 2)
      : criteria.moisture_tolerance_pct;

  let moistureDeviationPct: number | null = null;
  let moistureWithinTolerance: boolean | null = null;

  if (optimalMoisturePct !== null && fieldMoisturePct !== null) {
    moistureDeviationPct = roundTo(fieldMoisturePct - optimalMoisturePct, 2);
    moistureWithinTolerance = Math.abs(moistureDeviationPct) <= moistureTolerancePct;
  }

  const pass = compactionPct >= minCompactionPct;
  const reviewReasons: string[] = [];

  if (compactionPct > 105) {
    reviewReasons.push(
      `Grado de compactación atípico (${compactionPct}% > 105%); verificar referencia Proctor y calibración de densidad.`
    );
  }

  if (moistureWithinTolerance === false && moistureDeviationPct !== null) {
    reviewReasons.push(
      `Desviación de humedad (${moistureDeviationPct > 0 ? '+' : ''}${moistureDeviationPct}%) excede tolerancia configurada (±${moistureTolerancePct}%).`
    );
  }

  let preliminaryVerdict: PreliminaryVerdict = 'PASS';
  let suggestRnc = false;

  if (!pass) {
    const gap = minCompactionPct - compactionPct;
    if (gap <= criteria.observation_margin_pct) {
      preliminaryVerdict = 'OBSERVATION';
      suggestRnc = true;
      reviewReasons.push(
        `Compactación (${compactionPct}%) ligeramente debajo del mínimo configurado (${minCompactionPct}%); requiere revisión técnica y posible recompactación.`
      );
    } else {
      preliminaryVerdict = 'FAIL_RNC';
      suggestRnc = true;
      reviewReasons.push(
        `Compactación (${compactionPct}%) por debajo del mínimo configurado (${minCompactionPct}%); se sugiere abrir RNC para recompactación y re-ensayo.`
      );
    }
  } else if (reviewReasons.length > 0) {
    preliminaryVerdict =
      moistureWithinTolerance === false ? 'OBSERVATION' : 'MANUAL_REVIEW';
  }

  const requiresHumanReview = reviewReasons.length > 0 || !pass;

  return {
    gamma_d_max_kg_m3: gammaDMaxKgM3,
    gamma_d_max_g_cm3: kgM3ToGCm3(gammaDMaxKgM3Raw, 3),
    gamma_d_max_pcf: kgM3ToPcf(gammaDMaxKgM3Raw, 2),
    field_pvs_kg_m3: fieldPvsKgM3,
    field_pvs_g_cm3: kgM3ToGCm3(fieldPvsKgM3Raw, 3),
    field_pvs_pcf: kgM3ToPcf(fieldPvsKgM3Raw, 2),
    compaction_pct: compactionPct,
    min_compaction_pct: minCompactionPct,
    optimal_moisture_pct: optimalMoisturePct,
    field_moisture_pct: fieldMoisturePct,
    moisture_deviation_pct: moistureDeviationPct,
    moisture_within_tolerance: moistureWithinTolerance,
    pass,
    preliminary_verdict: preliminaryVerdict,
    requires_human_review: requiresHumanReview,
    review_reasons: reviewReasons,
    suggest_rnc: suggestRnc,
  };
}
