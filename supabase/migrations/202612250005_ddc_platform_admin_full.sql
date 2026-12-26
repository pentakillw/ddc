-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0005: Full Platform Admin Operations
--   - Founder flags on organizations & profiles (unrestricted subscription bypass)
--   - Coupons & Coupon Redemptions
--   - Billing Invoices & Refunds
--   - Site Announcement Banners (public / workspace / all)
--   - Legal Documents (Terms & Privacy Policy editable from /admin)
--   - Platform Settings (global key-value config + support SLA texts)
--   - Email Logs (transactional & admin email dispatch history)
-- Zero-downtime safe, idempotent DDL for PostgreSQL / Supabase
-- Strict RLS enabled on every table (audited with supabase-audit-rls)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. FOUNDER FLAGS (Unrestricted access without subscription limits)
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS is_founder BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS founder_granted_at TIMESTAMPTZ;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS founder_note TEXT;

CREATE INDEX IF NOT EXISTS idx_organizations_founder
  ON public.organizations (is_founder)
  WHERE is_founder = true;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_founder BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS founder_granted_at TIMESTAMPTZ;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS founder_note TEXT;

CREATE INDEX IF NOT EXISTS idx_profiles_founder
  ON public.profiles (is_founder)
  WHERE is_founder = true;

-- -----------------------------------------------------------------------------
-- 2. COUPONS & REDEMPTIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{3,40}$'),
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed_mxn')),
  discount_value NUMERIC(10, 2) NOT NULL CHECK (discount_value > 0),
  max_redemptions INTEGER CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  times_redeemed INTEGER NOT NULL DEFAULT 0 CHECK (times_redeemed >= 0),
  applies_to_plans TEXT[] NOT NULL DEFAULT ARRAY['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'],
  duration_months INTEGER CHECK (duration_months IS NULL OR duration_months > 0),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_coupons_percent_range CHECK (
    discount_type <> 'percent' OR (discount_value > 0 AND discount_value <= 100)
  )
);

CREATE INDEX IF NOT EXISTS idx_coupons_active_code
  ON public.coupons (is_active, code);

DROP TRIGGER IF EXISTS trg_coupons_updated_at ON public.coupons;
CREATE TRIGGER trg_coupons_updated_at
  BEFORE UPDATE ON public.coupons
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  applied_by_email TEXT NOT NULL,
  notes TEXT,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_coupon_redemptions_coupon_tenant UNIQUE (coupon_id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_tenant
  ON public.coupon_redemptions (tenant_id, redeemed_at DESC);

-- -----------------------------------------------------------------------------
-- 3. BILLING INVOICES & REFUNDS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.billing_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT NOT NULL UNIQUE CHECK (char_length(trim(invoice_number)) >= 4),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  amount_mxn NUMERIC(12, 2) NOT NULL CHECK (amount_mxn >= 0),
  discount_mxn NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (discount_mxn >= 0),
  tax_mxn NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (tax_mxn >= 0),
  total_mxn NUMERIC(12, 2) NOT NULL CHECK (total_mxn >= 0),
  currency TEXT NOT NULL DEFAULT 'MXN' CHECK (currency = 'MXN'),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('draft', 'pending', 'paid', 'void', 'refunded')),
  payment_method TEXT NOT NULL DEFAULT 'transfer'
    CHECK (payment_method IN ('transfer', 'card', 'stripe', 'mercadopago', 'manual')),
  rfc TEXT,
  cfdi_uuid TEXT,
  concept TEXT NOT NULL CHECK (char_length(trim(concept)) >= 3),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_tenant_issued
  ON public.billing_invoices (tenant_id, issued_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_invoices_status
  ON public.billing_invoices (status, issued_at DESC);

DROP TRIGGER IF EXISTS trg_billing_invoices_updated_at ON public.billing_invoices;
CREATE TRIGGER trg_billing_invoices_updated_at
  BEFORE UPDATE ON public.billing_invoices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  refund_code TEXT NOT NULL UNIQUE CHECK (char_length(trim(refund_code)) >= 4),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.billing_invoices(id) ON DELETE SET NULL,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  amount_mxn NUMERIC(12, 2) NOT NULL CHECK (amount_mxn > 0),
  currency TEXT NOT NULL DEFAULT 'MXN' CHECK (currency = 'MXN'),
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) >= 3),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'processed', 'rejected')),
  provider_reference TEXT,
  admin_notes TEXT,
  requested_by_email TEXT,
  processed_by_email TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_refunds_tenant_created
  ON public.refunds (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_refunds_status
  ON public.refunds (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_refunds_updated_at ON public.refunds;
CREATE TRIGGER trg_refunds_updated_at
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. SITE ANNOUNCEMENT BANNERS (Top bar notices for Public / Workspace / All)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2 AND char_length(title) <= 140),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 3 AND char_length(message) <= 500),
  variant TEXT NOT NULL DEFAULT 'info'
    CHECK (variant IN ('info', 'warning', 'success', 'critical', 'promo')),
  placement TEXT NOT NULL DEFAULT 'all'
    CHECK (placement IN ('all', 'public', 'workspace')),
  cta_label TEXT CHECK (cta_label IS NULL OR char_length(cta_label) <= 60),
  cta_href TEXT CHECK (cta_href IS NULL OR char_length(cta_href) <= 300),
  is_active BOOLEAN NOT NULL DEFAULT true,
  dismissible BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  priority SMALLINT NOT NULL DEFAULT 10,
  updated_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_banners_active_placement
  ON public.site_banners (is_active, placement, priority ASC, created_at DESC);

