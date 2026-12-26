'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Lock, Mail } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

interface LoginFormProps {
  initialError?: string;
  confirmed?: boolean;
  nextPath?: string;
}

const ERROR_CODE_MAP: Record<string, string> = {
  supabase_unconfigured:
    'El servicio de autenticación no está configurado en este entorno. Contacta al administrador.',
  auth_callback_failed:
    'No se pudo validar tu enlace de acceso. Solicita uno nuevo o inicia sesión con tu contraseña.',
  invalid_token:
    'El enlace de confirmación es inválido o ya expiró. Intenta iniciar sesión o solicita uno nuevo.',
};

function formatAuthError(raw?: string): string {
  if (!raw) return '';
  return ERROR_CODE_MAP[raw] ?? raw;
}

export function LoginForm({ initialError, confirmed, nextPath = '/dashboard' }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(formatAuthError(initialError));

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage(
        'Supabase no está configurado. Define NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(
          error.message.toLowerCase().includes('email not confirmed')
            ? 'Debes confirmar tu correo electrónico antes de iniciar sesión. Revisa tu bandeja de entrada.'
            : 'Credenciales inválidas. Verifica tu correo y contraseña.'
        );
        return;
      }

      const safeNext =
        nextPath.startsWith('/') && !nextPath.startsWith('//')
          ? nextPath
          : '/dashboard';
      router.push(safeNext);
      router.refresh();
    } catch {
      setErrorMessage('Error de red al verificar tus credenciales. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {confirmed ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-500/45 bg-emerald-500/15 p-4 text-sm text-emerald-100"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-white">
              ¡Tu correo fue confirmado con éxito!
            </p>
            <p className="text-xs leading-relaxed text-emerald-100/90">
              Tu cuenta DDC ya está verificada. Inicia sesión ahora con tu correo y contraseña
              para comenzar tus 7 días de prueba gratuita.
            </p>
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}

      <div>
        <label htmlFor="login-email" className="block text-sm font-medium text-zinc-200">
          Correo electrónico
        </label>
        <div className="relative mt-1.5">
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ingeniero@constructora.mx"
            className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="login-password" className="block text-sm font-medium text-zinc-200">
            Contraseña
          </label>
          <Link
            href="/forgot-password"
            className="ddc-dark-focus text-xs font-medium text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <div className="relative mt-1.5">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            id="login-password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="ddc-dark-focus flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#c2410c] disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Verificando acceso...</span>
          </>
        ) : (
          <>
            <span>Iniciar sesión</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-zinc-400">
        ¿Aún no tienes cuenta?{' '}
        <Link
          href="/register"
          className="ddc-dark-focus font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
        >
          Crear cuenta de organización
        </Link>
      </p>
    </form>
  );
}
