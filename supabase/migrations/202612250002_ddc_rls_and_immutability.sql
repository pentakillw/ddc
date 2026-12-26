-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0002: Strict Multi-Tenant RLS, Immutability Triggers & Public Verify RPC
-- Audited against supabase-audit-rls & qc-domain-guard
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SECURITY HELPER FUNCTIONS (Explicit search_path to prevent hijacking)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_role(allowed_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = ANY(allowed_roles), false);
$$;

-- -----------------------------------------------------------------------------
-- 2. ENABLE ROW LEVEL SECURITY ON EVERY TABLE
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_fronts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.concrete_specimens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.soil_tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.non_conformities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 3. RLS POLICIES (Strict tenant isolation + RBAC, USING + WITH CHECK)
-- -----------------------------------------------------------------------------

-- ORGANIZATIONS
DROP POLICY IF EXISTS "org_select_own" ON public.organizations;
CREATE POLICY "org_select_own" ON public.organizations
  FOR SELECT TO authenticated
  USING (id = public.current_tenant_id());

DROP POLICY IF EXISTS "org_update_admin" ON public.organizations;
CREATE POLICY "org_update_admin" ON public.organizations
  FOR UPDATE TO authenticated
  USING (id = public.current_tenant_id() AND public.has_role(ARRAY['admin']))
  WITH CHECK (id = public.current_tenant_id() AND public.has_role(ARRAY['admin']));

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_tenant" ON public.profiles;
CREATE POLICY "profiles_select_tenant" ON public.profiles
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "profiles_insert_admin" ON public.profiles;
CREATE POLICY "profiles_insert_admin" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id() AND public.has_role(ARRAY['admin']));

DROP POLICY IF EXISTS "profiles_update_admin_or_self" ON public.profiles;
CREATE POLICY "profiles_update_admin_or_self" ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (public.has_role(ARRAY['admin']) OR id = auth.uid())
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      public.has_role(ARRAY['admin'])
      OR (id = auth.uid() AND role = public.current_user_role())
    )
  );

-- PROJECTS
DROP POLICY IF EXISTS "projects_select_tenant" ON public.projects;
CREATE POLICY "projects_select_tenant" ON public.projects
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "projects_insert_managers" ON public.projects;
CREATE POLICY "projects_insert_managers" ON public.projects
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

DROP POLICY IF EXISTS "projects_update_managers" ON public.projects;
CREATE POLICY "projects_update_managers" ON public.projects
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

DROP POLICY IF EXISTS "projects_delete_admin" ON public.projects;
CREATE POLICY "projects_delete_admin" ON public.projects
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin'])
  );

-- PROJECT FRONTS
DROP POLICY IF EXISTS "fronts_select_tenant" ON public.project_fronts;
CREATE POLICY "fronts_select_tenant" ON public.project_fronts
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "fronts_write_managers" ON public.project_fronts;
CREATE POLICY "fronts_write_managers" ON public.project_fronts
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

DROP POLICY IF EXISTS "fronts_update_managers" ON public.project_fronts;
CREATE POLICY "fronts_update_managers" ON public.project_fronts
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

DROP POLICY IF EXISTS "fronts_delete_admin" ON public.project_fronts;
CREATE POLICY "fronts_delete_admin" ON public.project_fronts
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin'])
  );

-- SAMPLES / INSPECTIONS
DROP POLICY IF EXISTS "samples_select_tenant" ON public.samples;
CREATE POLICY "samples_select_tenant" ON public.samples
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "samples_insert_ops" ON public.samples;
CREATE POLICY "samples_insert_ops" ON public.samples
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
  );

DROP POLICY IF EXISTS "samples_update_ops" ON public.samples;
CREATE POLICY "samples_update_ops" ON public.samples
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND status <> 'certified'
    AND public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
  );

DROP POLICY IF EXISTS "samples_delete_draft_admin" ON public.samples;
CREATE POLICY "samples_delete_draft_admin" ON public.samples
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND status = 'draft'
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

-- CONCRETE SPECIMENS
DROP POLICY IF EXISTS "concrete_select_tenant" ON public.concrete_specimens;
CREATE POLICY "concrete_select_tenant" ON public.concrete_specimens
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "concrete_insert_lab" ON public.concrete_specimens;
CREATE POLICY "concrete_insert_lab" ON public.concrete_specimens
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
  );

DROP POLICY IF EXISTS "concrete_update_lab" ON public.concrete_specimens;
CREATE POLICY "concrete_update_lab" ON public.concrete_specimens
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
  );

-- SOIL TESTS
DROP POLICY IF EXISTS "soil_select_tenant" ON public.soil_tests;
CREATE POLICY "soil_select_tenant" ON public.soil_tests
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "soil_insert_ops" ON public.soil_tests;
CREATE POLICY "soil_insert_ops" ON public.soil_tests
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
  );

DROP POLICY IF EXISTS "soil_update_lab" ON public.soil_tests;
CREATE POLICY "soil_update_lab" ON public.soil_tests
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'lab_tech', 'technical_manager'])
  );

