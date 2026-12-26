import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSupabaseConfig } from '@/lib/supabase/config';
import type {
  CertificateRecord,
  ConcreteSpecimenRecord,
  DashboardMetrics,
  NonConformityRecord,
  ProjectFrontRecord,
  ProjectRecord,
  PublicCertificateVerification,
  SampleRecord,
  SoilTestRecord,
  UserProfile,
} from '@/lib/domain/types';
import {
  CRITERIA_SOURCE_LABEL,
  type ProjectStandardRecord,
  type StandardCatalogRecord,
} from '@/lib/qc-engine';

export interface TenantSubscriptionSummary {
  status: 'trialing' | 'active' | 'past_due' | 'paused' | 'canceled' | 'none';
  planName: string | null;
  currentPeriodEnd: string | null;
  daysRemaining: number;
  isTrial: boolean;
  isTrialExpired: boolean;
  isFounder: boolean;
  canIssueQrCertificates: boolean;
}

export interface WorkspaceContextData {
  supabaseConfigured: boolean;
  authenticated: boolean;
  userEmail: string | null;
  invitedTenantId: string | null;
  profile: UserProfile | null;
  subscription: TenantSubscriptionSummary | null;
  projects: ProjectRecord[];
  fronts: ProjectFrontRecord[];
}

export const EMPTY_DASHBOARD_METRICS: DashboardMetrics = {
  totalInspections: 0,
  completedInspections: 0,
  complianceRatePct: 0,
  openRncCount: 0,
  inProgressRncCount: 0,
  inReviewRncCount: 0,
  criticalAlertsCount: 0,
  concreteTestsCount: 0,
  avgConcreteStrengthMpa: 0,
  soilTestsCount: 0,
  avgSoilCompactionPct: 0,
  qualityIndexPct: 0,
  targetQualityIndexPct: 95,
  certificatesCount: 0,
};

