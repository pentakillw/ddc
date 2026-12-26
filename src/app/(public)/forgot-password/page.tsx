import type { Metadata } from 'next';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { DdcLogo } from '@/components/ui/ddc-logo';

export const metadata: Metadata = {
  title: 'Recuperar Contraseña | DDC — Delegación de la Construcción',
  description:
    'Solicita un enlace seguro por correo electrónico para restablecer tu contraseña de acceso a DDC.',
};

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#0f1115] px-4 py-14 sm:px-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141720] p-6 shadow-2xl sm:p-8">
        <div className="mb-6 space-y-3 text-center">
          <div className="flex justify-center">
            <DdcLogo variant="emblem" size="lg" priority />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            Recuperar contraseña
          </h1>
          <p className="text-sm text-zinc-400">
            Ingresa el correo de tu cuenta y te enviaremos un enlace seguro para definir una nueva
            contraseña.
          </p>
        </div>

        <ForgotPasswordForm />
      </div>
    </div>
  );
}
