import React from 'react';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import { getDashboardData, getWorkspaceContext } from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const [dashboard, ctx] = await Promise.all([
    getDashboardData(),
    getWorkspaceContext(),
  ]);

  return (
    <DashboardView
      metrics={dashboard.metrics}
      recentSamples={dashboard.recentSamples}
      openRncs={dashboard.openRncs}
      upcomingSpecimens={dashboard.upcomingSpecimens}
      fronts={ctx.fronts}
    />
  );
}
