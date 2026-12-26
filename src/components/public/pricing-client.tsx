'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  ShieldCheck,
  Building2,
  ArrowRight,
  Layers,
  Users,
  FileBadge2,
} from 'lucide-react';
import { formatMxn, formatPlanLimit, type PlanDefinition } from '@/lib/pricing';

interface PricingClientProps {
  plans: PlanDefinition[];
  scheduleSummary: string;
}

const COMPARISON_ROWS: Array<{
  label: string;
  getValue: (plan: PlanDefinition) => string;
}> = [
  {
    label: 'Obras activas simultáneas',
    getValue: (p) => formatPlanLimit(p.maxProjects, 'obras'),
  },
  {
    label: 'Frentes de trabajo',
    getValue: (p) => formatPlanLimit(p.maxFronts, 'frentes'),
  },
  {
    label: 'Usuarios con RBAC dinámico',
    getValue: (p) => formatPlanLimit(p.maxUsers, 'usuarios'),
  },
  {
    label: 'Certificados SHA-256 + QR / mes',
    getValue: (p) => formatPlanLimit(p.maxCertificatesMonth, 'certificados'),
  },
  {
    label: 'Verificador público QR (/verify)',
    getValue: () => 'Incluido e ilimitado',
  },
  {
    label: 'Módulos Concreto, Terracerías y RNC',
    getValue: () => 'Incluidos',
  },
  {
    label: 'Configuración paramétrica de normas (MX / US) y conversión de unidades',
    getValue: () => 'Incluida',
  },
  {
    label: 'Aislamiento multi-tenant (RLS)',
    getValue: () => 'Incluido',
  },
  {
    label: 'Soporte controlado (horario CDMX)',
    getValue: (p) => p.supportTier,
  },
];

