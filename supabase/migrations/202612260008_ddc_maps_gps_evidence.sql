-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0008: Embedded Maps Geolocation, Geofencing & Evidence Attachments
-- Audited against database-migrations-sql-migrations, supabase-audit-rls, qc-domain-guard
-- Zero-downtime safe, idempotent DDL for PostgreSQL / Supabase
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ADD GEOLOCATION & GEOFENCING COLUMNS TO PROJECTS & PROJECT FRONTS
-- -----------------------------------------------------------------------------
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS lat NUMERIC(9,6) CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  ADD COLUMN IF NOT EXISTS lng NUMERIC(9,6) CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  ADD COLUMN IF NOT EXISTS accuracy_m NUMERIC(8,2) CHECK (accuracy_m IS NULL OR accuracy_m >= 0),
  ADD COLUMN IF NOT EXISTS location_source TEXT CHECK (location_source IS NULL OR location_source IN ('gps', 'manual_pin', 'project_default')),
  ADD COLUMN IF NOT EXISTS geofence_radius_m NUMERIC(8,2) CHECK (geofence_radius_m IS NULL OR geofence_radius_m > 0),
  ADD COLUMN IF NOT EXISTS zone_reference TEXT;

ALTER TABLE public.project_fronts
  ADD COLUMN IF NOT EXISTS lat NUMERIC(9,6) CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  ADD COLUMN IF NOT EXISTS lng NUMERIC(9,6) CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  ADD COLUMN IF NOT EXISTS accuracy_m NUMERIC(8,2) CHECK (accuracy_m IS NULL OR accuracy_m >= 0),
  ADD COLUMN IF NOT EXISTS location_source TEXT CHECK (location_source IS NULL OR location_source IN ('gps', 'manual_pin', 'project_default')),
  ADD COLUMN IF NOT EXISTS geofence_radius_m NUMERIC(8,2) CHECK (geofence_radius_m IS NULL OR geofence_radius_m > 0),
  ADD COLUMN IF NOT EXISTS zone_reference TEXT;

-- -----------------------------------------------------------------------------
-- 2. ADD GEOLOCATION COLUMNS TO INSPECTIONS (SAMPLES) & MATERIAL TESTS
-- -----------------------------------------------------------------------------
ALTER TABLE public.samples
  ADD COLUMN IF NOT EXISTS lat NUMERIC(9,6) CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  ADD COLUMN IF NOT EXISTS lng NUMERIC(9,6) CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  ADD COLUMN IF NOT EXISTS accuracy_m NUMERIC(8,2) CHECK (accuracy_m IS NULL OR accuracy_m >= 0),
  ADD COLUMN IF NOT EXISTS location_source TEXT CHECK (location_source IS NULL OR location_source IN ('gps', 'manual_pin', 'project_default')),
  ADD COLUMN IF NOT EXISTS geofence_radius_m NUMERIC(8,2) CHECK (geofence_radius_m IS NULL OR geofence_radius_m > 0);

-- Backfill lat/lng from legacy gps_lat/gps_lng without locking existing rows
UPDATE public.samples
SET
  lat = COALESCE(lat, gps_lat),
  lng = COALESCE(lng, gps_lng),
  location_source = COALESCE(location_source, 'gps')
WHERE (gps_lat IS NOT NULL OR gps_lng IS NOT NULL)
  AND (lat IS NULL OR lng IS NULL);

ALTER TABLE public.concrete_specimens
  ADD COLUMN IF NOT EXISTS lat NUMERIC(9,6) CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  ADD COLUMN IF NOT EXISTS lng NUMERIC(9,6) CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  ADD COLUMN IF NOT EXISTS accuracy_m NUMERIC(8,2) CHECK (accuracy_m IS NULL OR accuracy_m >= 0),
  ADD COLUMN IF NOT EXISTS location_source TEXT CHECK (location_source IS NULL OR location_source IN ('gps', 'manual_pin', 'project_default')),
  ADD COLUMN IF NOT EXISTS geofence_radius_m NUMERIC(8,2) CHECK (geofence_radius_m IS NULL OR geofence_radius_m > 0);

