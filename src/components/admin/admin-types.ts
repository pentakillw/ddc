export type AdminSection =
  | 'overview'
  | 'crm_pipeline'
  | 'crm_activities'
  | 'csm_accounts'
  | 'tenants'
  | 'users'
  | 'billing'
  | 'coupons'
  | 'refunds'
  | 'support'
  | 'leads'
  | 'emails'
  | 'schedule'
  | 'banners'
  | 'legal'
  | 'system'
  | 'guide';

export interface AdminProfileInfo {
  email: string;
  fullName: string;
  role: 'super_admin' | 'platform_admin' | 'support_agent';
}

export interface OverviewMetrics {
  tenantsCount: number;
  suspendedTenantsCount: number;
  projectsCount: number;
  usersCount: number;
  activeSubsCount: number;
  certsCount: number;
  openTicketsCount: number;
  errorTicketsCount: number;
  leadsCount: number;
  auditLogsCount: number;
  foundersCount: number;
  founderOrgsCount: number;
  founderUsersCount: number;
  activeCouponsCount: number;
  pendingRefundsCount: number;
  activeBannersCount: number;
  emailsSentCount: number;
  paidRevenueMxn: number;
  pendingInvoicesCount: number;
  openDealsCount?: number;
  pipelineWeightedMxn?: number;
  pendingTasksCount?: number;
}

export const EMPTY_METRICS: OverviewMetrics = {
  tenantsCount: 0,
  suspendedTenantsCount: 0,
  projectsCount: 0,
  usersCount: 0,
  activeSubsCount: 0,
  certsCount: 0,
  openTicketsCount: 0,
  errorTicketsCount: 0,
  leadsCount: 0,
  auditLogsCount: 0,
  foundersCount: 0,
  founderOrgsCount: 0,
  founderUsersCount: 0,
  activeCouponsCount: 0,
  pendingRefundsCount: 0,
  activeBannersCount: 0,
  emailsSentCount: 0,
  paidRevenueMxn: 0,
  pendingInvoicesCount: 0,
  openDealsCount: 0,
  pipelineWeightedMxn: 0,
  pendingTasksCount: 0,
};

export type CrmDealStage =
  | 'lead'
  | 'qualified'
  | 'demo_scheduled'
  | 'proposal_sent'
  | 'negotiation'
  | 'won'
  | 'lost';

export interface CrmDeal {
  id: string;
  title: string;
  company_name: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  stage: CrmDealStage;
  plan_slug: 'obra-esencial' | 'supervision-pro' | 'laboratorio-corporativo';
  billing_cycle: 'monthly' | 'annual';
  estimated_value_mxn: number;
  probability_pct: number;
  expected_close_date: string | null;
  source: string;
  tenant_id: string | null;
  owner_email: string | null;
  lost_reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmPipelineSummary {
  openCount: number;
  wonCount: number;
  lostCount: number;
  totalOpenMxn: number;
  weightedMxn: number;
  wonMxn: number;
  winRatePct: number;
}

export interface CrmActivity {
  id: string;
  activity_type: 'call' | 'email' | 'meeting' | 'whatsapp' | 'note' | 'task';
  subject: string;
  description: string | null;
  status: 'pending' | 'completed' | 'canceled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  due_at: string | null;
  completed_at: string | null;
  deal_id: string | null;
  deal_label: string | null;
  tenant_id: string | null;
  tenant_name: string | null;
  owner_email: string | null;
  created_by_email: string;
  created_at: string;
}

export interface CsmAccountRecord {
  tenant_id: string;
  tenant_name: string;
  tenant_status: string;
  is_founder: boolean;
  plan_name: string;
  subscription_status: string;
  current_period_end: string | null;
  projects_count: number;
  users_count: number;
  samples_count: number;
  certs_count: number;
  open_tickets_count: number;
  onboarding_steps: {
    accountReady: boolean;
    hasProject: boolean;
    hasTeam: boolean;
    hasSample: boolean;
    hasCertificate: boolean;
    kickoffDone: boolean;
  };
  onboarding_pct: number;
  auto_health_score: number;
  manual_health_override: number | null;
  health_score: number;
  health_band: 'healthy' | 'at_risk' | 'critical';
  csm_owner_email: string | null;
  lifecycle_stage: 'onboarding' | 'adoption' | 'mature' | 'at_risk' | 'expansion' | 'churned';
  nps_score: number | null;
  kickoff_completed: boolean;
  training_completed: boolean;
  last_contact_at: string | null;
  next_qbr_at: string | null;
  success_notes: string | null;
  risk_reason: string | null;
  fiscal_rfc: string | null;
  fiscal_razon_social: string | null;
  fiscal_regimen: string | null;
  fiscal_cp: string | null;
  fiscal_uso_cfdi: string | null;
}

export interface AdminTenant {
  id: string;
  name: string;
  legal_name: string | null;
  status: 'active' | 'suspended';
  suspension_reason: string | null;
  is_founder: boolean;
  founder_granted_at: string | null;
  founder_note: string | null;
  projects_count: number;
  users_count: number;
  plan_name: string;
  plan_slug: string;
  subscription_status: string;
  created_at: string;
}

export interface AdminUserRecord {
  id: string;
  tenant_id: string;
  organization_name: string;
  organization_is_founder: boolean;
  email: string;
  last_sign_in_at: string | null;
  full_name: string;
  role: string;
  phone: string | null;
  is_active: boolean;
  is_founder: boolean;
  founder_granted_at: string | null;
  founder_note: string | null;
  created_at: string;
}

export interface PlatformAdminRecord {
  user_id: string;
  email: string;
  full_name: string | null;
  role: 'super_admin' | 'platform_admin' | 'support_agent';
  is_active: boolean;
  created_at: string;
}

export interface AdminSubscription {
  id: string;
  tenant_id: string;
  tenant_name: string;
  plan_slug: string;
  plan_name: string;
  status: 'trialing' | 'active' | 'past_due' | 'paused' | 'canceled';
  billing_cycle: 'monthly' | 'annual';
  provider: string;
  current_period_start: string;
  current_period_end: string;
  notes: string | null;
}

export interface AdminInvoice {
  id: string;
  invoice_number: string;
  tenant_id: string;
  tenant_name: string;
  amount_mxn: number;
  discount_mxn: number;
  tax_mxn: number;
  total_mxn: number;
  currency: string;
  status: 'draft' | 'pending' | 'paid' | 'void' | 'refunded';
  payment_method: string;
  rfc: string | null;
  cfdi_uuid: string | null;
  concept: string;
  issued_at: string;
  paid_at: string | null;
  notes: string | null;
}

export interface AdminCoupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: 'percent' | 'fixed_mxn';
  discount_value: number;
  max_redemptions: number | null;
  times_redeemed: number;
  applies_to_plans: string[];
  duration_months: number | null;
  valid_until: string | null;
  is_active: boolean;
  created_at: string;
}

