import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/login-form';
import { DdcLogo } from '@/components/ui/ddc-logo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Iniciar Sesión | DDC — Delegación de la Construcción',
  description: 'Accede a tu espacio de trabajo multi-tenant de control de calidad en DDC.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; confirmed?: string; next?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="flex min-h-[calc(100vh-5rem)] items-center justify-center bg-[#0f1115] px-4 py-14 sm:px-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141720] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 space-y-3 text-center">
          <div className="flex justify-center">
            <DdcLogo variant="emblem" size="lg" priority />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            Iniciar sesión en DDC
          </h1>
          <p className="text-sm text-zinc-400">
            Accede al control de calidad en obra, laboratorio y emisión de certificados SHA-256.
          </p>
        </div>

        <LoginForm
          initialError={params.error}
          confirmed={params.confirmed === '1'}
          nextPath={params.next}
        />
      </div>
    </div>
  );
}