ALTER TABLE public.soil_tests
  ADD COLUMN IF NOT EXISTS lat NUMERIC(9,6) CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  ADD COLUMN IF NOT EXISTS lng NUMERIC(9,6) CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  ADD COLUMN IF NOT EXISTS accuracy_m NUMERIC(8,2) CHECK (accuracy_m IS NULL OR accuracy_m >= 0),
  ADD COLUMN IF NOT EXISTS location_source TEXT CHECK (location_source IS NULL OR location_source IN ('gps', 'manual_pin', 'project_default')),
  ADD COLUMN IF NOT EXISTS geofence_radius_m NUMERIC(8,2) CHECK (geofence_radius_m IS NULL OR geofence_radius_m > 0);

-- -----------------------------------------------------------------------------
-- 3. DYNAMIC RBAC HELPER FOR RLS (mirrors src/lib/rbac-server.ts)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_tenant_permission(p_module TEXT, p_action TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id UUID;
  v_role TEXT;
  v_has_member BOOLEAN;
  v_allowed BOOLEAN;
BEGIN
  SELECT tenant_id, role INTO v_tenant_id, v_role
  FROM public.profiles
  WHERE id = auth.uid()
    AND is_active = true
  LIMIT 1;

  IF v_tenant_id IS NULL THEN
    RETURN false;
  END IF;

  -- Check dynamic RBAC membership first if table exists and user has a membership row
  IF to_regclass('public.tenant_members') IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.tenant_members tm
      WHERE tm.tenant_id = v_tenant_id
        AND tm.user_id = auth.uid()
    ) INTO v_has_member;

    IF v_has_member THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.tenant_members tm
        INNER JOIN public.roles r ON r.id = tm.role_id
        LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
        LEFT JOIN public.permissions p ON p.id = rp.permission_id
        WHERE tm.tenant_id = v_tenant_id
          AND tm.user_id = auth.uid()
          AND tm.is_active = true
          AND (
            tm.is_owner = true
            OR r.is_owner = true
            OR (p.module = p_module AND p.action IN (p_action, 'manage'))
          )
      ) INTO v_allowed;

      RETURN COALESCE(v_allowed, false);
    END IF;
  END IF;

  -- Safe fallback to legacy profiles.role
  IF v_role = 'admin' THEN
    RETURN true;
  END IF;

  IF v_role = 'technical_manager' THEN
    RETURN p_module IN ('inspections', 'tests', 'rnc', 'certificates', 'projects', 'support')
       AND p_action IN ('read', 'create', 'update', 'approve', 'issue');
  END IF;

  IF v_role IN ('field_tech', 'lab_tech') THEN
    IF p_module IN ('inspections', 'tests', 'rnc') AND p_action IN ('read', 'create', 'update') THEN
      RETURN true;
    END IF;
    RETURN p_action = 'read';
  END IF;

  RETURN p_action = 'read';
END;
$$;

