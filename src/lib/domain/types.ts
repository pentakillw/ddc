export type UserRole =
  | 'admin'
  | 'field_tech'
  | 'lab_tech'
  | 'technical_manager'
  | 'client_viewer';

export type SampleType = 'concrete' | 'soil' | 'general';

export type SampleStatus =
  | 'draft'
  | 'sampled'
  | 'testing'
  | 'pending_review'
  | 'certified';

export type SampleVerdict =
  | 'pending'
  | 'approved'
  | 'approved_with_observations'
  | 'rejected';

export type RncSeverity = 'low' | 'medium' | 'high' | 'critical';
export type RncStatus = 'open' | 'in_progress' | 'in_review' | 'closed';
export type CertificateStatus = 'valid' | 'superseded' | 'revoked';
export type LocationSource = 'gps' | 'manual_pin' | 'project_default';
export type EvidenceEntityType = 'inspection' | 'test' | 'rnc';

export interface UserProfile {
  id: string;
  tenant_id: string;
  organization_name: string | null;
  full_name: string;
  role: UserRole;
  phone: string | null;
  is_active: boolean;
}

export interface ProjectRecord {
  id: string;
  tenant_id: string;
  code: string;
  client_name: string;
  name: string;
  location: string;
  target_fc_kg_cm2: number;
  min_compaction_pct: number;
  target_quality_index_pct: number;
  status: 'active' | 'paused' | 'completed';
  lat?: number | null;
  lng?: number | null;
  accuracy_m?: number | null;
  location_source?: LocationSource | null;
  geofence_radius_m?: number | null;
  zone_reference?: string | null;
  created_at: string;
}

export interface ProjectFrontRecord {
  id: string;
  tenant_id: string;
  project_id: string;
  project_name?: string;
  code: string;
  name: string;
  sector: string | null;
  responsible_name: string | null;
  is_active: boolean;
  lat?: number | null;
  lng?: number | null;
  accuracy_m?: number | null;
  location_source?: LocationSource | null;
  geofence_radius_m?: number | null;
  zone_reference?: string | null;
  created_at: string;
}

export interface SampleRecord {
  id: string;
  tenant_id: string;
  project_id: string;
  project_name?: string;
  front_id: string | null;
  front_name?: string | null;
  folio: string;
  type: SampleType;
  element_name: string;
  control_type: string;
  location_detail: string | null;
  status: SampleStatus;
  verdict: SampleVerdict;
  sampled_at: string;
  gps_lat: number | null;
  gps_lng: number | null;
  lat?: number | null;
  lng?: number | null;
  accuracy_m?: number | null;
  location_source?: LocationSource | null;
  geofence_radius_m?: number | null;
  delivery_ticket: string | null;
  supplier_name: string | null;
  slump_cm: number | null;
  temperature_c: number | null;
  evidence_url: string | null;
  notes: string | null;
  inspector_name: string;
  created_at: string;
}

export interface ConcreteSpecimenRecord {
  id: string;
  tenant_id: string;
  sample_id: string;
  sample_folio?: string;
  sample_status?: SampleStatus;
  specimen_code: string;
  age_days: number;
  scheduled_break_date: string;
  tested_at: string | null;
  diameter_cm: number;
  target_fc_kg_cm2: number;
  load_kn: number | null;
  area_cm2: number;
  result_fc_kg_cm2: number | null;
  result_pct_fc: number | null;
  pass: boolean | null;
  machine_id: string | null;
  notes: string | null;
  standard_code?: string | null;
  edition_year?: number | null;
  unit_system?: 'metric' | 'imperial';
  rules_snapshot?: Record<string, unknown> | null;
  computed_values?: Record<string, unknown> | null;
  preliminary_verdict?: 'PASS' | 'OBSERVATION' | 'FAIL_RNC' | 'MANUAL_REVIEW' | null;
  requires_human_review?: boolean;
  lat?: number | null;
  lng?: number | null;
  accuracy_m?: number | null;
  location_source?: LocationSource | null;
  geofence_radius_m?: number | null;
  created_at: string;
}

