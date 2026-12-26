import React from 'react';
import { RncClient } from '@/components/rnc/rnc-client';
import {
  getNonConformities,
  getSamples,
  getWorkspaceContext,
} from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function RncPage({
  searchParams,
}: {
  searchParams: Promise<{ selected?: string }>;
}) {
  const [params, rncs, samples, ctx] = await Promise.all([
    searchParams,
    getNonConformities(),
    getSamples(),
    getWorkspaceContext(),
  ]);

  return (
    <RncClient
      initialRncs={rncs}
      projects={ctx.projects}
      samples={samples}
      initialSelectedId={params.selected}
    />
  );
}
