import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { getPlatformAdminSession } from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getPlatformAdminSession();

  if (!session.supabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1115] px-4 text-zinc-100">
        <div className="max-w-md space-y-4 rounded-2xl border border-amber-500/30 bg-[#141720] p-6 text-center">
          <Lock className="mx-auto h-8 w-8 text-amber-400" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold text-white">
            Panel Interno DDC — Supabase pendiente
          </h1>
          <p className="text-sm text-zinc-400">
            Configura <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{' '}
            con las credenciales de Supabase y <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">SUPABASE_SERVICE_ROLE_KEY</code>{' '}
            para operar el panel interno de plataforma.
          </p>
          <Link
            href="/"
            className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver al sitio público</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!session.authenticated) {
    redirect('/login?next=/admin');
  }

  if (!session.admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1115] px-4 text-zinc-100">
        <main
          id="main-content"
          className="max-w-md space-y-4 rounded-2xl border border-red-500/35 bg-[#141720] p-6 text-center shadow-2xl"
        >
          <ShieldAlert className="mx-auto h-10 w-10 text-red-400" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-white">
            403 · Acceso Restringido
          </h1>
          <p className="text-sm leading-relaxed text-zinc-300">
            El panel <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">/admin</code>{' '}
            es exclusivo para administradores globales de plataforma DDC (tabla{' '}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">platform_admins</code>).
            Las cuentas de organizaciones cliente no tienen acceso a esta consola.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/dashboard"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
            >
              <span>Ir a mi Dashboard</span>
            </Link>
            <Link
              href="/"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center rounded-lg border border-white/15 px-4 text-sm font-semibold text-zinc-200 hover:bg-white/5"
            >
              Inicio
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