export async function getWorkspaceContext(): Promise<WorkspaceContextData> {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return {
      supabaseConfigured: false,
      authenticated: false,
      userEmail: null,
      invitedTenantId: null,
      profile: null,
      subscription: null,
      projects: [],
      fronts: [],
    };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      supabaseConfigured: false,
      authenticated: false,
      userEmail: null,
      invitedTenantId: null,
      profile: null,
      subscription: null,
      projects: [],
      fronts: [],
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      supabaseConfigured: true,
      authenticated: false,
      userEmail: null,
      invitedTenantId: null,
      profile: null,
      subscription: null,
      projects: [],
      fronts: [],
    };
  }

  const invitedTenantId =
    typeof user.user_metadata?.invited_tenant_id === 'string'
      ? user.user_metadata.invited_tenant_id
      : null;

  const { data: profileRow } = await supabase
    .from('profiles')
    .select('id, tenant_id, full_name, role, phone, is_active, organizations(name)')
    .eq('id', user.id)
    .maybeSingle();

  const orgJoin = profileRow?.organizations as { name?: string } | Array<{ name?: string }> | null | undefined;
  const organizationName = Array.isArray(orgJoin) ? orgJoin[0]?.name ?? null : orgJoin?.name ?? null;

  const profile: UserProfile | null = profileRow
    ? {
        id: profileRow.id,
        tenant_id: profileRow.tenant_id,
        organization_name: organizationName,
        full_name: profileRow.full_name,
        role: profileRow.role,
        phone: profileRow.phone,
        is_active: profileRow.is_active,
      }
    : null;

  const subReader = createSupabaseAdminClient() ?? supabase;

  const [{ data: projectsData }, { data: frontsData }, { data: subRow }, founderCheck] =
    await Promise.all([
      supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false }),
      supabase
        .from('project_fronts')
        .select('*, projects(name)')
        .order('created_at', { ascending: false }),
      profile
        ? subReader
            .from('subscriptions')
            .select('status, current_period_end, plans(name)')
            .eq('tenant_id', profile.tenant_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      profile
        ? Promise.all([
            subReader
              .from('organizations')
              .select('is_founder')
              .eq('id', profile.tenant_id)
              .maybeSingle(),
            subReader
              .from('profiles')
              .select('is_founder')
              .eq('id', profile.id)
              .maybeSingle(),
          ]).catch(() => [{ data: null }, { data: null }])
        : Promise.resolve([{ data: null }, { data: null }]),
    ]);

  const orgIsFounder = Boolean(
    (founderCheck[0]?.data as { is_founder?: boolean } | null)?.is_founder
  );
  const profileIsFounder = Boolean(
    (founderCheck[1]?.data as { is_founder?: boolean } | null)?.is_founder
  );
  const isFounder = orgIsFounder || profileIsFounder;

  let subscription: TenantSubscriptionSummary | null = null;
  if (profile) {
    if (isFounder) {
      subscription = {
        status: 'active',
        planName: 'Miembro Fundador · Acceso Ilimitado',
        currentPeriodEnd: null,
        daysRemaining: 9999,
        isTrial: false,
        isTrialExpired: false,
        isFounder: true,
        canIssueQrCertificates: true,
      };
    } else if (subRow) {
      const planJoin = subRow.plans as { name?: string } | Array<{ name?: string }> | null | undefined;
      const planName = Array.isArray(planJoin) ? planJoin[0]?.name ?? null : planJoin?.name ?? null;
      const endIso = (subRow.current_period_end as string | null) ?? null;
      const daysRemaining = endIso
        ? Math.max(0, Math.ceil((new Date(endIso).getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
        : 0;
      const status = (subRow.status as TenantSubscriptionSummary['status']) ?? 'none';
      subscription = {
        status,
        planName,
        currentPeriodEnd: endIso,
        daysRemaining,
        isTrial: status === 'trialing',
        isTrialExpired: status === 'trialing' && daysRemaining <= 0,
        isFounder: false,
        canIssueQrCertificates: status === 'active',
      };
    } else {
      subscription = {
        status: 'none',
        planName: null,
        currentPeriodEnd: null,
        daysRemaining: 0,
        isTrial: false,
        isTrialExpired: true,
        isFounder: false,
        canIssueQrCertificates: false,
      };
    }
  }

  const projects: ProjectRecord[] = (projectsData ?? []).map((p) => {
    const rec = p as Record<string, unknown>;
    return {
      ...p,
      target_fc_kg_cm2: Number(p.target_fc_kg_cm2),
      min_compaction_pct: Number(p.min_compaction_pct),
      target_quality_index_pct: Number(p.target_quality_index_pct),
      lat: rec.lat != null ? Number(rec.lat) : null,
      lng: rec.lng != null ? Number(rec.lng) : null,
      accuracy_m: rec.accuracy_m != null ? Number(rec.accuracy_m) : null,
      location_source: (rec.location_source as ProjectRecord['location_source']) ?? null,
      geofence_radius_m: rec.geofence_radius_m != null ? Number(rec.geofence_radius_m) : null,
      zone_reference: (rec.zone_reference as string | null) ?? null,
    };
  });

  const fronts: ProjectFrontRecord[] = (frontsData ?? []).map((f) => {
    const proj = f.projects as { name?: string } | Array<{ name?: string }> | null | undefined;
    const projectName = Array.isArray(proj) ? proj[0]?.name : proj?.name;
    const rec = f as Record<string, unknown>;
    return {
      id: f.id,
      tenant_id: f.tenant_id,
      project_id: f.project_id,
      project_name: projectName,
      code: f.code,
      name: f.name,
      sector: f.sector,
      responsible_name: f.responsible_name,
      is_active: f.is_active,
      lat: rec.lat != null ? Number(rec.lat) : null,
      lng: rec.lng != null ? Number(rec.lng) : null,
      accuracy_m: rec.accuracy_m != null ? Number(rec.accuracy_m) : null,
      location_source: (rec.location_source as ProjectFrontRecord['location_source']) ?? null,
      geofence_radius_m: rec.geofence_radius_m != null ? Number(rec.geofence_radius_m) : null,
      zone_reference: (rec.zone_reference as string | null) ?? null,
      created_at: f.created_at,
    };
  });

  return {
    supabaseConfigured: true,
    authenticated: true,
    userEmail: user.email ?? null,
    invitedTenantId,
    profile,
    subscription,
    projects,
    fronts,
  };
}

export async function getSamples(): Promise<SampleRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('samples')
    .select('*, projects(name), project_fronts(name)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (data ?? []).map((row) => {
    const proj = row.projects as { name?: string } | Array<{ name?: string }> | null | undefined;
    const front = row.project_fronts as { name?: string } | Array<{ name?: string }> | null | undefined;
    const rec = row as Record<string, unknown>;
    const lat = rec.lat != null ? Number(rec.lat) : row.gps_lat !== null ? Number(row.gps_lat) : null;
    const lng = rec.lng != null ? Number(rec.lng) : row.gps_lng !== null ? Number(row.gps_lng) : null;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      project_id: row.project_id,
      project_name: Array.isArray(proj) ? proj[0]?.name : proj?.name,
      front_id: row.front_id,
      front_name: Array.isArray(front) ? front[0]?.name ?? null : front?.name ?? null,
      folio: row.folio,
      type: row.type,
      element_name: row.element_name,
      control_type: row.control_type,
      location_detail: row.location_detail,
      status: row.status,
      verdict: row.verdict,
      sampled_at: row.sampled_at,
      gps_lat: row.gps_lat !== null ? Number(row.gps_lat) : null,
      gps_lng: row.gps_lng !== null ? Number(row.gps_lng) : null,
      lat,
      lng,
      accuracy_m: rec.accuracy_m != null ? Number(rec.accuracy_m) : null,
      location_source: (rec.location_source as SampleRecord['location_source']) ?? null,
      geofence_radius_m: rec.geofence_radius_m != null ? Number(rec.geofence_radius_m) : null,
      delivery_ticket: row.delivery_ticket,
      supplier_name: row.supplier_name,
      slump_cm: row.slump_cm !== null ? Number(row.slump_cm) : null,
      temperature_c: row.temperature_c !== null ? Number(row.temperature_c) : null,
      evidence_url: row.evidence_url,
      notes: row.notes,
      inspector_name: row.inspector_name,
      created_at: row.created_at,
    };
  });
}

