import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [
    { count: tenantsCount },
    { count: suspendedTenantsCount },
    { count: projectsCount },
    { count: usersCount },
    { count: activeSubsCount },
    { count: certsCount },
    { count: openTicketsCount },
    { count: errorTicketsCount },
    { count: contactLeadsCount },
    { count: publicLeadsCount },
    { count: auditLogsCount },
    { count: founderOrgsCount },
    { count: founderUsersCount },
    { count: activeCouponsCount },
    { count: pendingRefundsCount },
    { count: activeBannersCount },
    { count: emailsSentCount },
    { data: paidInvoices },
    { count: pendingInvoicesCount },
    { data: openDeals },
    { count: pendingTasksCount },
  ] = await Promise.all([
    adminClient.from('organizations').select('id', { count: 'exact', head: true }),
    adminClient
      .from('organizations')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'suspended'),
    adminClient.from('projects').select('id', { count: 'exact', head: true }),
    adminClient.from('profiles').select('id', { count: 'exact', head: true }),
    adminClient
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .in('status', ['active', 'trialing']),
    adminClient.from('certificates').select('id', { count: 'exact', head: true }),
    adminClient
      .from('support_tickets')
      .select('id', { count: 'exact', head: true })
      .in('status', ['open', 'waiting_support']),
    adminClient
      .from('support_tickets')
      .select('id', { count: 'exact', head: true })
      .not('error_summary', 'is', null),
    adminClient.from('contact_requests').select('id', { count: 'exact', head: true }),
    adminClient.from('support_public_leads').select('id', { count: 'exact', head: true }),
    adminClient.from('platform_audit_logs').select('id', { count: 'exact', head: true }),
    adminClient
      .from('organizations')
      .select('id', { count: 'exact', head: true })
      .eq('is_founder', true),
    adminClient
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_founder', true),
    adminClient
      .from('coupons')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    adminClient
      .from('refunds')
      .select('id', { count: 'exact', head: true })
      .in('status', ['pending', 'approved']),
    adminClient
      .from('site_banners')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    adminClient.from('email_logs').select('id', { count: 'exact', head: true }),
    adminClient.from('billing_invoices').select('total_mxn').eq('status', 'paid'),
    adminClient
      .from('billing_invoices')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    adminClient
      .from('crm_deals')
      .select('estimated_value_mxn, probability_pct')
      .not('stage', 'in', '(won,lost)'),
    adminClient
      .from('crm_activities')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
  ]);

  const paidRevenueMxn = (paidInvoices ?? []).reduce(
    (acc, row) => acc + Number(row.total_mxn ?? 0),
    0
  );
  const openDealsCount = (openDeals ?? []).length;
  const pipelineWeightedMxn = Math.round(
    (openDeals ?? []).reduce(
      (acc, d) =>
        acc + Number(d.estimated_value_mxn ?? 0) * (Number(d.probability_pct ?? 0) / 100),
      0
    )
  );

  return NextResponse.json({
    metrics: {
      tenantsCount: tenantsCount ?? 0,
      suspendedTenantsCount: suspendedTenantsCount ?? 0,
      projectsCount: projectsCount ?? 0,
      usersCount: usersCount ?? 0,
      activeSubsCount: activeSubsCount ?? 0,
      certsCount: certsCount ?? 0,
      openTicketsCount: openTicketsCount ?? 0,
      errorTicketsCount: errorTicketsCount ?? 0,
      leadsCount: (contactLeadsCount ?? 0) + (publicLeadsCount ?? 0),
      auditLogsCount: auditLogsCount ?? 0,
      foundersCount: (founderOrgsCount ?? 0) + (founderUsersCount ?? 0),
      founderOrgsCount: founderOrgsCount ?? 0,
      founderUsersCount: founderUsersCount ?? 0,
      activeCouponsCount: activeCouponsCount ?? 0,
      pendingRefundsCount: pendingRefundsCount ?? 0,
      activeBannersCount: activeBannersCount ?? 0,
      emailsSentCount: emailsSentCount ?? 0,
      paidRevenueMxn,
      pendingInvoicesCount: pendingInvoicesCount ?? 0,
      openDealsCount,
      pipelineWeightedMxn,
      pendingTasksCount: pendingTasksCount ?? 0,
    },
  });
}
