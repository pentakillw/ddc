import type { Metadata } from 'next';
import { ShieldCheck } from 'lucide-react';
import { RegisterForm } from '@/components/auth/register-form';
import { DdcLogo } from '@/components/ui/ddc-logo';
import { getLegalDocumentServer } from '@/lib/legal-server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Crear Cuenta | DDC — Delegación de la Construcción',
  description:
    'Registra tu organización en DDC con consentimiento legal versionado y confirmación de correo electrónico.',
};

const VALID_PLANS = new Set(['obra-esencial', 'supervision-pro', 'laboratorio-corporativo']);

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; cycle?: string }>;
}) {
  const [params, termsDoc, privacyDoc] = await Promise.all([
    searchParams,
    getLegalDocumentServer('terms'),
    getLegalDocumentServer('privacy'),
  ]);

  const initialPlanSlug =
    params.plan && VALID_PLANS.has(params.plan)
      ? (params.plan as 'obra-esencial' | 'supervision-pro' | 'laboratorio-corporativo')
      : undefined;
  const initialBillingCycle =
    params.cycle === 'annual' || params.cycle === 'monthly' ? params.cycle : undefined;

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-[#0f1115] px-4 py-14 sm:px-6">
      <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#141720] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-amber-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>7 Días de Prueba Gratuita · Sin Tarjeta</span>
            </div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Crea tu cuenta en DDC
            </h1>
            <p className="text-sm text-zinc-400">
              Prueba el sistema gratis durante 7 días (inspecciones, ensayos y RNC). Al entrar
              podrás elegir tu plan para habilitar Certificados oficiales SHA-256 con QR.
            </p>
          </div>
          <DdcLogo variant="emblem" size="lg" priority className="self-start sm:self-center" />
        </div>

        <RegisterForm
          initialPlanSlug={initialPlanSlug}
          initialBillingCycle={initialBillingCycle}
          termsVersion={termsDoc.version}
          privacyVersion={privacyDoc.version}
        />
      </div>
    </div>
  );
}