export async function getConcreteSpecimens(): Promise<ConcreteSpecimenRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('concrete_specimens')
    .select('*, samples(folio, status)')
    .order('scheduled_break_date', { ascending: true })
    .limit(100);

  return (data ?? []).map((row) => {
    const sample = row.samples as { folio?: string; status?: SampleRecord['status'] } | Array<{ folio?: string; status?: SampleRecord['status'] }> | null | undefined;
    const s = Array.isArray(sample) ? sample[0] : sample;
    const rec = row as Record<string, unknown>;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      sample_id: row.sample_id,
      sample_folio: s?.folio,
      sample_status: s?.status,
      specimen_code: row.specimen_code,
      age_days: Number(row.age_days),
      scheduled_break_date: row.scheduled_break_date,
      tested_at: row.tested_at,
      diameter_cm: Number(row.diameter_cm),
      target_fc_kg_cm2: Number(row.target_fc_kg_cm2),
      load_kn: row.load_kn !== null ? Number(row.load_kn) : null,
      area_cm2: Number(row.area_cm2),
      result_fc_kg_cm2: row.result_fc_kg_cm2 !== null ? Number(row.result_fc_kg_cm2) : null,
      result_pct_fc: row.result_pct_fc !== null ? Number(row.result_pct_fc) : null,
      pass: row.pass,
      machine_id: row.machine_id,
      notes: row.notes,
      lat: rec.lat != null ? Number(rec.lat) : null,
      lng: rec.lng != null ? Number(rec.lng) : null,
      accuracy_m: rec.accuracy_m != null ? Number(rec.accuracy_m) : null,
      location_source: (rec.location_source as ConcreteSpecimenRecord['location_source']) ?? null,
      geofence_radius_m: rec.geofence_radius_m != null ? Number(rec.geofence_radius_m) : null,
      created_at: row.created_at,
    };
  });
}

export async function getSoilTests(): Promise<SoilTestRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('soil_tests')
    .select('*, samples(folio, status)')
    .order('tested_at', { ascending: false })
    .limit(100);

  return (data ?? []).map((row) => {
    const sample = row.samples as { folio?: string; status?: SampleRecord['status'] } | Array<{ folio?: string; status?: SampleRecord['status'] }> | null | undefined;
    const s = Array.isArray(sample) ? sample[0] : sample;
    const rec = row as Record<string, unknown>;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      sample_id: row.sample_id,
      sample_folio: s?.folio,
      sample_status: s?.status,
      layer_name: row.layer_name,
      station_chainage: row.station_chainage,
      proctor_ref_code: row.proctor_ref_code,
      pvsm_lab_kg_m3: Number(row.pvsm_lab_kg_m3),
      optimal_moisture_pct: row.optimal_moisture_pct !== null ? Number(row.optimal_moisture_pct) : null,
      field_pvs_kg_m3: Number(row.field_pvs_kg_m3),
      field_moisture_pct: row.field_moisture_pct !== null ? Number(row.field_moisture_pct) : null,
      min_compaction_pct: Number(row.min_compaction_pct),
      compaction_pct: Number(row.compaction_pct),
      pass: Boolean(row.pass),
      tested_at: row.tested_at,
      notes: row.notes,
      lat: rec.lat != null ? Number(rec.lat) : null,
      lng: rec.lng != null ? Number(rec.lng) : null,
      accuracy_m: rec.accuracy_m != null ? Number(rec.accuracy_m) : null,
      location_source: (rec.location_source as SoilTestRecord['location_source']) ?? null,
      geofence_radius_m: rec.geofence_radius_m != null ? Number(rec.geofence_radius_m) : null,
      created_at: row.created_at,
    };
  });
}