export function PricingClient({ plans, scheduleSummary }: PricingClientProps) {
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');

  return (
    <div className="space-y-16">
      {/* Billing Cycle Selector (Honest MXN pricing, no fake discounts or countdowns) */}
      <div className="flex flex-col items-center justify-center gap-3">
        <div
          role="group"
          aria-label="Ciclo de facturación"
          className="inline-flex rounded-xl border border-white/15 bg-[#151821] p-1"
        >
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            aria-pressed={cycle === 'monthly'}
            className={`ddc-dark-focus min-h-[44px] rounded-lg px-5 text-sm font-semibold transition-colors ${
              cycle === 'monthly'
                ? 'bg-[#ea580c] text-white shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Facturación Mensual
          </button>
          <button
            type="button"
            onClick={() => setCycle('annual')}
            aria-pressed={cycle === 'annual'}
            className={`ddc-dark-focus min-h-[44px] rounded-lg px-5 text-sm font-semibold transition-colors ${
              cycle === 'annual'
                ? 'bg-[#ea580c] text-white shadow-sm'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            Facturación Anual (10 meses)
          </button>
        </div>
        <p className="text-xs text-zinc-400">
          Precios expresados en Pesos Mexicanos (MXN) más IVA aplicable. Sin cargos ocultos ni
          renovaciones engañosas.
        </p>
      </div>

      {/* Plan Cards (Responsive 1 -> 3 columns) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {plans.map((plan) => {
          const price =
            cycle === 'monthly' ? plan.monthlyPriceMxn : plan.annualPriceMxn;
          const periodLabel = cycle === 'monthly' ? '/ mes' : '/ año';
          const isHighlighted = Boolean(plan.highlighted);

          return (
            <section
              key={plan.slug}
              aria-label={`Plan ${plan.name}`}
              className={`flex flex-col justify-between rounded-2xl border p-6 sm:p-7 ${
                isHighlighted
                  ? 'border-[#ea580c]/70 bg-[#171b24] shadow-[0_20px_50px_-24px_rgba(234,88,12,0.45)]'
                  : 'border-white/10 bg-[#13161e]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-white">
                    {plan.name}
                  </h2>
                  {isHighlighted ? (
                    <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      Más elegido
                    </span>
                  ) : null}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                  {plan.tagline}
                </p>

                <div className="mt-6 border-y border-white/10 py-5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-bold text-white sm:text-4xl">
                      {formatMxn(price)}
                    </span>
                    <span className="font-mono text-xs uppercase text-zinc-400">
                      MXN {periodLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-zinc-400">
                    {cycle === 'annual'
                      ? `Equivalente a ${formatMxn(Math.round(plan.annualPriceMxn / 12))} MXN/mes en pago anual.`
                      : `Opción anual disponible por ${formatMxn(plan.annualPriceMxn)} MXN/año.`}
                  </p>
                </div>

                {/* Key Quotas */}
                <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-white/10 bg-[#0f1115]/70 p-2.5">
                    <dt className="flex items-center gap-1.5 text-zinc-400">
                      <Building2 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Obras</span>
                    </dt>
                    <dd className="mt-1 font-semibold text-white">
                      {formatPlanLimit(plan.maxProjects, 'obras')}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#0f1115]/70 p-2.5">
                    <dt className="flex items-center gap-1.5 text-zinc-400">
                      <Layers className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Frentes</span>
                    </dt>
                    <dd className="mt-1 font-semibold text-white">
                      {formatPlanLimit(plan.maxFronts, 'frentes')}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#0f1115]/70 p-2.5">
                    <dt className="flex items-center gap-1.5 text-zinc-400">
                      <Users className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Usuarios</span>
                    </dt>
                    <dd className="mt-1 font-semibold text-white">
                      {formatPlanLimit(plan.maxUsers, 'usuarios')}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#0f1115]/70 p-2.5">
                    <dt className="flex items-center gap-1.5 text-zinc-400">
                      <FileBadge2 className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>Certificados</span>
                    </dt>
                    <dd className="mt-1 font-semibold text-white">
                      {formatPlanLimit(plan.maxCertificatesMonth, '/ mes')}
                    </dd>
                  </div>
                </dl>

                <ul className="mt-6 space-y-2.5 text-sm text-zinc-200">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8 space-y-2.5">
                <Link
                  href={`/register?plan=${encodeURIComponent(plan.slug)}&cycle=${cycle}`}
                  className={`ddc-dark-focus flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${
                    isHighlighted
                      ? 'bg-[#ea580c] text-white hover:bg-[#c2410c]'
                      : 'border border-white/15 bg-white/10 text-white hover:bg-white/15'
                  }`}
                >
                  <span>Crear cuenta con {plan.name}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={`/contacto?plan=${encodeURIComponent(plan.slug)}`}
                  className="ddc-dark-focus flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/10 px-4 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:text-white"
                >
                  Solicitar cotización o activación asistida
                </Link>
              </div>
            </section>
          );
        })}
      </div>

      {/* Responsive Comparison: Cards on Mobile (<1024px) & Dense Table on Desktop (>=1024px) */}
      <section aria-labelledby="comparativa-planes-heading" className="space-y-6">
        <div>
          <h2
            id="comparativa-planes-heading"
            className="font-display text-2xl font-bold text-white"
          >
            Comparativa detallada de capacidades
          </h2>
          <p className="mt-1.5 text-sm text-zinc-400">
            Todos los planes incluyen cifrado de verificación SHA-256, QR público y aislamiento
            estricto por organización.
          </p>
        </div>

        {/* Mobile Cards (<1024px) */}
        <div className="space-y-4 lg:hidden">
          {plans.map((plan) => (
            <div
              key={`mobile-cmp-${plan.slug}`}
              className="rounded-xl border border-white/10 bg-[#13161e] p-4"
            >
              <h3 className="font-display text-base font-bold text-white">
                {plan.name}
              </h3>
              <dl className="mt-3 divide-y divide-white/10 text-xs">
                {COMPARISON_ROWS.map((row) => (
                  <div
                    key={`${plan.slug}-${row.label}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <dt className="text-zinc-400">{row.label}</dt>
                    <dd className="text-right font-semibold text-zinc-100">
                      {row.getValue(plan)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        {/* Desktop Table (>=1024px) */}
        <div className="hidden overflow-hidden rounded-2xl border border-white/10 bg-[#13161e] lg:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 bg-[#181c26]">
                <th
                  scope="col"
                  className="px-6 py-4 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-400"
                >
                  Capacidad / Límite
                </th>
                {plans.map((plan) => (
                  <th
                    key={`th-${plan.slug}`}
                    scope="col"
                    className="px-6 py-4 font-display text-sm font-bold text-white"
                  >
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label} className="hover:bg-white/[0.02]">
                  <th
                    scope="row"
                    className="px-6 py-3.5 font-medium text-zinc-300"
                  >
                    {row.label}
                  </th>
                  {plans.map((plan) => (
                    <td
                      key={`${row.label}-${plan.slug}`}
                      className="px-6 py-3.5 text-zinc-100"
                    >
                      {row.getValue(plan)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Controlled Support Clarification */}
      <section className="rounded-2xl border border-amber-500/25 bg-[#151821] p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-amber-300">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>Soporte Controlado · Zona Horaria America/Mexico_City</span>
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              Atención humana en horario laboral, sin promesas falsas de chat 24/7
            </h2>
            <p className="text-sm leading-relaxed text-zinc-300">
              Horario de atención vigente: <strong className="text-white">{scheduleSummary}</strong>.
              Fuera de horario laboral, los usuarios autenticados pueden registrar tickets con
              folio, contexto de obra y evidencia adjunta; el equipo técnico DDC los atiende a
              partir de la siguiente apertura.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-[#0f1115] px-4 py-3 text-xs text-zinc-300">
            <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Facturación CFDI y contratos corporativos disponibles bajo solicitud.</span>
          </div>
        </div>
      </section>
    </div>
  );
}
