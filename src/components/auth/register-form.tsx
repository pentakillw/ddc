'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { TERMS_VERSION, PRIVACY_VERSION } from '@/lib/legal';

const PLAN_LABELS: Record<string, string> = {
  'obra-esencial': 'Obra Esencial',
  'supervision-pro': 'Supervisión Pro',
  'laboratorio-corporativo': 'Laboratorio Corporativo',
};

interface RegisterFormProps {
  initialPlanSlug?: 'obra-esencial' | 'supervision-pro' | 'laboratorio-corporativo';
  initialBillingCycle?: 'monthly' | 'annual';
  termsVersion?: string;
  privacyVersion?: string;
}

export function RegisterForm({
  initialPlanSlug = 'obra-esencial',
  initialBillingCycle = 'monthly',
  termsVersion = TERMS_VERSION,
  privacyVersion = PRIVACY_VERSION,
}: RegisterFormProps) {
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Strictly UNCHECKED by default (legal consent requirement)
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');
    setFieldErrors({});
    setSuccessMessage('');

    const localErrors: Record<string, string> = {};
    if (!acceptTerms) {
      localErrors.acceptTerms =
        'Debes aceptar las Políticas de Uso vigentes para continuar.';
    }
    if (!acceptPrivacy) {
      localErrors.acceptPrivacy =
        'Debes aceptar el Aviso de Privacidad vigente para continuar.';
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setErrorMessage('Marca ambas casillas de consentimiento legal antes de registrarte.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          organizationName,
          email,
          password,
          planSlug: initialPlanSlug,
          billingCycle: initialBillingCycle,
          acceptTerms,
          acceptPrivacy,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setErrorMessage(payload.error || 'No se pudo completar el registro.');
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        return;
      }

      setSuccessMessage(
        payload.message ||
          'Te enviamos un correo de confirmación para activar tu cuenta.'
      );
    } catch {
      setErrorMessage('Error de red al intentar registrar la cuenta. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  if (successMessage) {
    return (
      <div
        role="status"
        className="space-y-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-6 text-zinc-100"
      >
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" aria-hidden="true" />
          <div className="space-y-2.5">
            <h2 className="font-display text-lg font-bold text-white">
              ¡Registro completado! Confirma tu correo para continuar
            </h2>
            <p className="text-sm text-emerald-100">{successMessage}</p>
            <div className="rounded-xl border border-white/10 bg-[#0f1115]/75 p-3.5 text-xs leading-relaxed text-zinc-200 space-y-1.5">
              <p className="font-semibold text-amber-300">Sigue estos pasos:</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>
                  Revisa tu <strong>bandeja de entrada</strong> o tu carpeta de{' '}
                  <strong>Spam / Correo no deseado</strong>.
                </li>
                <li>
                  Busca el correo con el asunto{' '}
                  <strong className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-white">
                    Confirm your email address
                  </strong>
                  .
                </li>
                <li>
                  Abre el correo y haz clic en el enlace de confirmación. Te enviaremos
                  automáticamente a <strong>Iniciar sesión</strong> para entrar a tu cuenta DDC.
                </li>
              </ol>
            </div>
            <p className="text-xs text-zinc-400">
              Consentimientos registrados: Políticas de Uso{' '}
              <strong className="text-zinc-200">v{termsVersion}</strong> y Aviso de Privacidad{' '}
              <strong className="text-zinc-200">v{privacyVersion}</strong>.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/login"
            className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white hover:bg-[#c2410c]"
          >
            <span>Ir a Iniciar sesión</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/terminos"
            className="ddc-dark-focus inline-flex min-h-[44px] items-center rounded-lg border border-white/15 px-4 text-xs font-medium text-zinc-200 hover:bg-white/5"
          >
            Ver Políticas de Uso
          </Link>
          <Link
            href="/privacidad"
            className="ddc-dark-focus inline-flex min-h-[44px] items-center rounded-lg border border-white/15 px-4 text-xs font-medium text-zinc-200 hover:bg-white/5"
          >
            Ver Aviso de Privacidad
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-fullname" className="block text-sm font-medium text-zinc-200">
            Nombre completo
          </label>
          <div className="relative mt-1.5">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="reg-fullname"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.fullName)}
              placeholder="Ing. Ana Martínez"
              className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>
          {fieldErrors.fullName ? (
            <p className="mt-1 text-xs text-red-300">{fieldErrors.fullName}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reg-org" className="block text-sm font-medium text-zinc-200">
            Organización / Constructora
          </label>
          <div className="relative mt-1.5">
            <Building2
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="reg-org"
              type="text"
              required
              autoComplete="organization"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.organizationName)}
              placeholder="Constructora o Laboratorio"
              className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>
          {fieldErrors.organizationName ? (
            <p className="mt-1 text-xs text-red-300">{fieldErrors.organizationName}</p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="reg-email" className="block text-sm font-medium text-zinc-200">
            Correo laboral
          </label>
          <div className="relative mt-1.5">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              placeholder="nombre@empresa.mx"
              className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-red-300">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-sm font-medium text-zinc-200">
            Contraseña (mín. 8 caracteres)
          </label>
          <div className="relative mt-1.5">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(fieldErrors.password)}
              placeholder="Mínimo 8 caracteres"
              className="ddc-dark-focus min-h-[46px] w-full rounded-lg border border-white/15 bg-[#0f1115] pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500"
            />
          </div>
          {fieldErrors.password ? (
            <p className="mt-1 text-xs text-red-300">{fieldErrors.password}</p>
          ) : null}
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 text-xs leading-relaxed text-amber-100">
        <strong className="text-amber-300">
          Prueba gratuita de 7 días incluida · Plan seleccionado:{' '}
          {PLAN_LABELS[initialPlanSlug] ?? initialPlanSlug} (
          {initialBillingCycle === 'annual' ? 'Anual' : 'Mensual'}):
        </strong>{' '}
        podrás probar proyectos, inspecciones en obra, ensayos de concreto/terracerías y RNC sin
        costo. La emisión de <strong>Certificados SHA-256 con QR</strong> se desbloquea al activar
        tu suscripción dentro del sistema.
      </div>

      {/* Mandatory Unchecked Legal Consent Checkboxes */}
      <fieldset className="space-y-3 rounded-xl border border-white/10 bg-[#0f1115]/80 p-4">
        <legend className="px-1 font-mono text-xs font-semibold uppercase tracking-wider text-amber-300">
          Consentimiento legal obligatorio
        </legend>

        <div>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm text-zinc-200">
            <input
              id="accept-terms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              aria-invalid={Boolean(fieldErrors.acceptTerms)}
              className="mt-1 h-5 w-5 shrink-0 rounded border-white/30 bg-[#18181b] accent-[#ea580c]"
            />
            <span>
              He leído y acepto las{' '}
              <Link
                href="/terminos"
                target="_blank"
                rel="noopener noreferrer"
                className="ddc-dark-focus inline-flex items-center gap-1 font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
              >
                <span>Políticas de Uso (v{termsVersion})</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              .
            </span>
          </label>
          {fieldErrors.acceptTerms ? (
            <p className="mt-1 pl-8 text-xs text-red-300">{fieldErrors.acceptTerms}</p>
          ) : null}
        </div>

        <div>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm text-zinc-200">
            <input
              id="accept-privacy"
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              aria-invalid={Boolean(fieldErrors.acceptPrivacy)}
              className="mt-1 h-5 w-5 shrink-0 rounded border-white/30 bg-[#18181b] accent-[#ea580c]"
            />
            <span>
              He leído y acepto el{' '}
              <Link
                href="/privacidad"
                target="_blank"
                rel="noopener noreferrer"
                className="ddc-dark-focus inline-flex items-center gap-1 font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
              >
                <span>Aviso de Privacidad (v{privacyVersion})</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              .
            </span>
          </label>
          {fieldErrors.acceptPrivacy ? (
            <p className="mt-1 pl-8 text-xs text-red-300">{fieldErrors.acceptPrivacy}</p>
          ) : null}
        </div>
      </fieldset>

      <button
        type="submit"
        disabled={submitting}
        className="ddc-dark-focus flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#c2410c] disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creando cuenta y registrando consentimiento...</span>
          </>
        ) : (
          <>
            <span>Crear cuenta y enviar confirmación</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>

      <p className="text-center text-sm text-zinc-400">
        ¿Ya tienes una cuenta DDC?{' '}
        <Link
          href="/login"
          className="ddc-dark-focus font-semibold text-amber-300 underline underline-offset-4 hover:text-amber-200"
        >
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}