export async function getNonConformities(): Promise<NonConformityRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('non_conformities')
    .select(
      'id, tenant_id, project_id, front_id, sample_id, code, title, description, severity, status, root_cause, corrective_action, closure_evidence_url, assigned_to, closed_at, created_at, projects(name), project_fronts(name), samples(folio)'
    )
    .order('created_at', { ascending: false })
    .limit(100);

  return (data ?? []).map((row) => {
    const proj = row.projects as { name?: string } | Array<{ name?: string }> | null | undefined;
    const front = row.project_fronts as { name?: string } | Array<{ name?: string }> | null | undefined;
    const sample = row.samples as { folio?: string } | Array<{ folio?: string }> | null | undefined;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      project_id: row.project_id,
      project_name: Array.isArray(proj) ? proj[0]?.name : proj?.name,
      front_id: row.front_id,
      front_name: Array.isArray(front) ? front[0]?.name ?? null : front?.name ?? null,
      sample_id: row.sample_id,
      sample_folio: Array.isArray(sample) ? sample[0]?.folio ?? null : sample?.folio ?? null,
      code: row.code,
      title: row.title,
      description: row.description,
      severity: row.severity,
      status: row.status,
      root_cause: row.root_cause,
      corrective_action: row.corrective_action,
      closure_evidence_url: row.closure_evidence_url,
      assigned_to: row.assigned_to,
      closed_at: row.closed_at,
      created_at: row.created_at,
    };
  });
}

export async function getCertificates(): Promise<CertificateRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('certificates')
    .select(
      'id, tenant_id, project_id, sample_id, certificate_code, version, parent_certificate_id, superseded_by_id, verdict, canonical_payload, sha256_hash, verify_token, status, revocation_reason, issued_by_name, issued_at, projects(name), samples(folio, type)'
    )
    .order('issued_at', { ascending: false })
    .limit(100);

  return (data ?? []).map((row) => {
    const proj = row.projects as { name?: string } | Array<{ name?: string }> | null | undefined;
    const sample = row.samples as { folio?: string; type?: SampleRecord['type'] } | Array<{ folio?: string; type?: SampleRecord['type'] }> | null | undefined;
    const s = Array.isArray(sample) ? sample[0] : sample;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      project_id: row.project_id,
      project_name: Array.isArray(proj) ? proj[0]?.name : proj?.name,
      sample_id: row.sample_id,
      sample_folio: s?.folio,
      sample_type: s?.type,
      certificate_code: row.certificate_code,
      version: Number(row.version),
      parent_certificate_id: row.parent_certificate_id,
      superseded_by_id: row.superseded_by_id,
      verdict: row.verdict,
      canonical_payload: (row.canonical_payload ?? {}) as Record<string, unknown>,
      sha256_hash: row.sha256_hash,
      verify_token: row.verify_token,
      status: row.status,
      revocation_reason: row.revocation_reason,
      issued_by_name: row.issued_by_name,
      issued_at: row.issued_at,
    };
  });
}

export async function getTenantProfiles(): Promise<UserProfile[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from('profiles')
    .select('id, tenant_id, full_name, role, phone, is_active')
    .order('created_at', { ascending: true });

  return (data ?? []).map((row) => ({
    id: row.id,
    tenant_id: row.tenant_id,
    organization_name: null,
    full_name: row.full_name,
    role: row.role,
    phone: row.phone,
    is_active: row.is_active,
  }));
}

