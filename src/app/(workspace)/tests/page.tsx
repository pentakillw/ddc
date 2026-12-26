import React from 'react';
import { TestsClient } from '@/components/tests/tests-client';
import {
  getConcreteSpecimens,
  getSamples,
  getSoilTests,
} from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function TestsPage() {
  const [concrete, soil, samples] = await Promise.all([
    getConcreteSpecimens(),
    getSoilTests(),
    getSamples(),
  ]);

  return (
    <TestsClient
      initialConcrete={concrete}
      initialSoil={soil}
      samples={samples}
    />
  );
}
