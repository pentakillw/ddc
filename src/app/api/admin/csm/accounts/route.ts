import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const upsertCsmSchema = z.object({
  tenantId: z.string().uuid(),
  csmOwnerEmail: z.string().trim().max(160).optional().default(''),
  lifecycleStage: z
    .enum(['onboarding', 'adoption', 'mature', 'at_risk', 'expansion', 'churned'])
    .default('onboarding'),
  npsScore: z.coerce.number().int().min(0).max(10).nullable().optional(),
  manualHealthOverride: z.coerce.number().int().min(0).max(100).nullable().optional(),
  kickoffCompleted: z.boolean().default(false),
  trainingCompleted: z.boolean().default(false),
  nextQbrAt: z.string().trim().optional().nullable(),
  successNotes: z.string().trim().max(2000).optional().default(''),
  riskReason: z.string().trim().max(500).optional().default(''),
  // Optional SAT CFDI 4.0 fiscal metadata for future Stripe + PAC timbrado
  fiscalRfc: z.string().trim().max(20).optional(),
  fiscalRazonSocial: z.string().trim().max(200).optional(),
  fiscalRegimen: z.string().trim().max(100).optional(),
  fiscalCp: z.string().trim().max(10).optional(),
  fiscalUsoCfdi: z.string().trim().max(10).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [
    { data: orgs, error: orgsErr },
    { data: csmRows },
    { data: projects },
    { data: profiles },
    { data: samples },
    { data: certs },
    { data: tickets },
    { data: subs },
    { data: plans },
  ] = await Promise.all([
    adminClient
      .from('organizations')
      .select(
        'id, name, status, is_founder, fiscal_rfc, fiscal_razon_social, fiscal_regimen, fiscal_cp, fiscal_uso_cfdi, created_at'
      )
      .order('created_at', { ascending: false }),
    adminClient.from('csm_accounts').select('*'),
    adminClient.from('projects').select('id, tenant_id'),
    adminClient.from('profiles').select('id, tenant_id'),
    adminClient.from('samples').select('id, tenant_id'),
    adminClient.from('certificates').select('id, tenant_id'),
    adminClient
      .from('support_tickets')
      .select('id, tenant_id, status')
      .in('status', ['open', 'waiting_support']),
    adminClient
      .from('subscriptions')
      .select('tenant_id, plan_id, status, current_period_end, billing_cycle'),
    adminClient.from('plans').select('id, name, slug'),
  ]);

  if (orgsErr) {
    return NextResponse.json(
      { error: orgsErr.message || 'No se pudieron consultar cuentas CSM.' },
      { status: 500 }
    );
  }

  const countBy = (rows: Array<{ tenant_id?: unknown }> | null) => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) {
      const tid = String(r.tenant_id ?? '');
      if (tid) m.set(tid, (m.get(tid) ?? 0) + 1);
    }
    return m;
  };

  const projMap = countBy(projects);
  const usrMap = countBy(profiles);
  const smpMap = countBy(samples);
  const crtMap = countBy(certs);
  const tktMap = countBy(tickets);

  const planById = new Map<string, string>();
  for (const p of plans ?? []) planById.set(String(p.id), String(p.name));

  const subByTenant = new Map<
    string,
    { status: string; planName: string; periodEnd: string | null; cycle: string }
  >();
  for (const s of subs ?? []) {
    subByTenant.set(String(s.tenant_id), {
      status: String(s.status),
      planName: planById.get(String(s.plan_id)) ?? 'Plan',
      periodEnd: (s.current_period_end as string | null) ?? null,
      cycle: String(s.billing_cycle ?? 'monthly'),
    });
  }

  const csmByTenant = new Map<string, Record<string, unknown>>();
  for (const c of csmRows ?? []) {
    csmByTenant.set(String(c.tenant_id), c as Record<string, unknown>);
  }

  const accounts = (orgs ?? []).map((o) => {
    const tid = String(o.id);
    const csm = csmByTenant.get(tid);
    const sub = subByTenant.get(tid);
    const projectsCount = projMap.get(tid) ?? 0;
    const usersCount = usrMap.get(tid) ?? 0;
    const samplesCount = smpMap.get(tid) ?? 0;
    const certsCount = crtMap.get(tid) ?? 0;
    const openTicketsCount = tktMap.get(tid) ?? 0;
    const isFounder = Boolean(o.is_founder);
    const kickoffCompleted = Boolean(csm?.kickoff_completed);
    const trainingCompleted = Boolean(csm?.training_completed);

    // 6-step Onboarding Checklist (4 auto-detected from real usage + 2 CSM milestones)
    const onboardingSteps = {
      accountReady: true,
      hasProject: projectsCount > 0,
      hasTeam: usersCount >= 2,
      hasSample: samplesCount > 0,
      hasCertificate: certsCount > 0,
      kickoffDone: kickoffCompleted,
    };
    const completedSteps = Object.values(onboardingSteps).filter(Boolean).length;
    const onboardingPct = Math.round((completedSteps / 6) * 100);

    // Dynamic Health Score (0-100) based on real adoption, billing & support friction
    let autoHealth = 20;
    if (o.status === 'suspended') {
      autoHealth = 10;
    } else {
      if (isFounder || sub?.status === 'active') autoHealth += 25;
      else if (sub?.status === 'trialing') autoHealth += 15;
      else if (sub?.status === 'past_due') autoHealth -= 10;

      if (projectsCount > 0) autoHealth += 15;
      if (usersCount >= 2) autoHealth += 10;
      if (samplesCount > 0) autoHealth += 15;
      if (certsCount > 0) autoHealth += 15;
      if (kickoffCompleted) autoHealth += 5;
      if (trainingCompleted) autoHealth += 5;
      if (openTicketsCount >= 3) autoHealth -= 15;
      else if (openTicketsCount >= 1) autoHealth -= 5;
    }
    autoHealth = Math.max(0, Math.min(100, autoHealth));

    const manualOverride =
      typeof csm?.manual_health_override === 'number'
        ? csm.manual_health_override
        : null;
    const healthScore = manualOverride ?? autoHealth;
    const healthBand: 'healthy' | 'at_risk' | 'critical' =
      healthScore >= 70 ? 'healthy' : healthScore >= 40 ? 'at_risk' : 'critical';

    return {
      tenant_id: tid,
      tenant_name: String(o.name),
      tenant_status: String(o.status ?? 'active'),
      is_founder: isFounder,
      plan_name: isFounder ? 'Miembro Fundador' : sub?.planName ?? 'Sin plan',
      subscription_status: isFounder ? 'founder' : sub?.status ?? 'none',
      current_period_end: sub?.periodEnd ?? null,
      projects_count: projectsCount,
      users_count: usersCount,
      samples_count: samplesCount,
      certs_count: certsCount,
      open_tickets_count: openTicketsCount,
      onboarding_steps: onboardingSteps,
      onboarding_pct: onboardingPct,
      auto_health_score: autoHealth,
      manual_health_override: manualOverride,
      health_score: healthScore,
      health_band: healthBand,
      csm_owner_email: (csm?.csm_owner_email as string | null) ?? null,
      lifecycle_stage:
        (csm?.lifecycle_stage as
          | 'onboarding'
          | 'adoption'
          | 'mature'
          | 'at_risk'
          | 'expansion'
          | 'churned') ?? (onboardingPct >= 80 ? 'adoption' : 'onboarding'),
      nps_score: typeof csm?.nps_score === 'number' ? csm.nps_score : null,
      kickoff_completed: kickoffCompleted,
      training_completed: trainingCompleted,
      last_contact_at: (csm?.last_contact_at as string | null) ?? null,
      next_qbr_at: (csm?.next_qbr_at as string | null) ?? null,
      success_notes: (csm?.success_notes as string | null) ?? null,
      risk_reason: (csm?.risk_reason as string | null) ?? null,
      fiscal_rfc: (o.fiscal_rfc as string | null) ?? null,
      fiscal_razon_social: (o.fiscal_razon_social as string | null) ?? null,
      fiscal_regimen: (o.fiscal_regimen as string | null) ?? null,
      fiscal_cp: (o.fiscal_cp as string | null) ?? null,
      fiscal_uso_cfdi: (o.fiscal_uso_cfdi as string | null) ?? 'G03',
    };
  });

  return NextResponse.json({ accounts });
}

