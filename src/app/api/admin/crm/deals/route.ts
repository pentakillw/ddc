import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordPlatformAuditLog,
  requirePlatformAdmin,
} from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

const PLAN_DEFAULT_PRICES: Record<string, { monthly: number; annual: number }> = {
  'obra-esencial': { monthly: 2900, annual: 29000 },
  'supervision-pro': { monthly: 6900, annual: 69000 },
  'laboratorio-corporativo': { monthly: 14900, annual: 149000 },
};

const STAGE_DEFAULT_PROB: Record<string, number> = {
  lead: 15,
  qualified: 30,
  demo_scheduled: 50,
  proposal_sent: 70,
  negotiation: 85,
  won: 100,
  lost: 0,
};

const createDealSchema = z.object({
  title: z.string().trim().min(2, 'Título de oportunidad requerido.').max(180),
  companyName: z.string().trim().min(2, 'Empresa requerida.').max(180),
  contactName: z.string().trim().min(2, 'Nombre de contacto requerido.').max(140),
  contactEmail: z.string().trim().email('Correo de contacto inválido.'),
  contactPhone: z.string().trim().max(40).optional().default(''),
  stage: z
    .enum(['lead', 'qualified', 'demo_scheduled', 'proposal_sent', 'negotiation', 'won', 'lost'])
    .default('lead'),
  planSlug: z
    .enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'])
    .default('obra-esencial'),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  estimatedValueMxn: z.coerce.number().min(0).optional(),
  probabilityPct: z.coerce.number().int().min(0).max(100).optional(),
  expectedCloseDate: z.string().trim().optional().nullable(),
  source: z.enum(['contacto', 'public_chat', 'outbound', 'referral', 'manual']).default('manual'),
  sourceLeadId: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(2000).optional().default(''),
});

