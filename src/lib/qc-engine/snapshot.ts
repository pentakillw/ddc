import type {
  ConcreteCriteriaConfig,
  FormulaKey,
  PreliminaryVerdict,
  ProjectStandardRecord,
  RulesSnapshot,
  SoilCriteriaConfig,
  StandardCategory,
  StandardRegion,
  UnitSystem,
} from './types';

export const CRITERIA_SOURCE_LABEL = 'Configurado por la organización';

export const LEGAL_DISCLAIMER_TEXT =
  'DDC ejecuta cálculos paramétricos con los criterios definidos por el cliente y no reemplaza ni redistribuye normas vigentes.';

export const PRELIMINARY_VERDICT_LABELS: Record<PreliminaryVerdict, string> = {
  PASS: 'Cumple (Preliminar)',
  OBSERVATION: 'Observación Técnica',
  FAIL_RNC: 'No Cumple (Sugiere RNC)',
  MANUAL_REVIEW: 'Revisión Humana Requerida',
};

export interface BuildSnapshotParams {
  projectStandard?: Partial<ProjectStandardRecord> | null;
  category: StandardCategory;
  fallbackStandardCode?: string;
  fallbackRegion?: StandardRegion;
  fallbackUnitSystem?: UnitSystem;
  fallbackEditionYear?: number | null;
  criteria: ConcreteCriteriaConfig | SoilCriteriaConfig | Record<string, unknown>;
  frozenAtIso?: string;
}

/**
 * Freezes an immutable rules_snapshot at test persistence or certificate issuance time.
 * Subsequent edits to project_standards NEVER mutate or recalculate frozen snapshots.
 */
export function buildImmutableRulesSnapshot(
  params: BuildSnapshotParams
): RulesSnapshot {
  const formulaKey: FormulaKey =
    params.category === 'concrete'
      ? 'concrete_compression_cylinder'
      : params.category === 'soil'
        ? 'soil_compaction_proctor'
        : 'general_inspection';

  const standardCode =
    params.projectStandard?.standard_code ||
    params.fallbackStandardCode ||
    (params.category === 'concrete' ? 'CUSTOM-CONCRETE' : params.category === 'soil' ? 'CUSTOM-SOIL' : 'CUSTOM-GENERAL');

  const region: StandardRegion =
    params.projectStandard?.region ?? params.fallbackRegion ?? 'MX';

  const unitSystem: UnitSystem =
    params.projectStandard?.unit_system ?? params.fallbackUnitSystem ?? 'metric';

  const editionYear =
    params.projectStandard?.edition_year ?? params.fallbackEditionYear ?? null;

  return {
    snapshot_version: 1,
    frozen_at: params.frozenAtIso ?? new Date().toISOString(),
    criteria_source: params.projectStandard?.criteria_source || CRITERIA_SOURCE_LABEL,
    legal_notice: LEGAL_DISCLAIMER_TEXT,
    standard_code: standardCode,
    custom_reference_label: params.projectStandard?.custom_reference_label ?? null,
    region,
    category: params.category,
    edition_year: editionYear,
    unit_system: unitSystem,
    formula_key: formulaKey,
    criteria: JSON.parse(JSON.stringify(params.criteria)),
  };
}
