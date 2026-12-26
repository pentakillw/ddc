'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Mail } from 'lucide-react';

export function ForgotPasswordForm() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setSubmitting(true);

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setErrorMessage(
          payload.error || 'No se pudo enviar el enlace de recuperación.'
        );
        return;
      }

      setSuccessMessage(
        payload.message ||
          'Si el correo está registrado, enviamos un enlace para restablecer tu contraseña.'
      );
    } catch {
      setErrorMessage('Error de red al solicitar el restablecimiento. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  if (successMessage) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-sm text-emerald-100"
      >
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <div className="space-y-1.5">
            <p className="font-semibold text-white">Solicitud enviada</p>
            <p>{successMessage}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <Link
            href="/login"
            className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver a Iniciar sesión</span>
          </Link>
        </div>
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
        <label htmlFor="forgot-email" className="block text-sm font-medium text-zinc-200">
          Correo electrónico registrado
        </label>
        <div className="relative mt-1.5">
          <Mail
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            id="forgot-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nombre@empresa.mx"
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
            <span>Enviando enlace...</span>
          </>
        ) : (
          <>
            <span>Enviar enlace de recuperación</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-zinc-400">
        <Link
          href="/login"
          className="ddc-dark-focus inline-flex items-center gap-1.5 font-medium text-amber-300 underline-offset-4 hover:text-amber-200 hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Volver a Iniciar sesión</span>
        </Link>
      </p>
    </form>
  );
}
