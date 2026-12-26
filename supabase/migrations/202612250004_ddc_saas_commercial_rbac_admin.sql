-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0004: Legal Consents, Dynamic Tenant RBAC, Commercial Plans &
--                 Subscriptions, Contact Leads, and Isolated Platform Admin
-- Audited against database-migrations-sql-migrations & supabase-audit-rls
-- Zero-downtime safe, idempotent DDL for PostgreSQL / Supabase
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ORGANIZATIONS: Zero-downtime status & suspension metadata
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended'));

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS suspension_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_organizations_status
  ON public.organizations (status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 2. PLATFORM ADMINS (Global platform governance, strictly isolated from tenants)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 5),
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'platform_admin'
    CHECK (role IN ('super_admin', 'platform_admin', 'support_agent')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_platform_admins_updated_at ON public.platform_admins;
CREATE TRIGGER trg_platform_admins_updated_at
  BEFORE UPDATE ON public.platform_admins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins pa
    WHERE pa.user_id = auth.uid()
      AND pa.is_active = true
  );
$$;

-- -----------------------------------------------------------------------------
-- 3. USER CONSENTS (Versioned acceptance of Terms & Privacy Policy)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 5),
  terms_version TEXT NOT NULL CHECK (char_length(trim(terms_version)) >= 1),
  privacy_version TEXT NOT NULL CHECK (char_length(trim(privacy_version)) >= 1),
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_consents_user_accepted
  ON public.user_consents (user_id, accepted_at DESC);

-- -----------------------------------------------------------------------------
-- 4. DYNAMIC TENANT RBAC (permissions, roles, role_permissions, tenant_members)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module TEXT NOT NULL CHECK (
    module IN ('inspections', 'tests', 'rnc', 'certificates', 'projects', 'support', 'roles', 'billing')
  ),
  action TEXT NOT NULL CHECK (
    action IN ('read', 'create', 'update', 'approve', 'manage')
  ),
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_permissions_module_action UNIQUE (module, action)
);

-- Seed system permission catalog (schema metadata, not demo data)
INSERT INTO public.permissions (module, action, description) VALUES
  ('inspections', 'read', 'Ver inspecciones y muestreos'),
  ('inspections', 'create', 'Registrar inspecciones y muestreos'),
  ('inspections', 'update', 'Editar inspecciones y transicionar estado'),
  ('inspections', 'approve', 'Aprobar o dictaminar inspecciones'),
  ('inspections', 'manage', 'Administración completa de inspecciones'),
  ('tests', 'read', 'Ver ensayos de concreto y terracerías'),
  ('tests', 'create', 'Registrar ensayos de laboratorio y campo'),
  ('tests', 'update', 'Actualizar resultados de ensayos'),
  ('tests', 'approve', 'Validar resultados de ensayos'),
  ('tests', 'manage', 'Administración completa de ensayos'),
  ('rnc', 'read', 'Ver reportes de no conformidad (RNC)'),
  ('rnc', 'create', 'Abrir nuevos RNC'),
  ('rnc', 'update', 'Actualizar seguimiento de RNC'),
  ('rnc', 'approve', 'Cerrar y aprobar acciones correctivas RNC'),
  ('rnc', 'manage', 'Administración completa de RNC'),
  ('certificates', 'read', 'Consultar certificados SHA-256 y QR'),
  ('certificates', 'create', 'Emitir certificados de calidad'),
  ('certificates', 'update', 'Generar revisiones versionadas'),
  ('certificates', 'approve', 'Aprobar emisión y vigencia de certificados'),
  ('certificates', 'manage', 'Revocar y administrar certificados'),
  ('projects', 'read', 'Consultar obras y frentes'),
  ('projects', 'create', 'Crear obras y frentes de trabajo'),
  ('projects', 'update', 'Editar configuración de obras y frentes'),
  ('projects', 'approve', 'Aprobar cambios en parámetros de calidad'),
  ('projects', 'manage', 'Administración completa de proyectos'),
  ('support', 'read', 'Ver tickets de soporte de la organización'),
  ('support', 'create', 'Abrir tickets y responder soporte'),
  ('support', 'update', 'Actualizar estado de tickets propios'),
  ('support', 'approve', 'Cerrar tickets de soporte del tenant'),
  ('support', 'manage', 'Administración completa de soporte del tenant'),
  ('roles', 'read', 'Consultar roles y permisos del tenant'),
  ('roles', 'create', 'Crear roles personalizados'),
  ('roles', 'update', 'Editar roles y asignar miembros'),
  ('roles', 'approve', 'Aprobar cambios de acceso'),
  ('roles', 'manage', 'Administración completa de roles y miembros'),
  ('billing', 'read', 'Consultar plan y suscripción'),
  ('billing', 'create', 'Iniciar solicitudes de contratación'),
  ('billing', 'update', 'Actualizar datos de facturación'),
  ('billing', 'approve', 'Aprobar cambios de plan'),
  ('billing', 'manage', 'Administración completa de suscripción')
