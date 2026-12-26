'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  CheckCircle2,
  ClipboardList,
  FileBadge2,
  Globe2,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { EditorialReveal } from './motion-primitives';

const LANDING_PILLARS = [
  {
    code: '01',
    icon: Globe2,
    tag: 'MX · US · BOTH',
    title: 'Referencias MX y US',
    description:
      'Compatible con flujos de NMX/ONNCCE, N-CMT, ASTM, ACI y AASHTO, sin depender de hojas de cálculo sueltas.',
    badges: ['NMX/ONNCCE', 'N-CMT', 'ASTM', 'ACI', 'AASHTO'],
  },
  {
    code: '02',
    icon: Calculator,
    tag: 'MÉTRICO ↔ IMPERIAL',
    title: 'Cálculo automático y conversión',
    description:
      "Convierte entre métrico (kg/cm², MPa, kN, cm) e imperial (psi, lbf, in) evaluando f'c = P/A y grado de compactación al momento.",
    badges: ['kg/cm² · MPa · kN', 'psi · lbf · in', 'Redondeo explícito'],
  },
  {
    code: '03',
    icon: ShieldCheck,
    tag: 'TRAZABILIDAD INMUTABLE',
    title: 'Snapshot inmutable + revisión humana',
    description:
      'Si un resultado cae fuera de tolerancia se marca para revisión técnica/RNC, y al emitir el certificado el cálculo queda congelado con SHA-256 y QR.',
    badges: ['Revisión humana', 'Alerta RNC', 'SHA-256 + QR'],
  },
] as const;

export function ParametricLandingSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const gridY = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  const glowY = useTransform(scrollYProgress, [0, 1], ['14%', '-14%']);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="parametric-engine-heading"
      className="relative overflow-hidden border-b border-white/10 bg-[#0b0d11] py-20 sm:py-28"
    >
      {/* Subtle architectural parallax layers */}
      <motion.div
        aria-hidden="true"
        style={prefersReduced ? undefined : { y: gridY }}
        className="pointer-events-none absolute -inset-y-12 inset-x-0 opacity-[0.06] will-change-transform"
      >
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
      </motion.div>

      <motion.div
        aria-hidden="true"
        style={prefersReduced ? undefined : { y: glowY }}
        className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-[#ea580c]/15 blur-[110px] will-change-transform"
      />
      <motion.div
        aria-hidden="true"
        style={prefersReduced ? undefined : { y: gridY }}
        className="pointer-events-none absolute -bottom-24 left-0 h-80 w-80 rounded-full bg-[#f59e0b]/10 blur-[100px] will-change-transform"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <EditorialReveal clip>
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/35 bg-[#18181b]/90 px-3.5 py-1.5">
              <Scale className="h-3.5 w-3.5 text-[#f59e0b]" aria-hidden="true" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
                MOTOR PARAMÉTRICO · MÉXICO Y ESTADOS UNIDOS
              </span>
            </div>

            <h2
              id="parametric-engine-heading"
              className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]"
            >
              Configura la norma de tu obra. Calcula con exactitud en{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f59e0b] via-[#ea580c] to-amber-300">
                México y EE. UU.
              </span>
            </h2>

            <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
              Define tus referencias normativas y criterios de aceptación en sistema métrico o
              imperial. DDC ejecuta los cálculos al instante y congela cada resultado en un
              certificado SHA-256 + QR.
            </p>
          </div>
        </EditorialReveal>

        {/* 3 Pillars Grid (stacked on mobile, 3 columns on desktop) */}
        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {LANDING_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <EditorialReveal key={pillar.code} delay={idx * 0.07}>
                <article className="flex h-full flex-col justify-between rounded-2xl border border-white/10 bg-[#18181b]/85 p-6 backdrop-blur-sm transition-colors hover:border-[#ea580c]/50 hover:bg-[#18181b]">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                        {pillar.tag}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-xl font-bold text-white">
                      {pillar.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-zinc-300">
                      {pillar.description}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-1.5 border-t border-white/10 pt-4">
                    {pillar.badges.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-md border border-white/10 bg-[#0f1115] px-2.5 py-1 font-mono text-[11px] text-amber-300"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </article>
              </EditorialReveal>
            );
          })}
        </div>

        {/* CTAs + Discreet Legal Notice */}
        <EditorialReveal delay={0.18}>
          <div className="mt-10 flex flex-col gap-6 border-t border-white/10 pt-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                href="/ensayos"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-6 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(234,88,12,0.8)] transition-colors hover:bg-[#c2410c]"
              >
                <span>Ver cómo funciona</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/precios"
                className="ddc-dark-focus inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 text-sm font-semibold text-white transition-colors hover:border-amber-400/50 hover:bg-white/10"
              >
                <span>Ver planes</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <p className="max-w-xl text-xs leading-relaxed text-zinc-400">
              DDC no incluye ni redistribuye textos ni tablas oficiales de normas; cada
              organización opera con sus propios parámetros vigentes.
            </p>
          </div>
        </EditorialReveal>
      </div>
    </section>
  );
}

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: Globe2,
    title: 'Región y unidades',
    detail: 'MX métrico / US imperial (o binacional) para tu obra.',
  },
  {
    step: '02',
    icon: ClipboardList,
    title: 'Referencia y edición',
    detail: 'Código y año exigidos por tu contrato de obra.',
  },
  {
    step: '03',
    icon: SlidersHorizontal,
    title: 'Parámetros de obra',
    detail: "f'c, edades, γd,máx, humedad óptima y tolerancias.",
  },
  {
    step: '04',
    icon: FileBadge2,
    title: 'Cálculo + certificado',
    detail: 'Evaluación automática, revisión humana y firma SHA-256 + QR.',
  },
] as const;

