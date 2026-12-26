'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  ExternalLink,
  Loader2,
  Phone,
  User,
  UserCheck,
} from 'lucide-react';
import { TERMS_VERSION, PRIVACY_VERSION } from '@/lib/legal';
import { DdcLogo } from '@/components/ui/ddc-logo';

interface CompleteProfileCardProps {
  userEmail: string;
  invitedTenantId: string | null;
}

export function CompleteProfileCard({
  userEmail,
  invitedTenantId,
}: CompleteProfileCardProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage('');

    if (!acceptTerms || !acceptPrivacy) {
      setErrorMessage(
        'Debes aceptar las Políticas de Uso y el Aviso de Privacidad vigentes para activar tu perfil.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/auth/complete-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          phone,
          organizationName,
          acceptTerms,
          acceptPrivacy,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        setErrorMessage(
          payload.error || 'No se pudo completar el perfil. Intenta de nuevo.'
        );
        return;
      }

      router.refresh();
    } catch {
      setErrorMessage('Error de red al guardar tu perfil. Intenta de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 font-mono text-xs font-semibold uppercase tracking-wider text-orange-700">
          <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Activación de Perfil DDC</span>
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Completa tus datos para comenzar
        </h1>
        <p className="text-sm text-slate-600">
          Iniciaste sesión con <strong className="text-slate-900">{userEmail}</strong>, pero tu
          cuenta aún no tiene perfil ni organización vinculados en DDC. Completa estos campos una
          sola vez para activar tu espacio de trabajo.
        </p>
        </div>
        <DdcLogo variant="emblem" size="md" className="hidden sm:inline-flex" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <div>
          <label htmlFor="onb-fullname" className="block text-sm font-medium text-slate-700">
            Nombre completo *
          </label>
          <div className="relative mt-1">
            <User
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="onb-fullname"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ej. Ing. Carlos Duarte"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900"
            />
          </div>
        </div>

        {!invitedTenantId ? (
          <div>
            <label htmlFor="onb-org" className="block text-sm font-medium text-slate-700">
              Nombre de tu organización, constructora o laboratorio *
            </label>
            <div className="relative mt-1">
              <Building2
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="onb-org"
                type="text"
                required
                autoComplete="organization"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Ej. Supervisión y Control Estructural S.A."
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900"
              />
            </div>
          </div>
        ) : null}

        <div>
          <label htmlFor="onb-phone" className="block text-sm font-medium text-slate-700">
            Teléfono de contacto (opcional)
          </label>
          <div className="relative mt-1">
            <Phone
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="onb-phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+52 55 0000 0000"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900"
            />
          </div>
        </div>

        <fieldset className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            Consentimiento legal obligatorio
          </legend>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => setAcceptTerms(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-orange-600"
            />
            <span>
              Acepto las{' '}
              <Link
                href="/terminos"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800"
              >
                <span>Políticas de Uso (v{TERMS_VERSION})</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
              .
            </span>
          </label>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-orange-600"
            />
            <span>
              Acepto el{' '}
              <Link
                href="/privacidad"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800"
              >
                <span>Aviso de Privacidad (v{PRIVACY_VERSION})</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
              .
            </span>
          </label>
        </fieldset>

        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Configurando tu organización...</span>
            </>
          ) : (
            <>
              <span>Activar perfil y entrar a DDC</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </div>
  );
}