-- NON-CONFORMITIES (RNC)
DROP POLICY IF EXISTS "rnc_select_tenant" ON public.non_conformities;
CREATE POLICY "rnc_select_tenant" ON public.non_conformities
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "rnc_insert_ops" ON public.non_conformities;
CREATE POLICY "rnc_insert_ops" ON public.non_conformities
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'field_tech', 'lab_tech', 'technical_manager'])
  );

DROP POLICY IF EXISTS "rnc_update_managers" ON public.non_conformities;
CREATE POLICY "rnc_update_managers" ON public.non_conformities
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager', 'lab_tech'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager', 'lab_tech'])
  );

-- CERTIFICATES (Authenticated tenant read & manager issue; public verify via RPC only)
DROP POLICY IF EXISTS "certs_select_tenant" ON public.certificates;
CREATE POLICY "certs_select_tenant" ON public.certificates
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "certs_insert_manager" ON public.certificates;
CREATE POLICY "certs_insert_manager" ON public.certificates
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

DROP POLICY IF EXISTS "certs_update_supersede_manager" ON public.certificates;
CREATE POLICY "certs_update_supersede_manager" ON public.certificates
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

-- AUDIT LOGS (Append-only within tenant)
DROP POLICY IF EXISTS "audit_select_tenant" ON public.audit_logs;
CREATE POLICY "audit_select_tenant" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );

DROP POLICY IF EXISTS "audit_insert_tenant" ON public.audit_logs;
CREATE POLICY "audit_insert_tenant" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id = public.current_tenant_id());

-- -----------------------------------------------------------------------------
-- 4. IMMUTABILITY & DOMAIN INTEGRITY TRIGGERS (qc-domain-guard)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.prevent_certified_sample_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'certified' THEN
    RAISE EXCEPTION 'Sample % is certified and immutable. Issue a versioned certificate revision instead.', OLD.folio;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_samples_immutable_when_certified ON public.samples;
CREATE TRIGGER trg_samples_immutable_when_certified
  BEFORE UPDATE OR DELETE ON public.samples
  FOR EACH ROW EXECUTE FUNCTION public.prevent_certified_sample_mutation();

CREATE OR REPLACE FUNCTION public.prevent_certified_test_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_sample_id UUID;
  v_status TEXT;
BEGIN
  v_sample_id := COALESCE(NEW.sample_id, OLD.sample_id);
  SELECT status INTO v_status FROM public.samples WHERE id = v_sample_id;
  IF v_status = 'certified' THEN
    RAISE EXCEPTION 'Cannot modify test results for certified sample %. Create a traceable revision instead.', v_sample_id;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_concrete_immutable_when_certified ON public.concrete_specimens;
CREATE TRIGGER trg_concrete_immutable_when_certified
  BEFORE INSERT OR UPDATE OR DELETE ON public.concrete_specimens
  FOR EACH ROW EXECUTE FUNCTION public.prevent_certified_test_mutation();

DROP TRIGGER IF EXISTS trg_soil_immutable_when_certified ON public.soil_tests;
CREATE TRIGGER trg_soil_immutable_when_certified
  BEFORE INSERT OR UPDATE OR DELETE ON public.soil_tests
  FOR EACH ROW EXECUTE FUNCTION public.prevent_certified_test_mutation();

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
  THEN
    RAISE EXCEPTION 'Immutable certificate fields cannot be altered after issuance.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_certificates_immutable ON public.certificates;
CREATE TRIGGER trg_certificates_immutable
  BEFORE UPDATE OR DELETE ON public.certificates
  FOR EACH ROW EXECUTE FUNCTION public.prevent_certificate_tampering();

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are append-only and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_append_only ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_append_only
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- -----------------------------------------------------------------------------
-- 5. PUBLIC CERTIFICATE VERIFICATION RPC (Read-only, minimal surface)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_certificate_by_token(p_token TEXT)
RETURNS TABLE (
  certificate_code TEXT,
  version INTEGER,
  status TEXT,
  verdict TEXT,
  sha256_hash TEXT,
  canonical_payload JSONB,
  issued_by_name TEXT,
  issued_at TIMESTAMPTZ,
  organization_name TEXT,
  project_name TEXT,
  project_location TEXT,
  sample_folio TEXT,
  sample_type TEXT,
  superseded_by_token TEXT,
  revocation_reason TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.certificate_code,
    c.version,
    c.status,
    c.verdict,
    c.sha256_hash,
    c.canonical_payload,
    c.issued_by_name,
    c.issued_at,
    o.name AS organization_name,
    p.name AS project_name,
    p.location AS project_location,
    s.folio AS sample_folio,
    s.type AS sample_type,
    sup.verify_token AS superseded_by_token,
    c.revocation_reason
  FROM public.certificates c
  INNER JOIN public.organizations o ON o.id = c.tenant_id
  INNER JOIN public.projects p ON p.id = c.project_id
  INNER JOIN public.samples s ON s.id = c.sample_id
  LEFT JOIN public.certificates sup ON sup.id = c.superseded_by_id
  WHERE c.verify_token = p_token
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.verify_certificate_by_token(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_certificate_by_token(TEXT) TO anon, authenticated;
