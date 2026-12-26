'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

    let active = true;

    async function verifySession() {
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      if (active) {
        setHasRecoverySession(Boolean(data.session));
        setCheckingSession(false);
      }
    }

    void verifySession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' || Boolean(session)) {
        setHasRecoverySession(true);
        setCheckingSession(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (password.length < 8) {
      setErrorMessage('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Las contraseñas no coinciden. Verifica ambos campos.');
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage('Supabase no está configurado en este entorno.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setErrorMessage(
          error.message ||
            'No se pudo actualizar la contraseña. Solicita un nuevo enlace de recuperación.'
        );
        return;
      }

      setSuccess(true);
      redirectTimerRef.current = setTimeout(() => {
        router.push('/dashboard');
        router.refresh();
      }, 1500);
    } catch {
      setErrorMessage('Error de red al actualizar la contraseña. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-zinc-400">
        <Loader2 className="h-4 w-4 animate-spin text-amber-400" aria-hidden="true" />
        <span>Validando enlace de recuperación...</span>
      </div>
    );
  }

  if (success) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-sm text-emerald-100"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">Contraseña actualizada correctamente</p>
            <p className="mt-1">Redirigiendo a tu espacio de trabajo DDC...</p>
          </div>
        </div>
        <Link
          href="/dashboard"
          className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
        >
          <span>Ir al Dashboard</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (!hasRecoverySession) {
    return (
      <div className="space-y-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-5 text-sm text-amber-100">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-white">Enlace de recuperación inválido o expirado</p>
            <p className="text-xs leading-relaxed text-zinc-300">
              Para definir una nueva contraseña debes abrir el enlace enviado a tu correo
              electrónico. Solicita uno nuevo si el anterior expiró.
            </p>
          </div>
        </div>
        <Link
          href="/forgot-password"
          className="ddc-dark-focus inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
        >
          <span>Solicitar nuevo enlace</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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
        <label htmlFor="reset-password" className="block text-sm font-medium text-zinc-200">
          Nueva contraseña (mín. 8 caracteres)
        </label>
        <div className="relative mt-1.5">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            id="reset-password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
          />
        </div>
      </div>

      <div>
        <label htmlFor="reset-password-confirm" className="block text-sm font-medium text-zinc-200">
          Confirmar nueva contraseña
        </label>
        <div className="relative mt-1.5">
          <Lock
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            id="reset-password-confirm"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Repite tu nueva contraseña"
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
            <span>Guardando nueva contraseña...</span>
          </>
        ) : (
          <>
            <span>Guardar nueva contraseña</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