DROP TRIGGER IF EXISTS trg_site_banners_updated_at ON public.site_banners;
CREATE TRIGGER trg_site_banners_updated_at
  BEFORE UPDATE ON public.site_banners
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. LEGAL DOCUMENTS (Policies & Privacy Notice managed from /admin)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.legal_documents (
  doc_type TEXT PRIMARY KEY CHECK (doc_type IN ('terms', 'privacy')),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  version TEXT NOT NULL DEFAULT '1.0.0' CHECK (char_length(trim(version)) >= 1),
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  controller_name TEXT,
  controller_address TEXT,
  contact_email TEXT,
  privacy_email TEXT,
  summary TEXT,
  body_markdown TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT true,
  updated_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_legal_documents_updated_at ON public.legal_documents;
CREATE TRIGGER trg_legal_documents_updated_at
  BEFORE UPDATE ON public.legal_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. PLATFORM SETTINGS (Global configuration & support SLA copy)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key TEXT PRIMARY KEY CHECK (key ~ '^[a-z0-9_.-]{2,80}$'),
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  updated_by_email TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.platform_settings (key, value, description, is_public) VALUES
  ('maintenance_mode', '{"enabled": false, "message": "Mantenimiento programado en curso."}'::jsonb, 'Modo mantenimiento global', true),
  ('registration_policy', '{"allow_public_signup": true, "trial_days": 7}'::jsonb, 'Política de registro y días de prueba', true),
  ('support_sla', '{"online": "Atención activa por el equipo técnico DDC en horario laboral (CDMX).", "offline": "Tu solicitud quedará registrada con folio y se atenderá a partir de la próxima apertura."}'::jsonb, 'Textos de SLA del widget de soporte', true),
  ('email_defaults', '{"from_name": "DDC — Delegación de la Construcción", "reply_to": "contacto@ddc-construccion.example"}'::jsonb, 'Configuración por defecto de correos salientes', false)
ON CONFLICT (key) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 7. EMAIL LOGS (Audit trail of platform admin & transactional emails)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.email_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_email TEXT NOT NULL CHECK (char_length(trim(recipient_email)) >= 5),
  recipient_name TEXT,
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 2),
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('general', 'support', 'billing', 'founder', 'coupon', 'legal', 'welcome', 'password_reset')),
  body_preview TEXT,
  provider TEXT NOT NULL DEFAULT 'resend',
  status TEXT NOT NULL DEFAULT 'sent'
    CHECK (status IN ('sent', 'failed', 'queued', 'simulated')),
  provider_detail TEXT,
  sent_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_created
  ON public.email_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_logs_recipient
  ON public.email_logs (recipient_email, created_at DESC);

-- -----------------------------------------------------------------------------
-- 8. ENABLE ROW LEVEL SECURITY ON ALL NEW TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 9. STRICT RLS POLICIES
-- -----------------------------------------------------------------------------

-- SITE BANNERS: Public/Authenticated can only read currently active banners.
-- All writes are strictly service_role via /api/admin/banners.
DROP POLICY IF EXISTS "site_banners_select_active" ON public.site_banners;
CREATE POLICY "site_banners_select_active" ON public.site_banners
  FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at IS NULL OR ends_at >= now())
  );

-- LEGAL DOCUMENTS: Public/Authenticated can read published documents.
-- All writes strictly service_role via /api/admin/legal.
DROP POLICY IF EXISTS "legal_documents_select_published" ON public.legal_documents;
CREATE POLICY "legal_documents_select_published" ON public.legal_documents
  FOR SELECT TO anon, authenticated
  USING (is_published = true);

-- PLATFORM SETTINGS: Public/Authenticated can only read keys explicitly marked is_public = true.
DROP POLICY IF EXISTS "platform_settings_select_public" ON public.platform_settings;
CREATE POLICY "platform_settings_select_public" ON public.platform_settings
  FOR SELECT TO anon, authenticated
  USING (is_public = true);

-- BILLING INVOICES: Tenants can read only their own invoices; writes strictly service_role.
DROP POLICY IF EXISTS "billing_invoices_select_own_tenant" ON public.billing_invoices;
CREATE POLICY "billing_invoices_select_own_tenant" ON public.billing_invoices
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

-- COUPONS, COUPON_REDEMPTIONS, REFUNDS, EMAIL_LOGS:
-- RLS enabled with NO policies for anon/authenticated (strict deny-all via PostgREST).
-- Managed exclusively by verified platform_admin Route Handlers using SUPABASE_SERVICE_ROLE_KEY.