const patchDealSchema = z.object({
  dealId: z.string().uuid(),
  action: z.enum(['update', 'win_and_create_tenant']).optional().default('update'),
  stage: z
    .enum(['lead', 'qualified', 'demo_scheduled', 'proposal_sent', 'negotiation', 'won', 'lost'])
    .optional(),
  planSlug: z
    .enum(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo'])
    .optional(),
  billingCycle: z.enum(['monthly', 'annual']).optional(),
  estimatedValueMxn: z.coerce.number().min(0).optional(),
  probabilityPct: z.coerce.number().int().min(0).max(100).optional(),
  expectedCloseDate: z.string().trim().optional().nullable(),
  lostReason: z.string().trim().max(400).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;
  const { data: deals, error } = await adminClient
    .from('crm_deals')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(300);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudo consultar el pipeline CRM.' },
      { status: 500 }
    );
  }

  const list = deals ?? [];
  const openDeals = list.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
  const wonDeals = list.filter((d) => d.stage === 'won');
  const lostDeals = list.filter((d) => d.stage === 'lost');

  const totalOpenMxn = openDeals.reduce((sum, d) => sum + Number(d.estimated_value_mxn ?? 0), 0);
  const weightedMxn = openDeals.reduce(
    (sum, d) => sum + Number(d.estimated_value_mxn ?? 0) * (Number(d.probability_pct ?? 0) / 100),
    0
  );
  const wonMxn = wonDeals.reduce((sum, d) => sum + Number(d.estimated_value_mxn ?? 0), 0);
  const closedCount = wonDeals.length + lostDeals.length;
  const winRatePct = closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;

  return NextResponse.json({
    deals: list,
    summary: {
      openCount: openDeals.length,
      wonCount: wonDeals.length,
      lostCount: lostDeals.length,
      totalOpenMxn,
      weightedMxn: Math.round(weightedMxn),
      wonMxn,
      winRatePct,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = createDealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos de oportunidad inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  // Guard against duplicate CRM deals converted from the same lead
  if (d.sourceLeadId) {
    const { data: existingDeal } = await adminClient
      .from('crm_deals')
      .select('id, title')
      .eq('source_lead_id', d.sourceLeadId)
      .maybeSingle();

    if (existingDeal) {
      return NextResponse.json(
        {
          error: `Este prospecto ya fue convertido anteriormente en la oportunidad "${existingDeal.title}".`,
        },
        { status: 409 }
      );
    }
  }
  const defaultPrice =
    PLAN_DEFAULT_PRICES[d.planSlug]?.[d.billingCycle] ?? 2900;
  const estimatedValue =
    typeof d.estimatedValueMxn === 'number' && d.estimatedValueMxn > 0
      ? d.estimatedValueMxn
      : defaultPrice;
  const probability =
    typeof d.probabilityPct === 'number'
      ? d.probabilityPct
      : (STAGE_DEFAULT_PROB[d.stage] ?? 20);

  const { data: created, error } = await adminClient
    .from('crm_deals')
    .insert({
      title: d.title,
      company_name: d.companyName,
      contact_name: d.contactName,
      contact_email: d.contactEmail,
      contact_phone: d.contactPhone || null,
      stage: d.stage,
      plan_slug: d.planSlug,
      billing_cycle: d.billingCycle,
      estimated_value_mxn: estimatedValue,
      probability_pct: probability,
      expected_close_date: d.expectedCloseDate || null,
      source: d.source,
      source_lead_id: d.sourceLeadId || null,
      owner_email: admin.email,
      notes: d.notes || null,
    })
    .select('*')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo crear la oportunidad.' },
      { status: 400 }
    );
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'crm_deal',
    targetId: String(created.id),
    action: 'crm_deal_created',
    afterData: {
      title: d.title,
      company_name: d.companyName,
      stage: d.stage,
      estimated_value_mxn: estimatedValue,
    },
  });

  return NextResponse.json({ ok: true, deal: created }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const parsed = patchDealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Datos inválidos.' },
      { status: 400 }
    );
  }

  const { admin, adminClient } = auth;
  const d = parsed.data;

  const { data: existing } = await adminClient
    .from('crm_deals')
    .select('*')
    .eq('id', d.dealId)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: 'Oportunidad no encontrada.' }, { status: 404 });
  }

  if (d.action === 'win_and_create_tenant') {
    let tenantId = (existing.tenant_id as string | null) ?? null;

    if (!tenantId) {
      const { data: org, error: orgErr } = await adminClient
        .from('organizations')
        .insert({
          name: String(existing.company_name),
          status: 'active',
        })
        .select('id')
        .single();

      if (orgErr || !org) {
        return NextResponse.json(
          { error: orgErr?.message || 'No se pudo crear la organización cliente.' },
          { status: 400 }
        );
      }

      tenantId = String(org.id);

      // Default owner role
      const { data: ownerRole } = await adminClient
        .from('roles')
        .insert({
          tenant_id: tenantId,
          slug: 'propietario',
          name: 'Propietario / Administrador',
          description: 'Rol propietario del tenant.',
          is_system: true,
          is_owner: true,
        })
        .select('id')
        .single();

      if (ownerRole?.id) {
        const { data: allPerms } = await adminClient.from('permissions').select('id');
        if (allPerms && allPerms.length > 0) {
          await adminClient.from('role_permissions').insert(
            allPerms.map((p) => ({
              role_id: ownerRole.id,
              permission_id: p.id,
              tenant_id: tenantId,
            }))
          );
        }
      }

      // Create initial active subscription for the won plan
      const { data: planRow } = await adminClient
        .from('plans')
        .select('id')
        .eq('slug', String(existing.plan_slug))
        .maybeSingle();

      if (planRow?.id) {
        const days = existing.billing_cycle === 'annual' ? 365 : 30;
        await adminClient.from('subscriptions').insert({
          tenant_id: tenantId,
          plan_id: planRow.id,
          status: 'active',
          billing_cycle: String(existing.billing_cycle || 'monthly'),
          provider: 'manual',
          current_period_start: new Date().toISOString(),
          current_period_end: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
          notes: `Convertido desde CRM Deal: ${existing.title}`,
        });
      }

      // Initialize CSM onboarding record
      await adminClient.from('csm_accounts').upsert(
        {
          tenant_id: tenantId,
          csm_owner_email: admin.email,
          lifecycle_stage: 'onboarding',
          last_contact_at: new Date().toISOString(),
          success_notes: `Cuenta creada desde oportunidad ganada: ${existing.title}`,
          updated_by_email: admin.email,
        },
        { onConflict: 'tenant_id' }
      );
    }

    await adminClient
      .from('crm_deals')
      .update({
        stage: 'won',
        probability_pct: 100,
        tenant_id: tenantId,
        won_at: new Date().toISOString(),
      })
      .eq('id', d.dealId);

    await recordPlatformAuditLog({
      actorUserId: admin.userId,
      actorEmail: admin.email,
      targetType: 'crm_deal',
      targetId: d.dealId,
      action: 'crm_deal_won_converted_to_tenant',
      afterData: { tenant_id: tenantId, company_name: existing.company_name },
    });

    return NextResponse.json({ ok: true, tenantId });
  }

  const updates: Record<string, unknown> = {};
  if (d.stage) {
    updates.stage = d.stage;
    if (d.probabilityPct === undefined) {
      updates.probability_pct = STAGE_DEFAULT_PROB[d.stage] ?? existing.probability_pct;
    }
    if (d.stage === 'won') updates.won_at = new Date().toISOString();
    if (d.stage === 'lost') updates.lost_at = new Date().toISOString();
  }
  if (d.planSlug) updates.plan_slug = d.planSlug;
  if (d.billingCycle) updates.billing_cycle = d.billingCycle;
  if (typeof d.estimatedValueMxn === 'number') updates.estimated_value_mxn = d.estimatedValueMxn;
  if (typeof d.probabilityPct === 'number') updates.probability_pct = d.probabilityPct;
  if (d.expectedCloseDate !== undefined) updates.expected_close_date = d.expectedCloseDate || null;
  if (d.lostReason !== undefined) updates.lost_reason = d.lostReason || null;
  if (d.notes !== undefined) updates.notes = d.notes || null;

  const { error } = await adminClient.from('crm_deals').update(updates).eq('id', d.dealId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'crm_deal',
    targetId: d.dealId,
    action: d.stage ? `crm_deal_stage_${d.stage}` : 'crm_deal_updated',
    reason: d.lostReason || null,
    beforeData: { stage: existing.stage },
    afterData: updates,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { searchParams } = new URL(request.url);
  const dealId = searchParams.get('id');
  if (!dealId) {
    return NextResponse.json({ error: 'Falta id de oportunidad.' }, { status: 400 });
  }

  const { admin, adminClient } = auth;
  const { error } = await adminClient.from('crm_deals').delete().eq('id', dealId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await recordPlatformAuditLog({
    actorUserId: admin.userId,
    actorEmail: admin.email,
    targetType: 'crm_deal',
    targetId: dealId,
    action: 'crm_deal_deleted',
  });

  return NextResponse.json({ ok: true });
}
