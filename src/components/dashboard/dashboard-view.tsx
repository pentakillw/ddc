import React from 'react';
import Link from 'next/link';
import {
  ClipboardCheck,
  AlertTriangle,
  FlaskConical,
  HardHat,
  ArrowRight,
  CalendarClock,
  ShieldCheck,
} from 'lucide-react';
import {
  StatusBadge,
  verdictToTone,
  rncSeverityToTone,
} from '@/components/ui/status-badge';
import { EmptyState } from '@/components/ui/empty-state';
import {
  SAMPLE_VERDICT_LABELS,
  RNC_SEVERITY_LABELS,
} from '@/lib/domain/qc-calculations';
import type {
  ConcreteSpecimenRecord,
  DashboardMetrics,
  NonConformityRecord,
  ProjectFrontRecord,
  SampleRecord,
} from '@/lib/domain/types';

interface DashboardViewProps {
  metrics: DashboardMetrics;
  recentSamples: SampleRecord[];
  openRncs: NonConformityRecord[];
  upcomingSpecimens: ConcreteSpecimenRecord[];
  fronts: ProjectFrontRecord[];
}

export function DashboardView({
  metrics,
  recentSamples,
  openRncs,
  upcomingSpecimens,
  fronts,
}: DashboardViewProps) {
  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-orange-600">
            RESUMEN DE CALIDAD · FRENTE DE OBRA ACTIVO
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard de Control de Calidad
          </h1>
        </div>
        <div
          className={`inline-flex items-center gap-2 self-start rounded-lg px-3.5 py-2 text-xs font-extrabold uppercase tracking-wide shadow-sm ${
            metrics.criticalAlertsCount > 0
              ? 'bg-red-100 text-red-900 border border-red-300'
              : 'bg-amber-400 text-slate-950'
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {metrics.criticalAlertsCount}{' '}
            {metrics.criticalAlertsCount === 1 ? 'INCIDENCIA CRÍTICA' : 'INCIDENCIAS CRÍTICAS'}
          </span>
        </div>
      </div>

      {/* 4 KPI Cards (2-col on mobile, 4-col on desktop) */}
      <section aria-label="Indicadores clave de calidad" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {/* KPI 1: Inspections */}
        <article className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-orange-600" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Inspecciones
            </p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-slate-900 sm:text-3xl">
            {metrics.completedInspections} / {metrics.totalInspections}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {metrics.complianceRatePct}% cumplimiento certificado
          </p>
        </article>

        {/* KPI 2: RNC */}
        <article className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-orange-500" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              No Conformidades
            </p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-slate-900 sm:text-3xl">
            {metrics.openRncCount} Abiertas
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {metrics.inProgressRncCount} en proceso · {metrics.inReviewRncCount} en revisión
          </p>
        </article>

        {/* KPI 3: Concrete Tests */}
        <article className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-400" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Ensayos Concreto
            </p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-slate-900 sm:text-3xl">
            {metrics.concreteTestsCount} Pruebas
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Resistencia prom: {metrics.avgConcreteStrengthMpa} MPa
          </p>
        </article>

        {/* KPI 4: Quality Index */}
        <article className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="absolute inset-x-0 top-0 h-1 bg-amber-400" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Índice de Calidad
            </p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <HardHat className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-display tabular-nums text-2xl font-bold text-slate-900 sm:text-3xl">
            {metrics.qualityIndexPct}%
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Meta de obra: &gt;{metrics.targetQualityIndexPct.toFixed(1)}%
          </p>
        </article>
      </section>

      {/* Main Split Grid: Recent Inspections + Critical Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Inspections (Cards on mobile, Table on desktop) */}
        <section
          aria-labelledby="recent-inspections-heading"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-8"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 id="recent-inspections-heading" className="text-lg font-bold text-slate-900">
                Inspecciones Recientes en Campo
              </h2>
              <p className="text-xs text-slate-500">
                Registros en tiempo real desde base de datos · {metrics.totalInspections} totales
              </p>
            </div>
            <Link
              href="/inspections"
              className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-orange-600 hover:text-orange-700"
            >
              <span>Ver todas</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {recentSamples.length === 0 ? (
            <EmptyState
              icon={<ClipboardCheck className="h-6 w-6" />}
              title="Sin inspecciones registradas"
              description="Cuando registres tu primer muestreo de concreto, terracerías o inspección en campo, aparecerá aquí con su estado y dictamen."
              ctaLabel="Registrar primera inspección"
              ctaHref="/inspections?new=1"
            />
          ) : (
            <>
              {/* Mobile Cards (< 1024px) */}
              <div className="space-y-3 lg:hidden">
                {recentSamples.map((sample) => (
                  <Link
                    key={sample.id}
                    href={`/inspections?selected=${sample.id}`}
                    className="block rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-colors hover:border-orange-300 hover:bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {sample.folio}
                      </span>
                      <span className="text-xs font-semibold text-slate-700 text-right">
                        {sample.front_name || sample.project_name || 'Sin frente'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-slate-800">
                      {sample.element_name} · {sample.control_type}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-600">{sample.inspector_name}</span>
                      <StatusBadge
                        label={SAMPLE_VERDICT_LABELS[sample.verdict] ?? sample.verdict}
                        tone={verdictToTone(sample.verdict)}
                      />
                    </div>
                  </Link>
                ))}
              </div>

              {/* Desktop Table (>= 1024px) */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <th scope="col" className="pb-3 pr-4">ID / Elemento</th>
                      <th scope="col" className="pb-3 pr-4">Frente / Ubicación</th>
                      <th scope="col" className="pb-3 pr-4">Tipo de Control</th>
                      <th scope="col" className="pb-3 pr-4">Inspector</th>
                      <th scope="col" className="pb-3 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {recentSamples.map((sample) => (
                      <tr key={sample.id} className="hover:bg-slate-50/80">
                        <td className="py-3.5 pr-4">
                          <Link
                            href={`/inspections?selected=${sample.id}`}
                            className="font-mono font-bold text-slate-900 hover:text-orange-600"
                          >
                            {sample.folio}
                          </Link>
                          <p className="text-xs text-slate-600">{sample.element_name}</p>
                        </td>
                        <td className="py-3.5 pr-4 text-slate-700">
                          {sample.front_name || sample.project_name || 'Sin frente'}
                        </td>
                        <td className="py-3.5 pr-4 text-slate-700">{sample.control_type}</td>
                        <td className="py-3.5 pr-4 text-slate-700">{sample.inspector_name}</td>
                        <td className="py-3.5 text-right">
                          <StatusBadge
                            label={SAMPLE_VERDICT_LABELS[sample.verdict] ?? sample.verdict}
                            tone={verdictToTone(sample.verdict)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* Right Column: Alerts & Upcoming Tests */}
        <section
          aria-labelledby="alerts-heading"
          className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-4"
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" aria-hidden="true" />
              <h2 id="alerts-heading" className="text-lg font-bold text-slate-900">
                Alertas y Pruebas Críticas
              </h2>
            </div>
            <Link
              href="/rnc"
              className="inline-flex min-h-[44px] items-center gap-1 text-xs font-bold uppercase tracking-wider text-orange-600 hover:text-orange-700"
            >
              <span>Gestionar</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {openRncs.length === 0 && upcomingSpecimens.length === 0 ? (
            <EmptyState
              icon={<ShieldCheck className="h-6 w-6" />}
              title="0 alertas críticas activas"
              description="No hay No Conformidades abiertas ni rupturas programadas pendientes en este momento."
              ctaLabel="Ir a ensayos de laboratorio"
              ctaHref="/tests"
            />
          ) : (
            <div className="space-y-3">
              {openRncs.map((rnc) => (
                <Link
                  key={rnc.id}
                  href={`/rnc?selected=${rnc.id}`}
                  className="block rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition-colors hover:border-orange-300 hover:bg-white"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      {rnc.code}: {rnc.title}
                    </p>
                    <StatusBadge
                      label={RNC_SEVERITY_LABELS[rnc.severity] ?? rnc.severity}
                      tone={rncSeverityToTone(rnc.severity)}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{rnc.description}</p>
                </Link>
              ))}

              {upcomingSpecimens.map((spec) => (
                <Link
                  key={spec.id}
                  href="/tests"
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition-colors hover:border-orange-300 hover:bg-white"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                    <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      Ruptura {spec.age_days} días · {spec.specimen_code}
                    </p>
                    <p className="text-xs text-slate-600">
                      Programado: {spec.scheduled_break_date} · f&apos;c {spec.target_fc_kg_cm2} kg/cm²
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Summary: Work Fronts + Quick Shortcuts */}
      <section aria-label="Resumen de frentes y accesos rápidos" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-base font-bold text-slate-900">Frentes de Obra Activos ({fronts.length})</h2>
            <Link
              href="/settings/projects"
              className="text-xs font-bold uppercase tracking-wider text-orange-600 hover:text-orange-700"
            >
              Administrar →
            </Link>
          </div>
          {fronts.length === 0 ? (
            <p className="text-sm text-slate-600">
              Aún no hay frentes de obra registrados. Crea tu primer proyecto y frente en{' '}
              <Link href="/settings/projects" className="font-semibold text-orange-600 underline">
                Configuración de Proyectos
              </Link>
              .
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {fronts.slice(0, 6).map((front) => (
                <div
                  key={front.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
                >
                  <p className="text-sm font-bold text-slate-900">
                    {front.code} — {front.name}
                  </p>
                  <p className="text-xs text-slate-600">
                    {front.project_name || 'Proyecto activo'}
                    {front.sector ? ` · ${front.sector}` : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-[#18181b] p-5 text-white shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
            ACCESOS RÁPIDOS DDC
          </p>
          <p className="mt-1 text-sm text-zinc-300">
            Certificados emitidos: <strong className="text-white">{metrics.certificatesCount}</strong> · Ensayos terracerías:{' '}
            <strong className="text-white">{metrics.soilTestsCount}</strong>
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <Link
              href="/tests"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center justify-between rounded-lg bg-zinc-800 px-3.5 text-sm font-semibold text-white hover:bg-zinc-700"
            >
              <span>Capturar ensayo de laboratorio</span>
              <ArrowRight className="h-4 w-4 text-amber-400" aria-hidden="true" />
            </Link>
            <Link
              href="/certificates"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center justify-between rounded-lg bg-orange-600 px-3.5 text-sm font-semibold text-white hover:bg-orange-700"
            >
              <span>Emitir certificado SHA-256 + QR</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
