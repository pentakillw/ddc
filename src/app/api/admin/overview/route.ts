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
  ]);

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
    },
  });
}
