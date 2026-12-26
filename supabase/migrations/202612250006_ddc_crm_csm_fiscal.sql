-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0006: Complete CRM & CSM System + SAT CFDI 4.0 Fiscal Readiness
--   - organizations: SAT CFDI 4.0 fiscal metadata (ready for future Stripe + PAC)
--   - crm_deals: B2B sales pipeline (Kanban stages, MRR value, probability)
--   - crm_activities: Calls, meetings, emails, WhatsApp, tasks & due reminders
--   - csm_accounts: Customer Success onboarding checklist, NPS/CSAT & CSM owner
--   - crm_email_templates: Reusable templates for Sales, CSM & Support
-- Zero-downtime safe, idempotent DDL with strict RLS (platform_admin only)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ORGANIZATIONS: SAT CFDI 4.0 Fiscal Columns (Ready for Stripe + Timbrado)
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS fiscal_rfc TEXT;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS fiscal_razon_social TEXT;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS fiscal_regimen TEXT;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS fiscal_cp TEXT;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS fiscal_uso_cfdi TEXT DEFAULT 'G03';

-- -----------------------------------------------------------------------------
-- 2. CRM DEALS (Commercial B2B Pipeline)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2 AND char_length(title) <= 180),
  company_name TEXT NOT NULL CHECK (char_length(trim(company_name)) >= 2 AND char_length(company_name) <= 180),
  contact_name TEXT NOT NULL CHECK (char_length(trim(contact_name)) >= 2 AND char_length(contact_name) <= 140),
  contact_email TEXT NOT NULL CHECK (char_length(trim(contact_email)) >= 5 AND char_length(contact_email) <= 160),
  contact_phone TEXT,
  stage TEXT NOT NULL DEFAULT 'lead'
    CHECK (stage IN ('lead', 'qualified', 'demo_scheduled', 'proposal_sent', 'negotiation', 'won', 'lost')),
  plan_slug TEXT NOT NULL DEFAULT 'obra-esencial'
    CHECK (plan_slug IN ('obra-esencial', 'supervision-pro', 'laboratorio-corporativo')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly'
    CHECK (billing_cycle IN ('monthly', 'annual')),
  estimated_value_mxn NUMERIC(12, 2) NOT NULL DEFAULT 2900 CHECK (estimated_value_mxn >= 0),
  probability_pct SMALLINT NOT NULL DEFAULT 20 CHECK (probability_pct BETWEEN 0 AND 100),
  expected_close_date DATE,
  source TEXT NOT NULL DEFAULT 'contacto'
    CHECK (source IN ('contacto', 'public_chat', 'outbound', 'referral', 'manual')),
  source_lead_id TEXT,
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  owner_email TEXT,
  lost_reason TEXT,
  notes TEXT,
  won_at TIMESTAMPTZ,
  lost_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_deals_stage_updated
  ON public.crm_deals (stage, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_crm_deals_tenant
  ON public.crm_deals (tenant_id)
  WHERE tenant_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_crm_deals_updated_at ON public.crm_deals;
CREATE TRIGGER trg_crm_deals_updated_at
  BEFORE UPDATE ON public.crm_deals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. CRM / CSM ACTIVITIES & TASKS (360 Timeline & Follow-up Reminders)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_type TEXT NOT NULL DEFAULT 'task'
    CHECK (activity_type IN ('call', 'email', 'meeting', 'whatsapp', 'note', 'task')),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 2 AND char_length(subject) <= 200),
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'canceled')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  deal_id UUID REFERENCES public.crm_deals(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  owner_email TEXT,
  created_by_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crm_activities_status_due
  ON public.crm_activities (status, due_at ASC);

CREATE INDEX IF NOT EXISTS idx_crm_activities_deal
  ON public.crm_activities (deal_id, created_at DESC)
  WHERE deal_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_crm_activities_tenant
  ON public.crm_activities (tenant_id, created_at DESC)
  WHERE tenant_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_crm_activities_updated_at ON public.crm_activities;
CREATE TRIGGER trg_crm_activities_updated_at
  BEFORE UPDATE ON public.crm_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. CSM ACCOUNTS (Customer Success, Onboarding & Retention Metadata)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.csm_accounts (
  tenant_id UUID PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  csm_owner_email TEXT,
  lifecycle_stage TEXT NOT NULL DEFAULT 'onboarding'
    CHECK (lifecycle_stage IN ('onboarding', 'adoption', 'mature', 'at_risk', 'expansion', 'churned')),
  nps_score SMALLINT CHECK (nps_score IS NULL OR (nps_score BETWEEN 0 AND 10)),
  manual_health_override SMALLINT CHECK (manual_health_override IS NULL OR (manual_health_override BETWEEN 0 AND 100)),
  kickoff_completed BOOLEAN NOT NULL DEFAULT false,
  training_completed BOOLEAN NOT NULL DEFAULT false,
  last_contact_at TIMESTAMPTZ,
  next_qbr_at DATE,
  success_notes TEXT,
  risk_reason TEXT,
  updated_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_csm_accounts_updated_at ON public.csm_accounts;
CREATE TRIGGER trg_csm_accounts_updated_at
  BEFORE UPDATE ON public.csm_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. CRM EMAIL TEMPLATES (Reusable Sales, CSM & Support Templates)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 100),
  category TEXT NOT NULL DEFAULT 'support'
    CHECK (category IN ('general', 'support', 'billing', 'founder', 'coupon', 'legal')),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 2 AND char_length(subject) <= 180),
  body TEXT NOT NULL CHECK (char_length(trim(body)) >= 5 AND char_length(body) <= 6000),
  updated_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_crm_email_templates_updated_at ON public.crm_email_templates;
CREATE TRIGGER trg_crm_email_templates_updated_at
  BEFORE UPDATE ON public.crm_email_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. ENABLE STRICT RLS (Deny-all via PostgREST; managed only via /api/admin/*)
-- -----------------------------------------------------------------------------
ALTER TABLE public.crm_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.csm_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_email_templates ENABLE ROW LEVEL SECURITY;