export async function getDashboardData() {
  const [samples, concreteSpecimens, soilTests, rncs, certificates] = await Promise.all([
    getSamples(),
    getConcreteSpecimens(),
    getSoilTests(),
    getNonConformities(),
    getCertificates(),
  ]);

  const totalInspections = samples.length;
  const completedInspections = samples.filter((s) => s.status === 'certified').length;
  const complianceRatePct =
    totalInspections > 0
      ? Math.round((completedInspections / totalInspections) * 1000) / 10
      : 0;

  const openRncs = rncs.filter((r) => r.status !== 'closed');
  const inProgressRncCount = openRncs.filter((r) => r.status === 'in_progress').length;
  const inReviewRncCount = openRncs.filter((r) => r.status === 'in_review').length;
  const criticalAlertsCount = openRncs.filter(
    (r) => r.severity === 'critical' || r.severity === 'high'
  ).length;

  const testedConcrete = concreteSpecimens.filter((c) => c.result_fc_kg_cm2 !== null);
  const avgConcreteStrengthMpa =
    testedConcrete.length > 0
      ? Math.round(
          (testedConcrete.reduce((sum, c) => sum + (c.result_fc_kg_cm2 ?? 0) * 0.0980665, 0) /
            testedConcrete.length) *
            10
        ) / 10
      : 0;

  const avgSoilCompactionPct =
    soilTests.length > 0
      ? Math.round(
          (soilTests.reduce((sum, t) => sum + t.compaction_pct, 0) / soilTests.length) * 10
        ) / 10
      : 0;

  const passedTests =
    testedConcrete.filter((c) => c.pass === true).length +
    soilTests.filter((t) => t.pass === true).length;
  const totalEvaluatedTests = testedConcrete.length + soilTests.length;
  const qualityIndexPct =
    totalEvaluatedTests > 0
      ? Math.round((passedTests / totalEvaluatedTests) * 1000) / 10
      : 0;

  const metrics: DashboardMetrics = {
    totalInspections,
    completedInspections,
    complianceRatePct,
    openRncCount: openRncs.length,
    inProgressRncCount,
    inReviewRncCount,
    criticalAlertsCount,
    concreteTestsCount: concreteSpecimens.length,
    avgConcreteStrengthMpa,
    soilTestsCount: soilTests.length,
    avgSoilCompactionPct,
    qualityIndexPct,
    targetQualityIndexPct: 95,
    certificatesCount: certificates.length,
  };

  return {
    metrics,
    recentSamples: samples.slice(0, 6),
    openRncs: openRncs.slice(0, 5),
    upcomingSpecimens: concreteSpecimens.filter((c) => !c.tested_at).slice(0, 5),
  };
}

export async function verifyCertificatePublic(
  token: string
): Promise<{
  configured: boolean;
  record: PublicCertificateVerification | null;
}> {
  const { isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return { configured: false, record: null };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false, record: null };
  }

  const { data, error } = await supabase.rpc('verify_certificate_by_token', {
    p_token: token,
  });

  if (error || !data || (Array.isArray(data) && data.length === 0)) {
    return { configured: true, record: null };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    configured: true,
    record: row as PublicCertificateVerification,
  };
}

export async function getStandardsCatalog(): Promise<StandardCatalogRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('standards_catalog')
    .select('id, code, region, category, default_unit_system, edition_year, formula_key, is_active')
    .eq('is_active', true)
    .order('category', { ascending: true })
    .order('region', { ascending: true })
    .order('code', { ascending: true });

  if (error || !data) return [];
  return data as StandardCatalogRecord[];
}

export async function getProjectStandards(): Promise<ProjectStandardRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('project_standards')
    .select(
      'id, tenant_id, project_id, standard_id, category, region, custom_reference_label, edition_year, unit_system, criteria_source, criteria_json, updated_by, updated_at, standards_catalog(code)'
    )
    .order('updated_at', { ascending: false });

  if (error || !data) return [];

  return data.map((row) => {
    const cat = row.standards_catalog as
      | { code?: string }
      | Array<{ code?: string }>
      | null
      | undefined;
    const code = Array.isArray(cat) ? cat[0]?.code : cat?.code;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      project_id: row.project_id,
      standard_id: row.standard_id,
      standard_code:
        code ?? (row.category === 'soil' ? 'CUSTOM-SOIL' : 'CUSTOM-CONCRETE'),
      category: row.category,
      region: row.region,
      custom_reference_label: row.custom_reference_label,
      edition_year: row.edition_year,
      unit_system: row.unit_system,
      criteria_source: row.criteria_source || CRITERIA_SOURCE_LABEL,
      criteria_json: (row.criteria_json ?? {}) as Record<string, unknown>,
      updated_by: row.updated_by,
      updated_at: row.updated_at,
    };
  });
}
