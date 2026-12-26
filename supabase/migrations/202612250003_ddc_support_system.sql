-- =============================================================================
-- DDC (Delegación de Construcción — en honor a Daniel Duarte Cano)
-- Migration 0003: Controlled Support System (Schedules, Tickets, Messages,
--                 Public Leads & Private Attachment Storage)
-- Audited against database-migrations-sql-migrations & supabase-audit-rls
-- Zero-downtime safe, idempotent DDL for PostgreSQL / Supabase
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SUPPORT SCHEDULES (Fuente única de horarios en DB opcional; fallback .env)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_schedules (
  day_of_week SMALLINT PRIMARY KEY CHECK (day_of_week BETWEEN 0 AND 6),
  is_open BOOLEAN NOT NULL DEFAULT false,
  open_time TIME,
  close_time TIME,
  timezone TEXT NOT NULL DEFAULT 'America/Mexico_City'
    CHECK (timezone = 'America/Mexico_City'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_support_schedules_window CHECK (
    (is_open = false AND open_time IS NULL AND close_time IS NULL)
    OR (is_open = true AND open_time IS NOT NULL AND close_time IS NOT NULL AND close_time > open_time)
  )
);

DROP TRIGGER IF EXISTS trg_support_schedules_updated_at ON public.support_schedules;
CREATE TRIGGER trg_support_schedules_updated_at
  BEFORE UPDATE ON public.support_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. SUPPORT TICKETS (Soporte de Cuenta Multi-Tenant)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  route_path TEXT NOT NULL CHECK (char_length(trim(route_path)) >= 1 AND char_length(route_path) <= 255),
  subject TEXT NOT NULL CHECK (char_length(trim(subject)) >= 3 AND char_length(subject) <= 200),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'waiting_support', 'resolved', 'closed')),
  priority TEXT NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  error_summary TEXT CHECK (error_summary IS NULL OR char_length(error_summary) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_tickets_tenant_status
  ON public.support_tickets (tenant_id, status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_tickets_tenant_creator
  ON public.support_tickets (tenant_id, created_by, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_tickets_project
  ON public.support_tickets (project_id)
  WHERE project_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_support_tickets_updated_at ON public.support_tickets;
CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. SUPPORT MESSAGES (Hilo de mensajes por ticket dentro del tenant)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  sender_type TEXT NOT NULL CHECK (sender_type IN ('user', 'support', 'system')),
  sender_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  body TEXT NOT NULL CHECK (char_length(trim(body)) >= 1 AND char_length(body) <= 4000),
  attachment_path TEXT CHECK (
    attachment_path IS NULL
    OR (char_length(trim(attachment_path)) >= 5 AND attachment_path NOT LIKE '%..%')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_created
  ON public.support_messages (ticket_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_support_messages_tenant_created
  ON public.support_messages (tenant_id, created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. SUPPORT PUBLIC LEADS (Consultas de landing; cero exposición pública de PII)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_public_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE CHECK (char_length(trim(reference_code)) >= 8),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2 AND char_length(full_name) <= 120),
  organization TEXT CHECK (organization IS NULL OR char_length(organization) <= 160),
  email TEXT NOT NULL CHECK (char_length(trim(email)) >= 5 AND char_length(email) <= 160),
  phone TEXT CHECK (phone IS NULL OR char_length(phone) <= 40),
  inquiry_type TEXT NOT NULL DEFAULT 'general'
    CHECK (inquiry_type IN ('general', 'commercial_demo', 'onboarding', 'certification_help')),
  message TEXT NOT NULL CHECK (char_length(trim(message)) >= 5 AND char_length(message) <= 2000),
  source_route TEXT NOT NULL DEFAULT '/' CHECK (char_length(trim(source_route)) >= 1),
  submitted_during_hours BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_public_leads_created
  ON public.support_public_leads (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_public_leads_status
  ON public.support_public_leads (status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 5. ENABLE ROW LEVEL SECURITY ON ALL SUPPORT TABLES
-- -----------------------------------------------------------------------------
ALTER TABLE public.support_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_public_leads ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 6. STRICT RLS POLICIES (supabase-audit-rls)
-- -----------------------------------------------------------------------------

-- SUPPORT SCHEDULES: lectura pública de horarios no sensibles; escritura solo service_role
DROP POLICY IF EXISTS "support_schedules_read_all" ON public.support_schedules;
CREATE POLICY "support_schedules_read_all" ON public.support_schedules
  FOR SELECT TO anon, authenticated
  USING (true);

-- SUPPORT TICKETS: aislamiento estricto por tenant_id; cero acceso anon
DROP POLICY IF EXISTS "support_tickets_select_tenant" ON public.support_tickets;
CREATE POLICY "support_tickets_select_tenant" ON public.support_tickets
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "support_tickets_insert_tenant" ON public.support_tickets;
CREATE POLICY "support_tickets_insert_tenant" ON public.support_tickets
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND created_by = auth.uid()
    AND (
      project_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.projects p
        WHERE p.id = project_id
          AND p.tenant_id = public.current_tenant_id()
      )
    )
  );

DROP POLICY IF EXISTS "support_tickets_update_tenant" ON public.support_tickets;
CREATE POLICY "support_tickets_update_tenant" ON public.support_tickets
  FOR UPDATE TO authenticated
  USING (
    tenant_id = public.current_tenant_id()
    AND (
      created_by = auth.uid()
      OR public.has_role(ARRAY['admin', 'technical_manager'])
    )
  )
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND (
      created_by = auth.uid()
      OR public.has_role(ARRAY['admin', 'technical_manager'])
    )
  );

-- SUPPORT MESSAGES: aislamiento estricto por tenant_id + pertenencia del ticket; append-only
DROP POLICY IF EXISTS "support_messages_select_tenant" ON public.support_messages;
CREATE POLICY "support_messages_select_tenant" ON public.support_messages
  FOR SELECT TO authenticated
  USING (tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "support_messages_insert_tenant" ON public.support_messages;
CREATE POLICY "support_messages_insert_tenant" ON public.support_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id = public.current_tenant_id()
    AND sender_type = 'user'
    AND sender_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.support_tickets t
      WHERE t.id = ticket_id
        AND t.tenant_id = public.current_tenant_id()
    )
  );

-- SUPPORT PUBLIC LEADS:
-- RLS habilitado SIN políticas para anon ni authenticated (deny-all en PostgREST).
-- Las inserciones públicas ocurren exclusivamente vía Route Handler validado con Zod,
-- rate-limit y SUPABASE_SERVICE_ROLE_KEY en el servidor. Cero exposición de PII.

-- -----------------------------------------------------------------------------
-- 7. PRIVATE STORAGE BUCKET FOR SUPPORT EVIDENCE (support-attachments)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'support-attachments',
  'support-attachments',
  false,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "support_attachments_select_tenant" ON storage.objects;
CREATE POLICY "support_attachments_select_tenant" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'support-attachments'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS "support_attachments_insert_tenant" ON storage.objects;
CREATE POLICY "support_attachments_insert_tenant" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'support-attachments'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
  );

DROP POLICY IF EXISTS "support_attachments_delete_managers" ON storage.objects;
CREATE POLICY "support_attachments_delete_managers" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'support-attachments'
    AND (storage.foldername(name))[1] = public.current_tenant_id()::text
    AND public.has_role(ARRAY['admin', 'technical_manager'])
  );
