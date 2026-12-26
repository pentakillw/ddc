import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requirePlatformAdmin();
  if ('error' in auth) return auth.error;

  const { adminClient } = auth;

  const [{ data: logs, error }, { data: errorTickets }] = await Promise.all([
    adminClient
      .from('platform_audit_logs')
      .select('id, actor_email, target_type, target_id, action, reason, after_data, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    adminClient
      .from('support_tickets')
      .select('id, tenant_id, route_path, subject, error_summary, status, created_at')
      .not('error_summary', 'is', null)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  if (error) {
    return NextResponse.json(
      { error: error.message || 'No se pudo consultar la bitácora global.' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    logs: logs ?? [],
    reportedErrors: errorTickets ?? [],
  });
}