export interface AdminCouponRedemption {
  id: string;
  coupon_id: string;
  coupon_code: string;
  tenant_id: string;
  tenant_name: string;
  applied_by_email: string;
  notes: string | null;
  redeemed_at: string;
}

export interface AdminRefund {
  id: string;
  refund_code: string;
  tenant_id: string;
  tenant_name: string;
  invoice_id: string | null;
  invoice_number: string | null;
  amount_mxn: number;
  reason: string;
  status: 'pending' | 'approved' | 'processed' | 'rejected';
  provider_reference: string | null;
  admin_notes: string | null;
  requested_by_email: string | null;
  processed_by_email: string | null;
  processed_at: string | null;
  created_at: string;
}

export interface AdminLead {
  id: string;
  source: 'contact' | 'public_chat';
  reference: string;
  full_name: string;
  organization: string;
  email: string;
  phone: string;
  category: string;
  message: string;
  source_route: string;
  status: 'nuevo' | 'contactado' | 'cerrado';
  created_at: string;
}

export interface AdminSupportMessage {
  id: string;
  sender_type: 'user' | 'support' | 'system';
  body: string;
  created_at: string;
}

export interface AdminSupportTicket {
  id: string;
  tenant_id: string;
  tenant_name: string;
  project_id: string | null;
  project_name: string | null;
  route_path: string;
  subject: string;
  status: 'open' | 'waiting_support' | 'resolved' | 'closed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  error_summary: string | null;
  created_at: string;
  updated_at: string;
  messages: AdminSupportMessage[];
}

export interface AdminEmailLog {
  id: string;
  recipient_email: string;
  recipient_name: string | null;
  subject: string;
  category: string;
  body_preview: string | null;
  provider: string;
  status: 'sent' | 'failed' | 'queued' | 'simulated';
  provider_detail: string | null;
  sent_by_email: string | null;
  created_at: string;
}

export interface AdminEmailProviderStatus {
  resendConfigured: boolean;
  webhookConfigured: boolean;
  fromEmail: string;
}

export interface AdminScheduleWindow {
  dayOfWeek: number;
  dayName: string;
  shortName: string;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface AdminBanner {
  id: string;
  title: string;
  message: string;
  variant: 'info' | 'warning' | 'success' | 'critical' | 'promo';
  placement: 'all' | 'public' | 'workspace';
  cta_label: string | null;
  cta_href: string | null;
  is_active: boolean;
  dismissible: boolean;
  priority: number;
  updated_by_email: string | null;
  created_at: string;
}

export interface AdminLegalDoc {
  docType: 'terms' | 'privacy';
  title: string;
  version: string;
  effectiveDate: string;
  controllerName: string;
  controllerAddress: string;
  contactEmail: string;
  privacyEmail: string;
  summary: string | null;
  bodyMarkdown: string;
  isCustomized: boolean;
}

export interface AdminPlatformSettings {
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
  allowPublicSignup: boolean;
  trialDays: number;
  emailFromName: string;
  emailReplyTo: string;
}

export interface AdminAuditLog {
  id: string;
  actor_email: string;
  target_type: string;
  target_id: string;
  action: string;
  reason: string | null;
  created_at: string;
}

export interface ReportedErrorTicket {
  id: string;
  tenant_id: string;
  route_path: string;
  subject: string;
  error_summary: string | null;
  status: string;
  created_at: string;
}

export type FeedbackSetter = (msg: { type: 'ok' | 'error'; text: string } | null) => void;