export async function PUT(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = upsertCsmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de cuenta CSM inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  // Preserve existing csm_owner_email & manual_health_override when omitted from payload
  const { data: existingCsm } = await adminClient
    .from('csm_accounts')
    .select('csm_owner_email, manual_health_override')
    .eq('tenant_id', d.tenantId)
    .maybeSingle();

  const { error: csmErr } = await adminClient.from('csm_accounts').upsert(
    {
      tenant_id: d.tenantId,
      csm_owner_email:
        d.csmOwnerEmail !== undefined
          ? d.csmOwnerEmail || admin.email
          : (existingCsm?.csm_owner_email ?? admin.email),
      lifecycle_stage: d.lifecycleStage,
      nps_score: d.npsScore ?? null,
      manual_health_override:
        d.manualHealthOverride !== undefined
          ? d.manualHealthOverride
          : (existingCsm?.manual_health_override ?? null),
      kickoff_completed: d.kickoffCompleted,
      training_completed: d.trainingCompleted,
      next_qbr_at: d.nextQbrAt || null,
      success_notes: d.successNotes || null,
      risk_reason: d.riskReason || null,
      updated_by_email: admin.email,
    },
    { onConflict: 'tenant_id' }
  );

  if (csmErr) {
    return NextResponse.json(
      { error: csmErr.message || 'No se pudo guardar el perfil CSM.' },
      { status: 400 }
    );
  }

  // Update optional SAT CFDI 4.0 fiscal fields on organizations
  if (
    d.fiscalRfc !== undefined ||
    d.fiscalRazonSocial !== undefined ||
    d.fiscalRegimen !== undefined ||
    d.fiscalCp !== undefined ||
    d.fiscalUsoCfdi !== undefined
  ) {
    const { error: fiscalErr } = await adminClient
      .from('organizations')
      .update({
        fiscal_rfc: d.fiscalRfc?.toUpperCase() || null,
        fiscal_razon_social: d.fiscalRazonSocial || null,
        fiscal_regimen: d.fiscalRegimen || null,
        fiscal_cp: d.fiscalCp || null,
        fiscal_uso_cfdi: d.fiscalUsoCfdi || 'G03',
      })
      .eq('id', d.tenantId);

    if (fiscalErr) {
      return NextResponse.json(
        { error: fiscalErr.message || 'No se pudieron guardar los datos fiscales CFDI 4.0.' },
        { status: 400 }
      );
    }
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'csm_account',
    targetId: d.tenantId,
    action: 'csm_account_updated',
    reason: d.lifecycleStage,
    afterData: {
      lifecycle_stage: d.lifecycleStage,
      nps_score: d.npsScore,
      kickoff_completed: d.kickoffCompleted,
      training_completed: d.trainingCompleted,
      fiscal_rfc: d.fiscalRfc || null,
    },
  });

  return NextResponse.json({ ok: true });
}
