-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0001: Core Multi-Tenant Schema, Constraints, and Indexes
-- Zero-downtime safe, idempotent DDL for PostgreSQL / Supabase
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. ORGANIZATIONS (Tenants)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  legal_name TEXT,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 2. PROFILES (Users + Tenant RBAC)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  role TEXT NOT NULL CHECK (
    role IN ('admin', 'field_tech', 'lab_tech', 'technical_manager', 'client_viewer')
  ),
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_tenant_role
  ON public.profiles (tenant_id, role);

-- -----------------------------------------------------------------------------
-- 3. PROJECTS (Obras)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (char_length(trim(code)) >= 2),
  client_name TEXT NOT NULL CHECK (char_length(trim(client_name)) >= 2),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  location TEXT NOT NULL,
  target_fc_kg_cm2 NUMERIC(8,2) NOT NULL DEFAULT 250.00 CHECK (target_fc_kg_cm2 > 0),
  min_compaction_pct NUMERIC(5,2) NOT NULL DEFAULT 95.00 CHECK (min_compaction_pct > 0 AND min_compaction_pct <= 100),
  target_quality_index_pct NUMERIC(5,2) NOT NULL DEFAULT 95.00 CHECK (target_quality_index_pct > 0 AND target_quality_index_pct <= 100),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed')),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_projects_tenant_code UNIQUE (tenant_id, code)
);

CREATE INDEX IF NOT EXISTS idx_projects_tenant_status
  ON public.projects (tenant_id, status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. PROJECT FRONTS (Frentes de Obra)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_fronts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (char_length(trim(code)) >= 1),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  sector TEXT,
  responsible_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_project_fronts_project_code UNIQUE (project_id, code)
);

CREATE INDEX IF NOT EXISTS idx_project_fronts_tenant_project
  ON public.project_fronts (tenant_id, project_id);

-- -----------------------------------------------------------------------------
-- 5. SAMPLES / INSPECTIONS (Muestreos e Inspecciones en Campo)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.samples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  front_id UUID REFERENCES public.project_fronts(id) ON DELETE SET NULL,
  folio TEXT NOT NULL CHECK (char_length(trim(folio)) >= 3),
  type TEXT NOT NULL CHECK (type IN ('concrete', 'soil', 'general')),
  element_name TEXT NOT NULL CHECK (char_length(trim(element_name)) >= 2),
  control_type TEXT NOT NULL DEFAULT 'Control de Calidad',
  location_detail TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'sampled', 'testing', 'pending_review', 'certified')
  ),
  verdict TEXT NOT NULL DEFAULT 'pending' CHECK (
    verdict IN ('pending', 'approved', 'approved_with_observations', 'rejected')
  ),
  sampled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  gps_lat NUMERIC(9,6) CHECK (gps_lat IS NULL OR (gps_lat >= -90 AND gps_lat <= 90)),
  gps_lng NUMERIC(9,6) CHECK (gps_lng IS NULL OR (gps_lng >= -180 AND gps_lng <= 180)),
  delivery_ticket TEXT,
  supplier_name TEXT,
  slump_cm NUMERIC(5,2) CHECK (slump_cm IS NULL OR slump_cm >= 0),
  temperature_c NUMERIC(5,2) CHECK (temperature_c IS NULL OR (temperature_c >= -10 AND temperature_c <= 80)),
  evidence_url TEXT,
  notes TEXT,
  inspector_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  inspector_name TEXT NOT NULL CHECK (char_length(trim(inspector_name)) >= 2),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_samples_tenant_folio UNIQUE (tenant_id, folio)
);

