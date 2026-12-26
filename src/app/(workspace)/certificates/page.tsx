import React from 'react';
import { CertificatesClient } from '@/components/certificates/certificates-client';
import { getCertificates, getSamples } from '@/lib/data/queries';

export const dynamic = 'force-dynamic';

export default async function CertificatesPage() {
  const [certificates, samples] = await Promise.all([
    getCertificates(),
    getSamples(),
  ]);

  return (
    <CertificatesClient
      initialCertificates={certificates}
      samples={samples}
    />
  );
}
