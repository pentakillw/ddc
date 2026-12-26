import React from 'react';
import { InspectionsClient } from '@/components/inspections/inspections-client';
import { getSamples, getWorkspaceContext } from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function InspectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; selected?: string; front?: string }>;
}) {
  const [params, samples, ctx] = await Promise.all([
    searchParams,
    getSamples(),
    getWorkspaceContext(),
  ]);

  return (
    <InspectionsClient
      initialSamples={samples}
      projects={ctx.projects}
      fronts={ctx.fronts}
      initialOpenCreate={params.new === '1'}
      initialSelectedId={params.selected}
      initialFrontId={params.front}
    />
  );
}
