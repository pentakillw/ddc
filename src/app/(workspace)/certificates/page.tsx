import React from 'react';
import { CertificatesClient } from '@/components/certificates/certificates-client';
import { getCertificates, getSamples, getWorkspaceContext } from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function CertificatesPage() {
  const [certificates, samples, ctx] = await Promise.all([
    getCertificates(),
    getSamples(),
    getWorkspaceContext(),
  ]);

  return (
    <CertificatesClient
      initialCertificates={certificates}
      samples={samples}
      canIssueQrCertificates={ctx.subscription?.canIssueQrCertificates ?? false}
      trialDaysRemaining={ctx.subscription?.daysRemaining ?? 0}
      isTrial={ctx.subscription?.isTrial ?? true}
    />
  );
}
