'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';

interface ContactFormState {
  fullName: string;
  organization: string;
  email: string;
  phone: string;
  requestType: 'access' | 'laboratory' | 'project_demo' | 'support';
  message: string;
}

const INITIAL_STATE: ContactFormState = {
  fullName: '',
  organization: '',
  email: '',
  phone: '',
  requestType: 'access',
  message: '',
};

const PLAN_PREFILL: Record<string, string> = {
  'obra-esencial': 'Me interesa cotizar o activar el plan Obra Esencial para nuestra organización.',
  'supervision-pro': 'Me interesa cotizar o activar el plan Supervisión Pro para nuestros frentes de obra.',
  'laboratorio-corporativo':
    'Me interesa cotizar el plan Laboratorio Corporativo con múltiples obras y usuarios.',
};

interface ContactFormProps {
  initialPlanSlug?: string;
}

export function ContactForm({ initialPlanSlug }: ContactFormProps) {
  const [form, setForm] = useState<ContactFormState>(() => ({
    ...INITIAL_STATE,
    requestType: initialPlanSlug === 'laboratorio-corporativo' ? 'laboratory' : 'access',
    message: initialPlanSlug ? (PLAN_PREFILL[initialPlanSlug] ?? '') : '',
  }));
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<{
    referenceId: string;
    deliveryMode: string;
    note: string;
  } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setErrorMessage(null);
    setFieldErrors({});
    setReceipt(null);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fieldErrors?: Record<string, string>;
        referenceId?: string;
        deliveryMode?: string;
        note?: string;
      };

      if (!response.ok || !payload.ok) {
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        setErrorMessage(
          payload.error || 'No se pudo procesar la solicitud. Verifica los campos e intenta de nuevo.'
        );
        return;
      }

      setReceipt({
        referenceId: payload.referenceId ?? 'DDC-REQ',
        deliveryMode: payload.deliveryMode ?? 'validated',
        note:
          payload.note ??
          'Tu solicitud fue validada correctamente por el servidor de DDC.',
      });
      setForm(INITIAL_STATE);
    } catch {
      setErrorMessage('Error de red al enviar el formulario. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-2xl border border-white/10 bg-[#18181b] p-6 sm:p-8"
    >
      <div>
        <h2 className="font-display text-2xl font-bold text-white">
          Solicitud de acceso o contacto técnico
        </h2>
        <p className="mt-1.5 text-sm text-zinc-400">
          Completa los campos reales de tu obra u organización. El formulario valida todos los
          datos en servidor y se integra con Supabase / webhook de correo cuando está configurado.
        </p>
      </div>

      {receipt && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">
              Solicitud registrada · Referencia{' '}
              <code className="font-mono text-emerald-300">{receipt.referenceId}</code>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-200/90">{receipt.note}</p>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden="true" />
          <p>{errorMessage}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-fullName" className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Nombre completo *
          </label>
          <input
            id="contact-fullName"
            name="fullName"
            type="text"
            required
            value={form.fullName}
            onChange={(e) => setForm((prev) => ({ ...prev, fullName: e.target.value }))}
            placeholder="Nombre y apellidos"
            className="ddc-dark-focus mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f1115] px-3.5 text-sm text-white placeholder:text-zinc-500"
          />
          {fieldErrors.fullName && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.fullName}</p>
          )}
        </div>

        <div>
          <label htmlFor="contact-organization" className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Organización / Constructora / Laboratorio *
          </label>
          <input
            id="contact-organization"
            name="organization"
            type="text"
            required
            value={form.organization}
            onChange={(e) => setForm((prev) => ({ ...prev, organization: e.target.value }))}
            placeholder="Nombre de la empresa u obra"
            className="ddc-dark-focus mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f1115] px-3.5 text-sm text-white placeholder:text-zinc-500"
          />
          {fieldErrors.organization && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.organization}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-email" className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Correo electrónico *
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="nombre@organizacion.com"
            className="ddc-dark-focus mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f1115] px-3.5 text-sm text-white placeholder:text-zinc-500"
          />
          {fieldErrors.email && <p className="mt-1 text-xs text-red-400">{fieldErrors.email}</p>}
        </div>

        <div>
          <label htmlFor="contact-phone" className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Teléfono (opcional)
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
            placeholder="+52 ..."
            className="ddc-dark-focus mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f1115] px-3.5 text-sm text-white placeholder:text-zinc-500"
          />
          {fieldErrors.phone && <p className="mt-1 text-xs text-red-400">{fieldErrors.phone}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="contact-requestType" className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Tipo de solicitud *
        </label>
        <select
          id="contact-requestType"
          name="requestType"
          value={form.requestType}
          onChange={(e) =>
            setForm((prev) => ({
              ...prev,
              requestType: e.target.value as ContactFormState['requestType'],
            }))
          }
          className="ddc-dark-focus mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0f1115] px-3.5 text-sm text-white"
        >
          <option value="access">Alta de organización y acceso al sistema DDC</option>
          <option value="laboratory">Integración con laboratorio de materiales</option>
          <option value="project_demo">Recorrido técnico del flujo QA/QC</option>
          <option value="support">Soporte o verificación de certificados</option>
        </select>
      </div>

      <div>
        <label htmlFor="contact-message" className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
          Detalles del proyecto o consulta *
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={4}
          value={form.message}
          onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
          placeholder="Describe brevemente el tipo de obra, número de frentes o necesidades de laboratorio/certificación..."
          className="ddc-dark-focus mt-1.5 w-full rounded-xl border border-white/15 bg-[#0f1115] p-3.5 text-sm text-white placeholder:text-zinc-500"
        />
        {fieldErrors.message && <p className="mt-1 text-xs text-red-400">{fieldErrors.message}</p>}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="ddc-dark-focus inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#c2410c] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Enviando solicitud...</span>
          </>
        ) : (
          <>
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Enviar Solicitud</span>
          </>
        )}
      </button>
    </form>
  );
}
