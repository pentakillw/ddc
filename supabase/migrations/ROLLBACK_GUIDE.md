# DDC Database Migrations & Rollback Guide

## Migration Order
1. `202612250001_ddc_core_schema.sql`: Core multi-tenant tables (`organizations`, `profiles`, `projects`, `project_fronts`, `samples`, `concrete_specimens`, `soil_tests`, `non_conformities`, `certificates`, `audit_logs`), CHECK constraints, unique constraints, and indexes.
2. `202612250002_ddc_rls_and_immutability.sql`: Security helper functions, `ENABLE ROW LEVEL SECURITY` on all 10 tables, strict tenant + RBAC policies, post-certification immutability triggers, and public read-only verification RPC (`verify_certificate_by_token`).
3. `202612250003_ddc_support_system.sql`: Controlled support system tables (`support_schedules`, `support_tickets`, `support_messages`, `support_public_leads`), strict tenant RLS policies (with deny-all client RLS on `support_public_leads`), and private Storage bucket `support-attachments` with tenant-folder RLS.
4. `202612250004_ddc_saas_commercial_rbac_admin.sql`: Legal consent tracking (`user_consents`), dynamic multi-tenant RBAC (`permissions`, `roles`, `role_permissions`, `tenant_members` with last-owner protection triggers and `has_permission`), commercial catalog and billing (`plans`, `subscriptions`), contact leads (`contact_requests`), organization status/suspension columns, and isolated platform administration (`platform_admins`, `platform_audit_logs`).
5. `202612250005_ddc_platform_admin_full.sql` & `202612250006_ddc_crm_csm_fiscal.sql`: Platform admin operational modules, CRM/CSM, legal docs, and fiscal configuration.
6. `202612260007_ddc_parametric_standards_engine.sql`: Lightweight metadata `standards_catalog`, tenant-scoped `project_standards`, immutable `rules_snapshot`/`computed_values`/`preliminary_verdict`/`requires_human_review` columns on `concrete_specimens`, `soil_tests`, `samples`, `certificates`, unified `material_tests` view (`security_invoker = true`), and strict tenant RLS + RBAC policies (`projects:manage`, `tests:create`, `tests:approve`, `certificates:issue`).
7. `202612260008_ddc_maps_gps_evidence.sql`: Geolocation & geofencing columns (`lat`, `lng`, `accuracy_m`, `location_source`, `geofence_radius_m`, `zone_reference`) on `projects`, `project_fronts`, `samples`, `concrete_specimens`, `soil_tests`; `evidence_attachments` table with strict tenant RLS, RBAC permissions (`inspections:create`, `tests:create`, `rnc:create`), post-certification immutability trigger, and private Storage bucket `ddc-evidence` with tenant-folder RLS.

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
-- Rollback 0008 (Maps Geolocation, Geofencing & Evidence Attachments)
DROP POLICY IF EXISTS "ddc_evidence_storage_insert_tenant" ON storage.objects;
DROP POLICY IF EXISTS "ddc_evidence_storage_select_tenant" ON storage.objects;
DROP TRIGGER IF EXISTS trg_evidence_immutable ON public.evidence_attachments;
DROP FUNCTION IF EXISTS public.prevent_certified_evidence_mutation();
DROP TABLE IF EXISTS public.evidence_attachments CASCADE;
DROP FUNCTION IF EXISTS public.has_tenant_permission(TEXT, TEXT);
ALTER TABLE public.soil_tests
  DROP COLUMN IF EXISTS geofence_radius_m,
  DROP COLUMN IF EXISTS location_source,
  DROP COLUMN IF EXISTS accuracy_m,
  DROP COLUMN IF EXISTS lng,
  DROP COLUMN IF EXISTS lat;
ALTER TABLE public.concrete_specimens
  DROP COLUMN IF EXISTS geofence_radius_m,
  DROP COLUMN IF EXISTS location_source,
  DROP COLUMN IF EXISTS accuracy_m,
  DROP COLUMN IF EXISTS lng,
  DROP COLUMN IF EXISTS lat;
ALTER TABLE public.samples
  DROP COLUMN IF EXISTS geofence_radius_m,
  DROP COLUMN IF EXISTS location_source,
  DROP COLUMN IF EXISTS accuracy_m,
  DROP COLUMN IF EXISTS lng,
  DROP COLUMN IF EXISTS lat;
ALTER TABLE public.project_fronts
  DROP COLUMN IF EXISTS zone_reference,
  DROP COLUMN IF EXISTS geofence_radius_m,
  DROP COLUMN IF EXISTS location_source,
  DROP COLUMN IF EXISTS accuracy_m,
  DROP COLUMN IF EXISTS lng,
  DROP COLUMN IF EXISTS lat;
ALTER TABLE public.projects
  DROP COLUMN IF EXISTS zone_reference,
  DROP COLUMN IF EXISTS geofence_radius_m,
  DROP COLUMN IF EXISTS location_source,
  DROP COLUMN IF EXISTS accuracy_m,
  DROP COLUMN IF EXISTS lng,
  DROP COLUMN IF EXISTS lat;

-- Rollback 0007 (Parametric Standards Engine & Immutable Snapshots)
DROP VIEW IF EXISTS public.material_tests;
DROP TABLE IF EXISTS public.project_standards CASCADE;
DROP TABLE IF EXISTS public.standards_catalog CASCADE;
ALTER TABLE public.certificates
  DROP COLUMN IF EXISTS criteria_source,
  DROP COLUMN IF EXISTS computed_values,
  DROP COLUMN IF EXISTS rules_snapshot;
ALTER TABLE public.samples
  DROP COLUMN IF EXISTS requires_human_review,
  DROP COLUMN IF EXISTS preliminary_verdict,
  DROP COLUMN IF EXISTS computed_values,
  DROP COLUMN IF EXISTS rules_snapshot,
  DROP COLUMN IF EXISTS unit_system,
  DROP COLUMN IF EXISTS edition_year,
  DROP COLUMN IF EXISTS standard_code;
ALTER TABLE public.soil_tests
  DROP COLUMN IF EXISTS requires_human_review,
  DROP COLUMN IF EXISTS preliminary_verdict,
  DROP COLUMN IF EXISTS computed_values,
  DROP COLUMN IF EXISTS rules_snapshot,
  DROP COLUMN IF EXISTS unit_system,
  DROP COLUMN IF EXISTS edition_year,
  DROP COLUMN IF EXISTS standard_code;
ALTER TABLE public.concrete_specimens
  DROP COLUMN IF EXISTS requires_human_review,
  DROP COLUMN IF EXISTS preliminary_verdict,
  DROP COLUMN IF EXISTS computed_values,
  DROP COLUMN IF EXISTS rules_snapshot,
  DROP COLUMN IF EXISTS unit_system,
  DROP COLUMN IF EXISTS edition_year,
  DROP COLUMN IF EXISTS standard_code;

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
