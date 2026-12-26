import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  ClipboardCheck,
  FileBadge2,
  FlaskConical,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import {
  DeviceDepthShowcase,
  EditorialReveal,
  HeroParallaxBackdrop,
  ParallaxMedia,
} from '@/components/public/motion-primitives';
import { SupportHighlightSection } from '@/components/public/support-highlight-section';
import { ParametricLandingSection } from '@/components/public/parametric-standards-showcase';
import { evaluateSupportSchedule } from '@/lib/support-schedule';

export const metadata: Metadata = {
  title: 'DDC — Delegación de la Construcción | Control de Calidad QA/QC en Obra y Laboratorio',
  description:
    'Plataforma de ingeniería para control de calidad en construcción: inspecciones en campo, ensayos de concreto y terracerías, gestión de RNC y certificados inmutables con SHA-256 y QR.',
};

const CAPABILITIES = [
  {
    code: '01',
    title: 'Dashboard Operativo',
    description:
      'Indicadores en tiempo real por frente de obra, alertas de roturas próximas y estado de no conformidades sin hojas de cálculo dispersas.',
    href: '/dashboard',
    pageHref: '/plataforma',
    icon: LayoutDashboard,
  },
  {
    code: '02',
    title: 'Inspecciones y Muestreos',
    description:
      'Levantamiento en campo desde móvil con flujos trazables de obra a laboratorio y control de estados de cada muestra.',
    href: '/inspections',
    pageHref: '/plataforma',
    icon: ClipboardCheck,
  },
  {
    code: '03',
    title: 'Ensayos de Materiales',
    description:
      "Cálculo determinista de resistencia a compresión en concreto (f'c = P / A) y grado de compactación en terracerías (% GC).",
    href: '/tests',
    pageHref: '/ensayos',
    icon: FlaskConical,
  },
  {
    code: '04',
    title: 'No Conformidades (RNC)',
    description:
      'Apertura automática ante resultados fuera de especificación o registro manual, con seguimiento de acciones correctivas y cierre verificado.',
    href: '/rnc',
    pageHref: '/plataforma',
    icon: AlertTriangle,
  },
  {
    code: '05',
    title: 'Certificados SHA-256 / QR',
    description:
      'Emisión de dictámenes PDF inmutables con payload JSON canónico, huella criptográfica SHA-256 y validación pública por código QR.',
    href: '/certificates',
    pageHref: '/certificacion',
    icon: FileBadge2,
  },
];

