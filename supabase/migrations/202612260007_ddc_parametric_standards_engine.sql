-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0007: Parametric Standards Engine, Immutable Rules Snapshots & RLS
-- Audited against database-migrations-sql-migrations, supabase-audit-rls & qc-domain-guard
-- Zero-downtime safe, idempotent DDL for PostgreSQL / Supabase
-- LEGAL NOTICE: standards_catalog stores ONLY lightweight metadata references
-- (codes, regions, categories, formula keys). Zero copyrighted standard text.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTEND RBAC PERMISSIONS CATALOG (Add certificates:issue alongside create/approve)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_schema = 'public'
      AND table_name = 'permissions'
      AND constraint_name = 'permissions_action_check'
  ) THEN
    ALTER TABLE public.permissions DROP CONSTRAINT permissions_action_check;
  END IF;
END $$;

ALTER TABLE public.permissions
  ADD CONSTRAINT permissions_action_check
  CHECK (action IN ('read', 'create', 'update', 'approve', 'manage', 'issue'));

INSERT INTO public.permissions (module, action, description) VALUES
  ('certificates', 'issue', 'Emitir y sellar certificados inmutables SHA-256 y QR')
ON CONFLICT (module, action) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. STANDARDS CATALOG (Lightweight Reference Metadata Only — Zero Norm Text)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.standards_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL CHECK (char_length(trim(code)) >= 2 AND char_length(code) <= 64),
  region TEXT NOT NULL CHECK (region IN ('MX', 'US', 'BOTH')),
  category TEXT NOT NULL CHECK (category IN ('concrete', 'soil', 'general')),
  default_unit_system TEXT NOT NULL DEFAULT 'metric' CHECK (default_unit_system IN ('metric', 'imperial')),
  edition_year INTEGER CHECK (edition_year IS NULL OR (edition_year >= 1950 AND edition_year <= 2100)),
  formula_key TEXT NOT NULL CHECK (
    formula_key IN ('concrete_compression_cylinder', 'soil_compaction_proctor', 'general_inspection')
  ),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_standards_catalog_code_edition UNIQUE (code, edition_year)
);

CREATE INDEX IF NOT EXISTS idx_standards_catalog_active
  ON public.standards_catalog (is_active, category, region);

DROP TRIGGER IF EXISTS trg_standards_catalog_updated_at ON public.standards_catalog;
CREATE TRIGGER trg_standards_catalog_updated_at
  BEFORE UPDATE ON public.standards_catalog
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Lightweight metadata-only reference codes (NO literal standard text, NO copied tables)
INSERT INTO public.standards_catalog (
  code, region, category, default_unit_system, edition_year, formula_key, is_active
) VALUES
  ('NMX-C-083-ONNCCE', 'MX', 'concrete', 'metric', 2014, 'concrete_compression_cylinder', true),
  ('NMX-C-155-ONNCCE', 'MX', 'concrete', 'metric', 2014, 'concrete_compression_cylinder', true),
  ('ASTM-C39', 'US', 'concrete', 'imperial', 2021, 'concrete_compression_cylinder', true),
  ('ACI-318', 'BOTH', 'concrete', 'imperial', 2019, 'concrete_compression_cylinder', true),
  ('N-CMT-1-01', 'MX', 'soil', 'metric', 2022, 'soil_compaction_proctor', true),
  ('M-MMP-1-09', 'MX', 'soil', 'metric', 2006, 'soil_compaction_proctor', true),
  ('ASTM-D1557', 'US', 'soil', 'imperial', 2012, 'soil_compaction_proctor', true),
  ('AASHTO-T180', 'US', 'soil', 'imperial', 2020, 'soil_compaction_proctor', true),
  ('CUSTOM-CONCRETE', 'BOTH', 'concrete', 'metric', NULL, 'concrete_compression_cylinder', true),
  ('CUSTOM-SOIL', 'BOTH', 'soil', 'metric', NULL, 'soil_compaction_proctor', true)
ON CONFLICT (code, edition_year) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. PROJECT STANDARDS (Organization-Configured Criteria per Project & Category)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_standards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  standard_id UUID REFERENCES public.standards_catalog(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN ('concrete', 'soil', 'general')),
  region TEXT NOT NULL DEFAULT 'MX' CHECK (region IN ('MX', 'US', 'BOTH')),
  custom_reference_label TEXT CHECK (
    custom_reference_label IS NULL OR char_length(custom_reference_label) <= 120
  ),
  edition_year INTEGER CHECK (edition_year IS NULL OR (edition_year >= 1950 AND edition_year <= 2100)),
  unit_system TEXT NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
  criteria_source TEXT NOT NULL DEFAULT 'Configurado por la organización',
  criteria_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_project_standards_project_category UNIQUE (project_id, category)
);