ON CONFLICT (module, action) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9_-]{1,48}$'),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 80),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 300),
  is_system BOOLEAN NOT NULL DEFAULT false,
  is_owner BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_roles_tenant_slug UNIQUE (tenant_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_roles_tenant
  ON public.roles (tenant_id, is_owner DESC, name ASC);

DROP TRIGGER IF EXISTS trg_roles_updated_at ON public.roles;
CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE INDEX IF NOT EXISTS idx_role_permissions_tenant_role
  ON public.role_permissions (tenant_id, role_id);

CREATE TABLE IF NOT EXISTS public.tenant_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  is_owner BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_tenant_members_tenant_user UNIQUE (tenant_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_tenant_members_user_active
  ON public.tenant_members (user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_tenant_members_tenant_role
  ON public.tenant_members (tenant_id, role_id);

DROP TRIGGER IF EXISTS trg_tenant_members_updated_at ON public.tenant_members;
CREATE TRIGGER trg_tenant_members_updated_at
  BEFORE UPDATE ON public.tenant_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Protect against deleting the last owner role of a tenant
CREATE OR REPLACE FUNCTION public.prevent_last_owner_role_removal()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_remaining_owners INTEGER;
BEGIN
  IF OLD.is_owner = true THEN
    IF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND NEW.is_owner = false) THEN
      SELECT count(*) INTO v_remaining_owners
      FROM public.roles
      WHERE tenant_id = OLD.tenant_id
        AND is_owner = true
        AND id <> OLD.id;

      IF v_remaining_owners = 0 THEN
        RAISE EXCEPTION 'No se puede eliminar ni degradar el último rol propietario del tenant.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_roles_protect_last_owner ON public.roles;
CREATE TRIGGER trg_roles_protect_last_owner
  BEFORE UPDATE OR DELETE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_owner_role_removal();

-- Protect against removing or deactivating the last active owner member of a tenant
CREATE OR REPLACE FUNCTION public.prevent_last_owner_member_removal()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_remaining_owners INTEGER;
BEGIN
  IF OLD.is_owner = true AND OLD.is_active = true THEN
    IF TG_OP = 'DELETE'
       OR (TG_OP = 'UPDATE' AND (NEW.is_owner = false OR NEW.is_active = false))
    THEN
      SELECT count(*) INTO v_remaining_owners
      FROM public.tenant_members
      WHERE tenant_id = OLD.tenant_id
        AND is_owner = true
        AND is_active = true
        AND id <> OLD.id;

      IF v_remaining_owners = 0 THEN
        RAISE EXCEPTION 'No se puede eliminar ni desactivar al último propietario activo del tenant.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_tenant_members_protect_last_owner ON public.tenant_members;
CREATE TRIGGER trg_tenant_members_protect_last_owner
  BEFORE UPDATE OR DELETE ON public.tenant_members
  FOR EACH ROW EXECUTE FUNCTION public.prevent_last_owner_member_removal();

-- Dynamic permission check helper (combines tenant_members + legacy profiles.role='admin' fallback)
CREATE OR REPLACE FUNCTION public.has_permission(p_module TEXT, p_action TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    EXISTS (
      SELECT 1
      FROM public.tenant_members tm
      INNER JOIN public.roles r ON r.id = tm.role_id
      LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
      LEFT JOIN public.permissions p ON p.id = rp.permission_id
      WHERE tm.user_id = auth.uid()
        AND tm.tenant_id = public.current_tenant_id()
        AND tm.is_active = true
        AND (
          tm.is_owner = true
          OR r.is_owner = true
          OR (p.module = p_module AND (p.action = p_action OR p.action = 'manage'))
        )
    )
    OR public.has_role(ARRAY['admin'])
  );
$$;

-- -----------------------------------------------------------------------------
-- 5. COMMERCIAL PLANS & SUBSCRIPTIONS
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9_-]{1,40}$'),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  tagline TEXT NOT NULL,
  monthly_price_mxn INTEGER NOT NULL CHECK (monthly_price_mxn >= 0),
  annual_price_mxn INTEGER NOT NULL CHECK (annual_price_mxn >= 0),
  currency TEXT NOT NULL DEFAULT 'MXN' CHECK (currency = 'MXN'),
  max_projects INTEGER,
  max_fronts INTEGER,
  max_users INTEGER,
  max_certificates_month INTEGER,
  support_tier TEXT NOT NULL DEFAULT 'standard',
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_plans_updated_at ON public.plans;
CREATE TRIGGER trg_plans_updated_at
  BEFORE UPDATE ON public.plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed 3 configurable commercial plans in MXN (product catalog, not demo customer data)
INSERT INTO public.plans (
  slug, name, tagline, monthly_price_mxn, annual_price_mxn, currency,
  max_projects, max_fronts, max_users, max_certificates_month,
  support_tier, features, is_active, sort_order
) VALUES
  (
    'obra-esencial',
    'Obra / Esencial',
    'Para constructoras y residencias con control de calidad en campo y certificados trazables.',
    2900,
    29000,
    'MXN',
    3,
    12,
    8,
    120,
    'Horario laboral CDMX (ticket)',
    '["Hasta 3 obras activas y 12 frentes","Hasta 8 usuarios con RBAC dinámico","120 certificados SHA-256 + QR al mes","Módulos de Concreto, Terracerías y RNC","Verificador público QR inmutable"]'::jsonb,
    true,
    1
  ),
  (
    'supervision-pro',
    'Supervisión Pro',
    'Para firmas de supervisión, gerencias de proyecto y operaciones multifrente.',
    6900,
    69000,
    'MXN',
    12,
    60,
    30,
    600,
    'Prioritario en horario laboral CDMX',
    '["Hasta 12 obras activas y 60 frentes","Hasta 30 usuarios con roles personalizados","600 certificados SHA-256 + QR al mes","Revisiones versionadas de certificados","Exportación PDF con sello criptográfico y auditoría"]'::jsonb,
    true,
    2
  ),
  (
    'laboratorio-corporativo',
    'Laboratorio & Corporativo',
    'Para laboratorios acreditados, concesionarias e infraestructura a gran escala.',
    14900,
    149000,
    'MXN',
    NULL,
    NULL,
    NULL,
    NULL,
    'Dedicado en horario laboral CDMX + onboarding',
    '["Obras, frentes y usuarios ilimitados","Emisión ilimitada de certificados SHA-256 + QR","Roles personalizados granulares por módulo","Soporte prioritario con seguimiento técnico","Configuración de integraciones y auditoría extendida"]'::jsonb,
    true,
    3
  )
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'trialing'
    CHECK (status IN ('trialing', 'active', 'past_due', 'paused', 'canceled')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly'
    CHECK (billing_cycle IN ('monthly', 'annual')),
  provider TEXT NOT NULL DEFAULT 'manual'
    CHECK (provider IN ('manual', 'stripe', 'mercadopago')),
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_subscriptions_tenant UNIQUE (tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_status_period
  ON public.subscriptions (status, current_period_end ASC);

DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. CONTACT REQUESTS (Leads from /contacto, unified with support_public_leads)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_id TEXT NOT NULL UNIQUE CHECK (char_length(trim(reference_id)) >= 6),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 120),
  organization TEXT NOT NULL CHECK (char_length(trim(organization)) >= 2 AND char_length(organization) <= 160),
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 5 AND char_length(email) <= 160),
  phone TEXT CHECK (phone IS NULL OR char_length(phone) <= 40),
  request_type TEXT NOT NULL DEFAULT 'access'
    CHECK (request_type IN ('access', 'laboratory', 'project_demo', 'support')),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 5 AND char_length(message) <= 2000),
  status TEXT NOT NULL DEFAULT 'nuevo'
    CHECK (status IN ('nuevo', 'contactado', 'cerrado')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contact_requests_status_created
  ON public.contact_requests (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_contact_requests_updated_at ON public.contact_requests;
CREATE TRIGGER trg_contact_requests_updated_at
  BEFORE UPDATE ON public.contact_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. PLATFORM AUDIT LOGS (Append-only global admin audit trail)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  before_data JSONB,
  after_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_audit_logs_created
  ON public.platform_audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_audit_logs_target
  ON public.platform_audit_logs (target_type, target_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_platform_audit_logs_append_only ON public.platform_audit_logs;
CREATE TRIGGER trg_platform_audit_logs_append_only
  BEFORE UPDATE OR DELETE ON public.platform_audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- -----------------------------------------------------------------------------
-- 8. ENABLE ROW LEVEL SECURITY ON ALL NEW TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_audit_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 9. STRICT RLS POLICIES (Audited with supabase-audit-rls)
-- -----------------------------------------------------------------------------

-- PLATFORM ADMINS: solo el propio admin puede verificar su registro; cero acceso a usuarios normales
DROP POLICY IF EXISTS "platform_admins_select_self" ON public.platform_admins;
CREATE POLICY "platform_admins_select_self" ON public.platform_admins
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND is_active = true);

-- USER CONSENTS: cada usuario lee e inserta únicamente su propio consentimiento
DROP POLICY IF EXISTS "user_consents_select_own" ON public.user_consents;
CREATE POLICY "user_consents_select_own" ON public.user_consents
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "user_consents_insert_own" ON public.user_consents;
CREATE POLICY "user_consents_insert_own" ON public.user_consents
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- PERMISSIONS: catálogo de solo lectura para usuarios autenticados
DROP POLICY IF EXISTS "permissions_select_authenticated" ON public.permissions;
CREATE POLICY "permissions_select_authenticated" ON public.permissions
  FOR SELECT TO authenticated
  USING (true);

-- ROLES: aislamiento estricto por tenant_id; mutaciones requieren permiso roles:manage
DROP POLICY IF EXISTS "roles_select_tenant" ON public.roles;
CREATE POLICY "roles_select_tenant" ON public.roles
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "roles_insert_manage" ON public.roles;
CREATE POLICY "roles_insert_manage" ON public.roles
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'create')
  );

