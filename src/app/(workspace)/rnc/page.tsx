import React from 'react';
import { RncClient } from '@/components/rnc/rnc-client';
import {
  getNonConformities,
  getSamples,
  getWorkspaceContext,
} from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function RncPage() {
  const [rncs, samples, ctx] = await Promise.all([
    getNonConformities(),
    getSamples(),
    getWorkspaceContext(),
  ]);

  return (
    <RncClient
      initialRncs={rncs}
      projects={ctx.projects}
      samples={samples}
    />
  );
}