export default function PublicHomePage() {
  const initialSchedule = evaluateSupportSchedule();

  return (
    <div className="bg-[#0f1115] text-zinc-100">
      {/* HERO SECTION WITH PARALLAX */}
      <section className="relative overflow-hidden border-b border-white/10">
        <HeroParallaxBackdrop
          src="/images/hero-obra-ddc.jpg"
          alt="Estructura de concreto y grúa torre en obra civil al atardecer"
        />

        <div className="relative mx-auto max-w-7xl px-4 pt-20 pb-24 sm:px-6 sm:pt-28 sm:pb-32 lg:px-8">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-amber-500/35 bg-[#18181b]/80 px-3.5 py-1.5 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#ea580c]" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
                DDC · Delegación de la Construcción · QA/QC
              </span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-white sm:text-6xl lg:text-[3.85rem] lg:leading-[1.06]">
              Control de calidad en construcción con{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f59e0b] via-[#ea580c] to-amber-300">
                trazabilidad inmutable
              </span>
              .
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              Diseñado para ingenieros residentes, supervisores QA/QC y laboratorios de materiales.
              Conecta inspecciones en campo, ensayos de concreto hidráulico y terracerías, reportes
              de no conformidad (RNC) y certificados sellados con SHA-256 y QR en un solo sistema.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <Link
                href="/dashboard"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#ea580c] px-6 text-sm font-semibold text-white shadow-[0_12px_32px_-10px_rgba(234,88,12,0.85)] transition-colors hover:bg-[#c2410c]"
              >
                <span>Ir al Sistema</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/plataforma"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-amber-400/50 hover:bg-white/10"
              >
                <span>Explorar Plataforma</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/verify"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 text-sm font-semibold text-amber-300 transition-colors hover:text-amber-200"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>Verificar Certificado QR</span>
              </Link>
            </div>
          </div>

          {/* Technical spec strip (factual system capabilities, zero fake counters) */}
          <div className="mt-16 grid grid-cols-1 gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#18181b]/75 p-4 backdrop-blur-sm">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-400">
                Concreto Hidráulico
              </p>
              <p className="mt-1 font-display text-lg font-bold text-white">
                f&apos;c = P / A · 7 / 14 / 28 días
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Conversión automática kN a kg/cm² y MPa con verificación por edad de rotura.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181b]/75 p-4 backdrop-blur-sm">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-400">
                Terracerías y Suelos
              </p>
              <p className="mt-1 font-display text-lg font-bold text-white">
                % GC = (PVS Campo / PVSM) × 100
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Control de compactación relativa y humedad con alerta RNC inmediata.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181b]/75 p-4 backdrop-blur-sm">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-400">
                Dictámenes Inmutables
              </p>
              <p className="mt-1 font-display text-lg font-bold text-white">
                SHA-256 + Verificación QR
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Validación pública sin inicio de sesión en <code className="font-mono">/verify/[code]</code>.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PARAMETRIC STANDARDS ENGINE (MX / US) HIGHLIGHT */}
      <ParametricLandingSection />

      {/* REAL SYSTEM DEPTH SHOWCASE */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#0b0d11] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal clip>
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#ea580c]">
                  INTERFAZ REAL DEL SISTEMA
                </span>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Ergonomía de campo en móvil. Densidad analítica en gabinete.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-zinc-400">
                Capturas directas de la aplicación operativa DDC: navegación inferior táctil en
                obra y consola completa de supervisión en escritorio.
              </p>
            </div>
          </EditorialReveal>

          <div className="mt-12">
            <DeviceDepthShowcase />
          </div>
        </div>
      </section>

      {/* CAPABILITIES OVERVIEW */}
      <section className="border-b border-white/10 bg-[#0f1115] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="max-w-2xl">
              <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
                MÓDULOS INTEGRADOS
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Un flujo continuo del muestreo en obra al certificado sellado.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-zinc-400 sm:text-base">
                Cada módulo comparte el mismo modelo de datos multi-tenant y máquina de estados
                técnica para eliminar recapturas y brechas de auditoría.
              </p>
            </div>
          </EditorialReveal>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <EditorialReveal key={cap.code} delay={idx * 0.06}>
                  <article className="group flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#18181b]/70 p-6 transition-colors hover:border-[#ea580c]/50 hover:bg-[#18181b]">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-zinc-500">
                          MOD · {cap.code}
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-xl font-bold text-white">
                        {cap.title}
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                        {cap.description}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs font-semibold">
                      <Link
                        href={cap.pageHref}
                        className="ddc-dark-focus inline-flex items-center gap-1 text-zinc-300 transition-colors hover:text-white"
                      >
                        <span>Ver detalle</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        href={cap.href}
                        className="ddc-dark-focus inline-flex items-center gap-1 text-amber-400 transition-colors hover:text-amber-300"
                      >
                        <span>Abrir módulo</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </EditorialReveal>
              );
            })}

            {/* Dedicated CTA Card to fill 6-slot balanced grid */}
            <EditorialReveal delay={0.3}>
              <article className="flex h-full flex-col justify-between rounded-2xl border border-[#ea580c]/40 bg-gradient-to-br from-[#ea580c]/20 via-[#18181b] to-[#18181b] p-6">
                <div>
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#ea580c] text-white">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-bold text-white">
                    Verificación Pública Inmediata
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                    Cualquier supervisor, cliente o auditor externo puede comprobar la autenticidad
                    de un dictamen DDC recalculando su huella SHA-256 en línea.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap gap-2.5 pt-4 border-t border-white/10">
                  <Link
                    href="/certificacion"
                    className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#ea580c] px-4 text-xs font-semibold text-white hover:bg-[#c2410c]"
                  >
                    <span>Cómo funciona</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/verify"
                    className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 text-xs font-semibold text-zinc-100 hover:bg-white/10"
                  >
                    <span>Ir al verificador</span>
                  </Link>
                </div>
              </article>
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* ENGINEERING DISCIPLINES PREVIEW */}
      <section className="border-b border-white/10 bg-[#0b0d11] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#ea580c]">
                  RIGOR DE LABORATORIO Y CAMPO
                </span>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Ensayos normalizados con cálculo verificable.
                </h2>
              </div>
              <Link
                href="/ensayos"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-amber-400 hover:text-amber-300"
              >
                <span>Ver metodología de ensayos</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </EditorialReveal>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <EditorialReveal clip>
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]">
                <ParallaxMedia
                  src="/images/lab-concreto.jpg"
                  alt="Prensa hidráulica en laboratorio de ensayos de compresión de concreto"
                  className="aspect-[16/10]"
                  speed={34}
                />
                <div className="p-6">
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-400">
                    Concreto Hidráulico
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">
                    Compresión simple de cilindros (f&apos;c = P / A)
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                    Programación automática de edades de rotura a 7, 14 y 28 días, cálculo de área
                    seccional, conversión kN a kg/cm² y MPa, y evaluación inmediata frente al f&apos;c
                    de proyecto.
                  </p>
                </div>
              </div>
            </EditorialReveal>

            <EditorialReveal clip delay={0.1}>
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]">
                <ParallaxMedia
                  src="/images/campo-terracerias.jpg"
                  alt="Control de compactación de terracerías y suelos en obra civil"
                  className="aspect-[16/10]"
                  speed={34}
                />
                <div className="p-6">
                  <span className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-amber-400">
                    Terracerías y Suelos
                  </span>
                  <h3 className="mt-2 font-display text-2xl font-bold text-white">
                    Grado de compactación (% GC) y control de humedad
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                    Contraste directo entre Peso Volumétrico Seco en campo y PVSM de laboratorio,
                    verificación de tolerancias y apertura trazable de RNC cuando la capa no cumple.
                  </p>
                </div>
              </div>
            </EditorialReveal>
          </div>
        </div>
      </section>

      {/* CONTROLLED SUPPORT HIGHLIGHT */}
      <SupportHighlightSection initialSchedule={initialSchedule} />

      {/* FINAL CTA */}
      <section className="bg-[#0f1115] py-20 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <EditorialReveal>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-amber-400">
              DDC · EN HONOR A DANIEL DUARTE CANO
            </p>
            <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              ¿Listo para operar el control de calidad de tu obra con trazabilidad real?
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Accede directamente al panel operativo del sistema o solicita la configuración de tu
              organización y frentes de trabajo.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link
                href="/contacto"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#ea580c] px-6 text-sm font-semibold text-white hover:bg-[#c2410c]"
              >
                <span>Solicitar Acceso</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/nosotros"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 text-sm font-semibold text-zinc-100 hover:bg-white/10"
              >
                <span>Conoce nuestro propósito</span>
              </Link>
            </div>
          </EditorialReveal>
        </div>
      </section>
    </div>
  );
}