const ONBOARDING_CHECKLIST = [
  'Región de operación (MX / US) y sistema de unidades de tu contrato (métrico o imperial).',
  'Código de referencia normativa y año de edición solicitado por supervisión o cliente.',
  "Parámetros numéricos de concreto (f'c de diseño, diámetro nominal y porcentajes por edad 7/14/28 días).",
  'Parámetros de terracerías (% de compactación mínimo, γd,máx Proctor, humedad óptima y tolerancia).',
] as const;

export function ParametricWorkflowStrip() {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'end 55%'],
  });

  const progress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <div ref={containerRef} className="mt-10 space-y-8">
      {/* 4-Step Visual Flow with Scroll-Animated Progress Line */}
      <div className="relative rounded-2xl border border-white/10 bg-[#0f1115] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
            FLUJO DE CONFIGURACIÓN EN 4 PASOS
          </span>
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300">
            Configurado por la organización
          </span>
        </div>

        {/* Desktop horizontal progress track */}
        <div
          aria-hidden="true"
          className="relative mt-7 hidden h-1 w-full overflow-hidden rounded-full bg-white/10 lg:block"
        >
          <motion.div
            style={prefersReduced ? { scaleX: 1 } : { scaleX: progress }}
            className="h-full w-full origin-left bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-amber-300"
          />
        </div>

        {/* Steps Grid (with vertical progress bar on mobile) */}
        <div className="relative mt-6 lg:mt-6">
          <div
            aria-hidden="true"
            className="absolute left-5 top-2 bottom-2 w-0.5 overflow-hidden rounded-full bg-white/10 lg:hidden"
          >
            <motion.div
              style={prefersReduced ? { scaleY: 1 } : { scaleY: progress }}
              className="h-full w-full origin-top bg-gradient-to-b from-[#ea580c] via-[#f59e0b] to-amber-300"
            />
          </div>

          <ol className="grid grid-cols-1 gap-4 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <EditorialReveal key={item.step} delay={idx * 0.06}>
                  <li className="relative pl-12 lg:pl-0">
                    <span
                      aria-hidden="true"
                      className="absolute left-2.5 top-4 flex h-5 w-5 items-center justify-center rounded-full border border-[#ea580c] bg-[#0f1115] font-mono text-[10px] font-bold text-amber-300 lg:hidden"
                    >
                      {idx + 1}
                    </span>
                    <div className="h-full rounded-xl border border-white/10 bg-[#18181b]/90 p-5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-xs font-bold text-[#ea580c]">
                          PASO {item.step}
                        </span>
                      </div>
                      <h3 className="mt-4 font-display text-base font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                </EditorialReveal>
              );
            })}
          </ol>
        </div>
      </div>

      {/* Mini-Checklist: What to have on hand */}
      <div className="rounded-2xl border border-amber-500/25 bg-[#18181b]/85 p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              ¿Qué necesitas tener a la mano para configurar tu proyecto?
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              En menos de 3 minutos dejas tu proyecto listo para que campo y laboratorio hereden los
              criterios automáticamente.
            </p>
          </div>
          <Link
            href="/settings/projects#criterios-proyecto"
            className="ddc-dark-focus inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#ea580c] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#c2410c]"
          >
            <span>Configurar en Proyectos</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ONBOARDING_CHECKLIST.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#0f1115] p-3.5 text-xs leading-relaxed text-zinc-300"
            >
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-400"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
