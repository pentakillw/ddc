import type { Metadata } from 'next';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { DdcLogo } from '@/components/ui/ddc-logo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Nueva Contraseña | DDC — Delegación de la Construcción',
  description: 'Define una nueva contraseña para tu cuenta en DDC.',
};

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#0f1115] px-4 py-14 sm:px-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141720] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 space-y-3 text-center">
          <div className="flex justify-center">
            <DdcLogo variant="emblem" size="lg" priority />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            Define tu nueva contraseña
          </h1>
          <p className="text-sm text-zinc-400">
            Elige una contraseña segura de al menos 8 caracteres para acceder a DDC.
          </p>
        </div>

        <ResetPasswordForm />
      </div>
    </div>
  );
}
