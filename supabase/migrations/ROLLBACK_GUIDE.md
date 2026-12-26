# DDC Database Migrations & Rollback Guide

## Migration Order
1. `202612250001_ddc_core_schema.sql`: Core multi-tenant tables (`organizations`, `profiles`, `projects`, `project_fronts`, `samples`, `concrete_specimens`, `soil_tests`, `non_conformities`, `certificates`, `audit_logs`), CHECK constraints, unique constraints, and indexes.
2. `202612250002_ddc_rls_and_immutability.sql`: Security helper functions, `ENABLE ROW LEVEL SECURITY` on all 10 tables, strict tenant + RBAC policies, post-certification immutability triggers, and public read-only verification RPC (`verify_certificate_by_token`).
3. `202612250003_ddc_support_system.sql`: Controlled support system tables (`support_schedules`, `support_tickets`, `support_messages`, `support_public_leads`), strict tenant RLS policies (with deny-all client RLS on `support_public_leads`), and private Storage bucket `support-attachments` with tenant-folder RLS.
4. `202612250004_ddc_saas_commercial_rbac_admin.sql`: Legal consent tracking (`user_consents`), dynamic multi-tenant RBAC (`permissions`, `roles`, `role_permissions`, `tenant_members` with last-owner protection triggers and `has_permission`), commercial catalog and billing (`plans`, `subscriptions`), contact leads (`contact_requests`), organization status/suspension columns, and isolated platform administration (`platform_admins`, `platform_audit_logs`).

## Applying Migrations
- With Supabase CLI: `supabase db push`
- Or via Supabase Dashboard SQL Editor: execute `0001`, `0002`, `0003`, and `0004` in order.

## Pre- and Post-Migration Validation
```sql
-- Verify RLS is enabled on all 10 tables in public schema
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Verify policies exist per table
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, cmd;
```

## Rollback Procedure (Development / Emergency Only)
> **Warning**: Never run destructive rollbacks in production without taking a point-in-time backup (`pg_dump` / Supabase PITR).

```sql
-- Rollback 0004 (Commercial, RBAC, Legal Consents, Platform Admin)
DROP FUNCTION IF EXISTS public.has_permission(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.is_platform_admin();
DROP TABLE IF EXISTS public.platform_audit_logs CASCADE;
DROP TABLE IF EXISTS public.contact_requests CASCADE;
DROP TABLE IF EXISTS public.subscriptions CASCADE;
DROP TABLE IF EXISTS public.plans CASCADE;
DROP TABLE IF EXISTS public.tenant_members CASCADE;
DROP TABLE IF EXISTS public.role_permissions CASCADE;
DROP TABLE IF EXISTS public.roles CASCADE;
DROP TABLE IF EXISTS public.permissions CASCADE;
DROP TABLE IF EXISTS public.user_consents CASCADE;
DROP TABLE IF EXISTS public.platform_admins CASCADE;
ALTER TABLE public.organizations
  DROP COLUMN IF EXISTS suspension_reason,
  DROP COLUMN IF EXISTS suspended_at,
  DROP COLUMN IF EXISTS status;

-- Rollback 0003 (Support tables & storage policies)
DROP POLICY IF EXISTS "support_attachments_delete_managers" ON storage.objects;
DROP POLICY IF EXISTS "support_attachments_insert_tenant" ON storage.objects;
DROP POLICY IF EXISTS "support_attachments_select_tenant" ON storage.objects;
DROP TABLE IF EXISTS public.support_messages CASCADE;
DROP TABLE IF EXISTS public.support_tickets CASCADE;
DROP TABLE IF EXISTS public.support_public_leads CASCADE;
DROP TABLE IF EXISTS public.support_schedules CASCADE;

-- Rollback 0002 (RPC, triggers, policies)
DROP FUNCTION IF EXISTS public.verify_certificate_by_token(TEXT);
DROP TRIGGER IF EXISTS trg_audit_logs_append_only ON public.audit_logs;
DROP TRIGGER IF EXISTS trg_certificates_immutable ON public.certificates;
DROP TRIGGER IF EXISTS trg_soil_immutable_when_certified ON public.soil_tests;
DROP TRIGGER IF EXISTS trg_concrete_immutable_when_certified ON public.concrete_specimens;
DROP TRIGGER IF EXISTS trg_samples_immutable_when_certified ON public.samples;

-- Rollback 0001 (Tables in reverse FK order)
DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.certificates CASCADE;
DROP TABLE IF EXISTS public.non_conformities CASCADE;
DROP TABLE IF EXISTS public.soil_tests CASCADE;
DROP TABLE IF EXISTS public.concrete_specimens CASCADE;
DROP TABLE IF EXISTS public.samples CASCADE;
DROP TABLE IF EXISTS public.project_fronts CASCADE;
DROP TABLE IF EXISTS public.projects CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP TABLE IF EXISTS public.organizations CASCADE;
```