REVOKE ALL ON FUNCTION public.has_tenant_permission(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_tenant_permission(TEXT, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- 4. EVIDENCE ATTACHMENTS TABLE (Original + Stamped Derivative + SHA-256 + GPS)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.evidence_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE RESTRICT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('inspection', 'test', 'rnc')),
  entity_id UUID NOT NULL,
  original_path TEXT NOT NULL CHECK (char_length(trim(original_path)) >= 5),
  stamped_path TEXT NOT NULL CHECK (char_length(trim(stamped_path)) >= 5),
  sha256_hex TEXT NOT NULL CHECK (sha256_hex ~ '^[a-f0-9]{64}$'),
  lat NUMERIC(9,6) CHECK (lat IS NULL OR (lat >= -90 AND lat <= 90)),
  lng NUMERIC(9,6) CHECK (lng IS NULL OR (lng >= -180 AND lng <= 180)),
  accuracy_m NUMERIC(8,2) CHECK (accuracy_m IS NULL OR accuracy_m >= 0),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  location_source TEXT NOT NULL DEFAULT 'project_default'
    CHECK (location_source IN ('gps', 'manual_pin', 'project_default')),
  file_name TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evidence_attachments_tenant_entity
  ON public.evidence_attachments (tenant_id, entity_type, entity_id, captured_at DESC);

CREATE INDEX IF NOT EXISTS idx_evidence_attachments_tenant_project
  ON public.evidence_attachments (tenant_id, project_id, captured_at DESC);

CREATE INDEX IF NOT EXISTS idx_evidence_attachments_sha256
  ON public.evidence_attachments (tenant_id, sha256_hex);

-- Strict Multi-Tenant RLS on evidence_attachments
ALTER TABLE public.evidence_attachments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "evidence_select_tenant" ON public.evidence_attachments;
CREATE POLICY "evidence_select_tenant" ON public.evidence_attachments
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "evidence_insert_rbac" ON public.evidence_attachments;
CREATE POLICY "evidence_insert_rbac" ON public.evidence_attachments
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      (entity_type = 'inspection' AND public.has_tenant_permission('inspections', 'create'))
      OR (entity_type = 'test' AND public.has_tenant_permission('tests', 'create'))
      OR (entity_type = 'rnc' AND public.has_tenant_permission('rnc', 'create'))
    )
  );

DROP POLICY IF EXISTS "evidence_delete_admin" ON public.evidence_attachments;
CREATE POLICY "evidence_delete_admin" ON public.evidence_attachments
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_role(ARRAY['admin'])
  );

-- Immutability guard: block UPDATE/DELETE on evidence linked to a certified sample
CREATE OR REPLACE FUNCTION public.prevent_certified_evidence_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_sample_status TEXT;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Evidence attachments are append-only and immutable after upload.';
  END IF;

  IF OLD.entity_type = 'inspection' THEN
    SELECT status INTO v_sample_status FROM public.samples WHERE id = OLD.entity_id;
    IF v_sample_status = 'certified' THEN
      RAISE EXCEPTION 'Cannot delete evidence attached to certified sample %.', OLD.entity_id;
    END IF;
  ELSIF OLD.entity_type = 'test' THEN
    SELECT s.status INTO v_sample_status
    FROM public.samples s
    WHERE s.id = (
      SELECT sample_id FROM public.concrete_specimens WHERE id = OLD.entity_id
      UNION ALL
      SELECT sample_id FROM public.soil_tests WHERE id = OLD.entity_id
      LIMIT 1
    );
    IF v_sample_status = 'certified' THEN
      RAISE EXCEPTION 'Cannot delete evidence attached to a certified test.';
    END IF;
  END IF;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_evidence_immutable ON public.evidence_attachments;
CREATE TRIGGER trg_evidence_immutable
  BEFORE UPDATE OR DELETE ON public.evidence_attachments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_certified_evidence_mutation();

-- -----------------------------------------------------------------------------
-- 5. PRIVATE STORAGE BUCKET FOR EVIDENCE (ddc-evidence) + STRICT TENANT RLS
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ddc-evidence',
  'ddc-evidence',
  false,
  15728640,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "ddc_evidence_storage_select_tenant" ON storage.objects;
CREATE POLICY "ddc_evidence_storage_select_tenant" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'ddc-evidence'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS "ddc_evidence_storage_insert_tenant" ON storage.objects;
CREATE POLICY "ddc_evidence_storage_insert_tenant" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ddc-evidence'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
    AND (
      public.has_tenant_permission('inspections', 'create')
      OR public.has_tenant_permission('tests', 'create')
      OR public.has_tenant_permission('rnc', 'create')
    )
  );