CREATE INDEX IF NOT EXISTS idx_project_standards_tenant_project
  ON public.project_standards (tenant_id, project_id, category);

DROP TRIGGER IF EXISTS trg_project_standards_updated_at ON public.project_standards;
CREATE TRIGGER trg_project_standards_updated_at
  BEFORE UPDATE ON public.project_standards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. EXTEND TEST & SAMPLE TABLES WITH IMMUTABLE SNAPSHOT & PRELIMINARY VERDICT
-- -----------------------------------------------------------------------------
-- concrete_specimens
ALTER TABLE public.concrete_specimens
  ADD COLUMN IF NOT EXISTS standard_code TEXT,
  ADD COLUMN IF NOT EXISTS edition_year INTEGER,
  ADD COLUMN IF NOT EXISTS unit_system TEXT NOT NULL DEFAULT 'metric'
    CHECK (unit_system IN ('metric', 'imperial')),
  ADD COLUMN IF NOT EXISTS rules_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS computed_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS preliminary_verdict TEXT
    CHECK (preliminary_verdict IS NULL OR preliminary_verdict IN ('PASS', 'OBSERVATION', 'FAIL_RNC', 'MANUAL_REVIEW')),
  ADD COLUMN IF NOT EXISTS requires_human_review BOOLEAN NOT NULL DEFAULT false;

-- soil_tests
ALTER TABLE public.soil_tests
  ADD COLUMN IF NOT EXISTS standard_code TEXT,
  ADD COLUMN IF NOT EXISTS edition_year INTEGER,
  ADD COLUMN IF NOT EXISTS unit_system TEXT NOT NULL DEFAULT 'metric'
    CHECK (unit_system IN ('metric', 'imperial')),
  ADD COLUMN IF NOT EXISTS rules_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS computed_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS preliminary_verdict TEXT
    CHECK (preliminary_verdict IS NULL OR preliminary_verdict IN ('PASS', 'OBSERVATION', 'FAIL_RNC', 'MANUAL_REVIEW')),
  ADD COLUMN IF NOT EXISTS requires_human_review BOOLEAN NOT NULL DEFAULT false;

-- samples (header summary of active standard reference at sampling/review time)
ALTER TABLE public.samples
  ADD COLUMN IF NOT EXISTS standard_code TEXT,
  ADD COLUMN IF NOT EXISTS edition_year INTEGER,
  ADD COLUMN IF NOT EXISTS unit_system TEXT NOT NULL DEFAULT 'metric'
    CHECK (unit_system IN ('metric', 'imperial')),
  ADD COLUMN IF NOT EXISTS rules_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS computed_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS preliminary_verdict TEXT
    CHECK (preliminary_verdict IS NULL OR preliminary_verdict IN ('PASS', 'OBSERVATION', 'FAIL_RNC', 'MANUAL_REVIEW')),
  ADD COLUMN IF NOT EXISTS requires_human_review BOOLEAN NOT NULL DEFAULT false;

-- Unified read-only view `material_tests` with security_invoker so RLS is always enforced
CREATE OR REPLACE VIEW public.material_tests
WITH (security_invoker = true)
AS
SELECT
  cs.id,
  cs.tenant_id,
  cs.sample_id,
  'concrete'::text AS test_category,
  cs.specimen_code AS reference_code,
  cs.standard_code,
  cs.edition_year,
  cs.unit_system,
  cs.rules_snapshot,
  cs.computed_values,
  cs.preliminary_verdict,
  cs.requires_human_review,
  cs.pass,
  cs.tested_at,
  cs.created_at
FROM public.concrete_specimens cs
UNION ALL
SELECT
  st.id,
  st.tenant_id,
  st.sample_id,
  'soil'::text AS test_category,
  st.layer_name AS reference_code,
  st.standard_code,
  st.edition_year,
  st.unit_system,
  st.rules_snapshot,
  st.computed_values,
  st.preliminary_verdict,
  st.requires_human_review,
  st.pass,
  st.tested_at,
  st.created_at
FROM public.soil_tests st;

-- -----------------------------------------------------------------------------
-- 5. EXTEND CERTIFICATES WITH IMMUTABLE RULES SNAPSHOT & COMPUTED VALUES
-- -----------------------------------------------------------------------------
ALTER TABLE public.certificates
  ADD COLUMN IF NOT EXISTS rules_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS computed_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS criteria_source TEXT NOT NULL DEFAULT 'Configurado por la organización';

