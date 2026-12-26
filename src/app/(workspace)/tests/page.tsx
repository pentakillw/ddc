import React from 'react';
import { TestsClient } from '@/components/tests/tests-client';
import {
  getConcreteSpecimens,
  getProjectStandards,
  getSamples,
  getSoilTests,
  getWorkspaceContext,
} from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function TestsPage() {
  const [concrete, soil, samples, ctx, projectStandards] = await Promise.all([
    getConcreteSpecimens(),
    getSoilTests(),
    getSamples(),
    getWorkspaceContext(),
    getProjectStandards(),
  ]);

  return (
    <TestsClient
      initialConcrete={concrete}
      initialSoil={soil}
      samples={samples}
      projects={ctx.projects}
      fronts={ctx.fronts}
      projectStandards={projectStandards}
    />
  );
}
