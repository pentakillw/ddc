export type StandardRegion = 'MX' | 'US' | 'BOTH';
export type UnitSystem = 'metric' | 'imperial';
export type StandardCategory = 'concrete' | 'soil' | 'general';
export type FormulaKey =
  | 'concrete_compression_cylinder'
  | 'soil_compaction_proctor'
  | 'general_inspection';

export type PreliminaryVerdict =
  | 'PASS'
  | 'OBSERVATION'
  | 'FAIL_RNC'
  | 'MANUAL_REVIEW';

export type SpecimenGeometry = 'cylinder' | 'cube' | 'prism';

export interface StandardCatalogRecord {
  id: string;
  code: string;
  region: StandardRegion;
  category: StandardCategory;
  default_unit_system: UnitSystem;
  edition_year: number | null;
  formula_key: FormulaKey;
  is_active: boolean;
}

export interface ConcreteCriteriaConfig {
  /** Target design strength in kg/cm² (authoritative internal metric unit) */
  target_fc_kg_cm2: number;
  /** Target design strength in psi (optional convenience mirror when imperial) */
  target_fc_psi?: number;
  /** Default specimen geometry */
  geometry: SpecimenGeometry;
  /** Default specimen diameter in cm (for cylinder) or side width in cm (for cube/prism) */
  nominal_diameter_cm: number;
  /** Optional height in cm for slenderness sanity checks */
  nominal_height_cm?: number;
  /** Minimum percentage of target f'c by age (days) configured by the organization */
  age_thresholds_pct: Record<string, number>;
  /** Tolerance band below threshold (in percentage points) flagged as OBSERVATION / human review */
  observation_margin_pct: number;
  /** Allowed geometric deviation (%) before flagging requires_human_review */
  max_geometry_deviation_pct: number;
}

export interface SoilCriteriaConfig {
  /** Minimum compaction degree (%) configured by the organization */
  min_compaction_pct: number;
  /** Reference maximum dry density in kg/m³ (Proctor gamma_d_max) */
  gamma_d_max_kg_m3: number;
  /** Reference optimal moisture content (%) */
  optimal_moisture_pct: number | null;
  /** Allowable moisture deviation (+/- percentage points) around optimal moisture */
  moisture_tolerance_pct: number;
  /** Observation margin below min_compaction_pct before FAIL_RNC */
  observation_margin_pct: number;
}

export type ProjectCriteriaJson = Partial<ConcreteCriteriaConfig> &
  Partial<SoilCriteriaConfig>;

export interface ProjectStandardRecord {
  id: string;
  tenant_id: string;
  project_id: string;
  standard_id: string | null;
  standard_code: string;
  category: StandardCategory;
  region: StandardRegion;
  custom_reference_label: string | null;
  edition_year: number | null;
  unit_system: UnitSystem;
  criteria_source: string;
  criteria_json: ProjectCriteriaJson;
  updated_by: string | null;
  updated_at: string;
}

export interface RulesSnapshot {
  snapshot_version: 1;
  frozen_at: string;
  criteria_source: string;
  legal_notice: string;
  standard_code: string;
  custom_reference_label: string | null;
  region: StandardRegion;
  category: StandardCategory;
  edition_year: number | null;
  unit_system: UnitSystem;
  formula_key: FormulaKey;
  criteria: ConcreteCriteriaConfig | SoilCriteriaConfig | Record<string, unknown>;
}

export interface ConcreteComputedValues {
  geometry: SpecimenGeometry;
  diameter_cm: number;
  diameter_in: number;
  area_cm2: number;
  area_in2: number;
  load_kn: number;
  load_kgf: number;
  load_lbf: number;
  load_kip: number;
  result_fc_kg_cm2: number;
  result_fc_mpa: number;
  result_fc_psi: number;
  target_fc_kg_cm2: number;
  target_fc_mpa: number;
  target_fc_psi: number;
  age_days: number;
  result_pct_fc: number;
  required_pct_for_age: number;
  pass: boolean;
  preliminary_verdict: PreliminaryVerdict;
  requires_human_review: boolean;
  review_reasons: string[];
  suggest_rnc: boolean;
}

export interface SoilComputedValues {
  gamma_d_max_kg_m3: number;
  gamma_d_max_g_cm3: number;
  gamma_d_max_pcf: number;
  field_pvs_kg_m3: number;
  field_pvs_g_cm3: number;
  field_pvs_pcf: number;
  compaction_pct: number;
  min_compaction_pct: number;
  optimal_moisture_pct: number | null;
  field_moisture_pct: number | null;
  moisture_deviation_pct: number | null;
  moisture_within_tolerance: boolean | null;
  pass: boolean;
  preliminary_verdict: PreliminaryVerdict;
  requires_human_review: boolean;
  review_reasons: string[];
  suggest_rnc: boolean;
}