CREATE INDEX IF NOT EXISTS idx_samples_tenant_created
  ON public.samples (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_samples_tenant_status
  ON public.samples (tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_samples_project_front
  ON public.samples (project_id, front_id);

-- -----------------------------------------------------------------------------
-- 6. CONCRETE SPECIMENS (Ensayos de Compresión en Concreto)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.concrete_specimens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sample_id UUID NOT NULL REFERENCES public.samples(id) ON DELETE CASCADE,
  specimen_code TEXT NOT NULL CHECK (char_length(trim(specimen_code)) >= 2),
  age_days INTEGER NOT NULL CHECK (age_days IN (3, 7, 14, 28, 56)),
  scheduled_break_date DATE NOT NULL,
  tested_at TIMESTAMPTZ,
  diameter_cm NUMERIC(6,2) NOT NULL DEFAULT 15.00 CHECK (diameter_cm > 0),
  target_fc_kg_cm2 NUMERIC(8,2) NOT NULL CHECK (target_fc_kg_cm2 > 0),
  load_kn NUMERIC(10,3) CHECK (load_kn IS NULL OR load_kn >= 0),
  area_cm2 NUMERIC(10,4) NOT NULL CHECK (area_cm2 > 0),
  result_fc_kg_cm2 NUMERIC(8,2) CHECK (result_fc_kg_cm2 IS NULL OR result_fc_kg_cm2 >= 0),
  result_pct_fc NUMERIC(6,2) CHECK (result_pct_fc IS NULL OR result_pct_fc >= 0),
  pass BOOLEAN,
  machine_id TEXT,
  notes TEXT,
  tested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_concrete_specimens_sample_code UNIQUE (sample_id, specimen_code)
);

CREATE INDEX IF NOT EXISTS idx_concrete_specimens_tenant_sample
  ON public.concrete_specimens (tenant_id, sample_id);
CREATE INDEX IF NOT EXISTS idx_concrete_specimens_break_date
  ON public.concrete_specimens (tenant_id, scheduled_break_date)
  WHERE tested_at IS NULL;

-- -----------------------------------------------------------------------------
-- 7. SOIL TESTS (Ensayos de Terracerías / Proctor y Calas de Compactación)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.soil_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sample_id UUID NOT NULL REFERENCES public.samples(id) ON DELETE CASCADE,
  layer_name TEXT NOT NULL CHECK (char_length(trim(layer_name)) >= 1),
  station_chainage TEXT,
  proctor_ref_code TEXT,
  pvsm_lab_kg_m3 NUMERIC(8,2) NOT NULL CHECK (pvsm_lab_kg_m3 > 0),
  optimal_moisture_pct NUMERIC(5,2) CHECK (optimal_moisture_pct IS NULL OR (optimal_moisture_pct >= 0 AND optimal_moisture_pct <= 100)),
  field_pvs_kg_m3 NUMERIC(8,2) NOT NULL CHECK (field_pvs_kg_m3 > 0),
  field_moisture_pct NUMERIC(5,2) CHECK (field_moisture_pct IS NULL OR (field_moisture_pct >= 0 AND field_moisture_pct <= 100)),
  min_compaction_pct NUMERIC(5,2) NOT NULL DEFAULT 95.00 CHECK (min_compaction_pct > 0 AND min_compaction_pct <= 100),
  compaction_pct NUMERIC(6,2) NOT NULL CHECK (compaction_pct >= 0),
  pass BOOLEAN NOT NULL,
  tested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_soil_tests_tenant_sample
  ON public.soil_tests (tenant_id, sample_id);

-- -----------------------------------------------------------------------------
-- 8. NON-CONFORMITIES (Reportes de No Conformidad — RNC)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.non_conformities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  front_id UUID REFERENCES public.project_fronts(id) ON DELETE SET NULL,
  sample_id UUID REFERENCES public.samples(id) ON DELETE SET NULL,
  code TEXT NOT NULL CHECK (char_length(trim(code)) >= 3),
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  description TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'in_review', 'closed')),
  root_cause TEXT,
  corrective_action TEXT,
  closure_evidence_url TEXT,
  opened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_to TEXT,
  closed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_rnc_tenant_code UNIQUE (tenant_id, code),
  CONSTRAINT chk_rnc_closure_requirements CHECK (
    status <> 'closed' OR (
      root_cause IS NOT NULL AND char_length(trim(root_cause)) >= 3 AND
      corrective_action IS NOT NULL AND char_length(trim(corrective_action)) >= 3 AND
      closed_at IS NOT NULL
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_rnc_tenant_status
  ON public.non_conformities (tenant_id, status, severity);

-- -----------------------------------------------------------------------------
-- 9. CERTIFICATES (Certificados Inmutables con SHA-256 y QR)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  sample_id UUID NOT NULL REFERENCES public.samples(id) ON DELETE RESTRICT,
  certificate_code TEXT NOT NULL CHECK (char_length(trim(certificate_code)) >= 4),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  parent_certificate_id UUID REFERENCES public.certificates(id) ON DELETE RESTRICT,
  superseded_by_id UUID REFERENCES public.certificates(id) ON DELETE SET NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('approved', 'approved_with_observations', 'rejected')),
  canonical_payload JSONB NOT NULL,
  sha256_hash TEXT NOT NULL CHECK (sha256_hash ~ '^[a-f0-9]{64}$'),
  verify_token TEXT NOT NULL UNIQUE CHECK (char_length(trim(verify_token)) >= 8),
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'superseded', 'revoked')),
  revocation_reason TEXT,
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  issued_by_name TEXT NOT NULL CHECK (char_length(trim(issued_by_name)) >= 2),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_certificates_sample_version UNIQUE (sample_id, version),
  CONSTRAINT uq_certificates_tenant_code UNIQUE (tenant_id, certificate_code)
);

CREATE INDEX IF NOT EXISTS idx_certificates_tenant_issued
  ON public.certificates (tenant_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS idx_certificates_verify_token
  ON public.certificates (verify_token);

-- -----------------------------------------------------------------------------
-- 10. AUDIT LOGS (Bitácora Inmutable de Auditoría)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  before_data JSONB,
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_entity
  ON public.audit_logs (tenant_id, entity_type, entity_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- Generic updated_at trigger function
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_organizations_updated_at ON public.organizations;
CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_samples_updated_at ON public.samples;
CREATE TRIGGER trg_samples_updated_at
  BEFORE UPDATE ON public.samples
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_non_conformities_updated_at ON public.non_conformities;
CREATE TRIGGER trg_non_conformities_updated_at
  BEFORE UPDATE ON public.non_conformities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