-- Strengthen immutability trigger on certificates to also lock rules_snapshot & computed_values
CREATE OR REPLACE FUNCTION public.prevent_certificate_tampering()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Certificates are immutable and cannot be deleted.';
  END IF;

  IF NEW.canonical_payload IS DISTINCT FROM OLD.canonical_payload
     OR NEW.sha256_hash IS DISTINCT FROM OLD.sha256_hash
     OR NEW.verify_token IS DISTINCT FROM OLD.verify_token
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.verdict IS DISTINCT FROM OLD.verdict
     OR NEW.issued_at IS DISTINCT FROM OLD.issued_at
     OR NEW.sample_id IS DISTINCT FROM OLD.sample_id
     OR NEW.rules_snapshot IS DISTINCT FROM OLD.rules_snapshot
     OR NEW.computed_values IS DISTINCT FROM OLD.computed_values
     OR NEW.criteria_source IS DISTINCT FROM OLD.criteria_source
  THEN
    RAISE EXCEPTION 'Immutable certificate fields (including rules_snapshot and computed_values) cannot be altered after issuance.';
  END IF;

  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. STRICT MULTI-TENANT RLS & RBAC POLICIES
-- -----------------------------------------------------------------------------
ALTER TABLE public.standards_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_standards ENABLE ROW LEVEL SECURITY;

-- standards_catalog: read-only reference metadata for authenticated users; writes only via platform admin
DROP POLICY IF EXISTS "standards_catalog_select_authenticated" ON public.standards_catalog;
CREATE POLICY "standards_catalog_select_authenticated" ON public.standards_catalog
  FOR SELECT TO authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "standards_catalog_manage_platform_admin" ON public.standards_catalog;
CREATE POLICY "standards_catalog_manage_platform_admin" ON public.standards_catalog
  FOR ALL TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- project_standards: strict tenant isolation + projects:manage / projects:update RBAC
DROP POLICY IF EXISTS "project_standards_select_tenant" ON public.project_standards;
CREATE POLICY "project_standards_select_tenant" ON public.project_standards
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "project_standards_insert_managers" ON public.project_standards;
CREATE POLICY "project_standards_insert_managers" ON public.project_standards
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects', 'manage')
      OR public.has_permission('projects', 'update')
      OR public.has_role(ARRAY['admin', 'technical_manager'])
    )
  );

DROP POLICY IF EXISTS "project_standards_update_managers" ON public.project_standards;
CREATE POLICY "project_standards_update_managers" ON public.project_standards
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects', 'manage')
      OR public.has_permission('projects', 'update')
      OR public.has_role(ARRAY['admin', 'technical_manager'])
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects', 'manage')
      OR public.has_permission('projects', 'update')
      OR public.has_role(ARRAY['admin', 'technical_manager'])
    )
  );

DROP POLICY IF EXISTS "project_standards_delete_managers" ON public.project_standards;
CREATE POLICY "project_standards_delete_managers" ON public.project_standards
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('projects', 'manage')
      OR public.has_role(ARRAY['admin'])
    )
  );

-- Align concrete_specimens, soil_tests, and certificates policies with dynamic RBAC permissions
DROP POLICY IF EXISTS "concrete_insert_lab" ON public.concrete_specimens;
CREATE POLICY "concrete_insert_lab" ON public.concrete_specimens
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('tests', 'create')
      OR public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
    )
  );

DROP POLICY IF EXISTS "concrete_update_lab" ON public.concrete_specimens;
CREATE POLICY "concrete_update_lab" ON public.concrete_specimens
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('tests', 'update')
      OR public.has_permission('tests', 'approve')
      OR public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('tests', 'update')
      OR public.has_permission('tests', 'approve')
      OR public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
    )
  );

DROP POLICY IF EXISTS "soil_insert_ops" ON public.soil_tests;
CREATE POLICY "soil_insert_ops" ON public.soil_tests
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('tests', 'create')
      OR public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
    )
  );

DROP POLICY IF EXISTS "soil_update_lab" ON public.soil_tests;
CREATE POLICY "soil_update_lab" ON public.soil_tests
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('tests', 'update')
      OR public.has_permission('tests', 'approve')
      OR public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('tests', 'update')
      OR public.has_permission('tests', 'approve')
      OR public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
    )
  );

DROP POLICY IF EXISTS "certs_insert_manager" ON public.certificates;
CREATE POLICY "certs_insert_manager" ON public.certificates
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_permission('certificates', 'issue')
      OR public.has_permission('certificates', 'approve')
      OR public.has_permission('certificates', 'create')
      OR public.has_role(ARRAY['admin', 'technical_manager'])
    )
  );