export interface SoilTestRecord {
  id: string;
  tenant_id: string;
  sample_id: string;
  sample_folio?: string;
  sample_status?: SampleStatus;
  layer_name: string;
  station_chainage: string | null;
  proctor_ref_code: string | null;
  pvsm_lab_kg_m3: number;
  optimal_moisture_pct: number | null;
  field_pvs_kg_m3: number;
  field_moisture_pct: number | null;
  min_compaction_pct: number;
  compaction_pct: number;
  pass: boolean;
  tested_at: string;
  notes: string | null;
  standard_code?: string | null;
  edition_year?: number | null;
  unit_system?: 'metric' | 'imperial';
  rules_snapshot?: Record<string, unknown> | null;
  computed_values?: Record<string, unknown> | null;
  preliminary_verdict?: 'PASS' | 'OBSERVATION' | 'FAIL_RNC' | 'MANUAL_REVIEW' | null;
  requires_human_review?: boolean;
  lat?: number | null;
  lng?: number | null;
  accuracy_m?: number | null;
  location_source?: LocationSource | null;
  geofence_radius_m?: number | null;
  created_at: string;
}

export interface EvidenceAttachmentRecord {
  id: string;
  tenant_id: string;
  project_id: string;
  entity_type: EvidenceEntityType;
  entity_id: string;
  original_path: string;
  stamped_path: string;
  sha256_hex: string;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  captured_at: string;
  location_source: LocationSource;
  file_name?: string | null;
  mime_type?: string | null;
  file_size_bytes?: number | null;
  created_by?: string | null;
  created_at: string;
  stamped_url?: string | null;
  original_url?: string | null;
}

export interface NonConformityRecord {
  id: string;
  tenant_id: string;
  project_id: string;
  project_name?: string;
  front_id: string | null;
  front_name?: string | null;
  sample_id: string | null;
  sample_folio?: string | null;
  code: string;
  title: string;
  description: string;
  severity: RncSeverity;
  status: RncStatus;
  root_cause: string | null;
  corrective_action: string | null;
  closure_evidence_url: string | null;
  assigned_to: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface CertificateRecord {
  id: string;
  tenant_id: string;
  project_id: string;
  project_name?: string;
  sample_id: string;
  sample_folio?: string;
  sample_type?: SampleType;
  certificate_code: string;
  version: number;
  parent_certificate_id: string | null;
  superseded_by_id: string | null;
  verdict: Exclude<SampleVerdict, 'pending'>;
  canonical_payload: Record<string, unknown>;
  rules_snapshot?: Record<string, unknown> | null;
  computed_values?: Record<string, unknown> | null;
  criteria_source?: string | null;
  sha256_hash: string;
  verify_token: string;
  status: CertificateStatus;
  revocation_reason: string | null;
  issued_by_name: string;
  issued_at: string;
}

export interface DashboardMetrics {
  totalInspections: number;
  completedInspections: number;
  complianceRatePct: number;
  openRncCount: number;
  inProgressRncCount: number;
  inReviewRncCount: number;
  criticalAlertsCount: number;
  concreteTestsCount: number;
  avgConcreteStrengthMpa: number;
  soilTestsCount: number;
  avgSoilCompactionPct: number;
  qualityIndexPct: number;
  targetQualityIndexPct: number;
  certificatesCount: number;
}

export interface PublicCertificateVerification {
  certificate_code: string;
  version: number;
  status: CertificateStatus;
  verdict: Exclude<SampleVerdict, 'pending'>;
  sha256_hash: string;
  canonical_payload: Record<string, unknown>;
  issued_by_name: string;
  issued_at: string;
  organization_name: string;
  project_name: string;
  project_location: string;
  sample_folio: string;
  sample_type: SampleType;
  superseded_by_token: string | null;
  revocation_reason: string | null;
}

export type SupportTicketStatus = 'open' | 'waiting_support' | 'resolved' | 'closed';
export type SupportTicketPriority = 'low' | 'normal' | 'high' | 'urgent';
export type SupportSenderType = 'user' | 'support' | 'system';

export interface SupportMessageRecord {
  id: string;
  ticket_id: string;
  tenant_id: string;
  sender_type: SupportSenderType;
  sender_id: string | null;
  body: string;
  attachment_path: string | null;
  created_at: string;
}

export interface SupportTicketRecord {
  id: string;
  tenant_id: string;
  created_by: string;
  project_id: string | null;
  project_name?: string | null;
  route_path: string;
  subject: string;
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  error_summary: string | null;
  created_at: string;
  updated_at: string;
  messages: SupportMessageRecord[];
}