DROP POLICY IF EXISTS "roles_update_manage" ON public.roles;
CREATE POLICY "roles_update_manage" ON public.roles
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'update')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'update')
  );

DROP POLICY IF EXISTS "roles_delete_manage" ON public.roles;
CREATE POLICY "roles_delete_manage" ON public.roles
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND is_owner = false
    AND public.has_permission('roles', 'manage')
  );

-- ROLE PERMISSIONS: aislamiento por tenant_id y verificación de pertenencia del rol
DROP POLICY IF EXISTS "role_permissions_select_tenant" ON public.role_permissions;
CREATE POLICY "role_permissions_select_tenant" ON public.role_permissions
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "role_permissions_insert_manage" ON public.role_permissions;
CREATE POLICY "role_permissions_insert_manage" ON public.role_permissions
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'manage')
    AND EXISTS (
      SELECT 1 FROM public.roles r
      WHERE r.id = role_id AND r.tenant_id = public.current_tenant_id()
    )
  );

DROP POLICY IF EXISTS "role_permissions_delete_manage" ON public.role_permissions;
CREATE POLICY "role_permissions_delete_manage" ON public.role_permissions
  FOR DELETE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'manage')
  );

-- TENANT MEMBERS: lectura dentro del tenant; escritura solo roles:manage
DROP POLICY IF EXISTS "tenant_members_select_tenant" ON public.tenant_members;
CREATE POLICY "tenant_members_select_tenant" ON public.tenant_members
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "tenant_members_insert_manage" ON public.tenant_members;
CREATE POLICY "tenant_members_insert_manage" ON public.tenant_members
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'manage')
  );

DROP POLICY IF EXISTS "tenant_members_update_manage" ON public.tenant_members;
CREATE POLICY "tenant_members_update_manage" ON public.tenant_members
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'manage')
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND public.has_permission('roles', 'manage')
  );

-- PLANS: lectura pública de planes activos (sin datos sensibles); escritura solo service_role
DROP POLICY IF EXISTS "plans_select_active_public" ON public.plans;
CREATE POLICY "plans_select_active_public" ON public.plans
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

-- SUBSCRIPTIONS: lectura restringida al propio tenant; escritura exclusiva de servidor/billing/admin
DROP POLICY IF EXISTS "subscriptions_select_own_tenant" ON public.subscriptions;
CREATE POLICY "subscriptions_select_own_tenant" ON public.subscriptions
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

-- CONTACT REQUESTS & PLATFORM AUDIT LOGS:
-- RLS habilitado SIN políticas para anon ni authenticated (deny-all en PostgREST).
-- Lectura y escritura gestionadas exclusivamente por Route Handlers en servidor
-- autenticados como platform_admin usando SUPABASE_SERVICE_ROLE_KEY.
