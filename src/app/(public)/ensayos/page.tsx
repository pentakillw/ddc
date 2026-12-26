import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  Layers,
} from 'lucide-react';
import { EditorialReveal, ParallaxMedia } from '@/components/public/motion-primitives';
import { ParametricWorkflowStrip } from '@/components/public/parametric-standards-showcase';

export const metadata: Metadata = {
  title: 'Ensayos de Concreto y Terracerías | DDC — Delegación de la Construcción',
  description:
    "Metodología técnica implementada en DDC para ensayos de compresión en concreto hidráulico (f'c = P / A) y compactación de terracerías (% GC).",
};

const CONCRETE_AGES = [
  { age: '7 días', pct: '≥ 70%', note: 'Control temprano de evolución de resistencia.' },
  { age: '14 días', pct: '≥ 85%', note: 'Verificación intermedia previa a descimbrado.' },
  { age: '28 días', pct: '≥ 100%', note: "Resistencia de proyecto (f'c) para aceptación." },
];

const SAMPLING_CYCLE = [
  {
    step: '01',
    title: 'Muestreo en Obra',
    detail:
      'Registro de folio, frente de obra, elemento estructural o tramo de terracería, fecha y responsable de campo.',
  },
  {
    step: '02',
    title: 'Programación de Especímenes',
    detail:
      'Para concreto hidráulico, DDC programa automáticamente las fechas de rotura a 7, 14 y 28 días desde la fecha de muestreo.',
  },
  {
    step: '03',
    title: 'Ejecución y Cálculo en Laboratorio',
    detail:
      'Captura de carga máxima (kN) o PVS seco de campo; el motor ejecuta las fórmulas normalizadas sin intervención manual.',
  },
  {
    step: '04',
    title: 'Dictamen y Disparador RNC',
    detail:
      'Si el resultado incumple la especificación, el sistema habilita y vincula una No Conformidad (RNC) para acción correctiva.',
  },
];

export default function EnsayosPage() {
  return (
    <div className="bg-[#0f1115] text-zinc-100">
      {/* Header */}
      <section className="border-b border-white/10 bg-[#0b0d11] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#ea580c]">
            INGENIERÍA DE MATERIALES · CAMPO Y LABORATORIO
          </span>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Concreto hidráulico y terracerías con cálculo determinista.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">
            DDC estandariza la captura, conversión de unidades y evaluación contra especificaciones
            de proyecto para las dos líneas críticas de control de calidad en obra civil.
          </p>
        </div>
      </section>

      {/* CONCRETE SECTION */}
      <section className="border-b border-white/10 py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <EditorialReveal clip className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]">
              <ParallaxMedia
                src="/images/lab-concreto.jpg"
                alt="Ensayo de compresión simple de cilindro de concreto en prensa hidráulica"
                className="aspect-[16/11]"
                speed={36}
              />
            </div>
          </EditorialReveal>

          <EditorialReveal className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-xs font-semibold text-amber-300">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CONCRETO HIDRÁULICO</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-bold text-white">
              Resistencia a la compresión simple
            </h2>

            <div className="mt-5 rounded-xl border border-[#ea580c]/35 bg-[#18181b] p-5 font-mono">
              <p className="text-xs uppercase tracking-wider text-zinc-400">
                Fórmula implementada en motor DDC
              </p>
              <p className="mt-2 text-2xl font-bold text-amber-300">f&apos;c = P / A</p>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                P (kgf) = Carga (kN) × 101.971621 · A (cm²) = π × (d / 2)² · Conversión directa a
                kg/cm² y MPa (× 0.0980665).
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {CONCRETE_AGES.map((item) => (
                <div
                  key={item.age}
                  className="rounded-xl border border-white/10 bg-[#18181b]/70 p-4"
                >
                  <p className="font-mono text-xs text-zinc-400">{item.age}</p>
                  <p className="mt-1 font-display text-xl font-bold text-white">{item.pct}</p>
                  <p className="mt-1 text-xs text-zinc-400">{item.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-6">
              <Link
                href="/tests"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-5 text-sm font-semibold text-white hover:bg-[#c2410c]"
              >
                <span>Abrir módulo de ensayos</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* SOIL / EARTHWORKS SECTION */}
      <section className="border-b border-white/10 bg-[#0b0d11] py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <EditorialReveal className="order-2 lg:order-1 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-xs font-semibold text-amber-300">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>TERRACERÍAS Y COMPACTACIÓN</span>
            </div>

            <h2 className="mt-4 font-display text-3xl font-bold text-white">
              Control de densidad en campo y grado de compactación
            </h2>

            <div className="mt-5 rounded-xl border border-amber-500/35 bg-[#18181b] p-5 font-mono">
              <p className="text-xs uppercase tracking-wider text-zinc-400">
                Relación de compactación relativa
              </p>
              <p className="mt-2 text-xl font-bold text-amber-300 sm:text-2xl">
                % GC = (PVS Seco Campo / PVSM Lab) × 100
              </p>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Evaluación automática contra el porcentaje mínimo especificado por capa (p. ej. 95%
                o 98% Proctor) y seguimiento de contenido de agua.
              </p>
            </div>

            <ul className="mt-6 space-y-3 text-sm text-zinc-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <span>Registro georreferenciado por tramo, capa, cadenamiento y frente de obra.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ea580c]" aria-hidden="true" />
                <span>
                  Detección inmediata de capas fuera de tolerancia con vínculo directo a RNC para
                  recompactación y re-ensayo.
                </span>
              </li>
            </ul>
          </EditorialReveal>

          <EditorialReveal clip className="order-1 lg:order-2 lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]">
              <ParallaxMedia
                src="/images/campo-terracerias.jpg"
                alt="Control de compactación de terracerías en obra civil"
                className="aspect-[16/11]"
                speed={36}
              />
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* CONFIGURABLE CRITERIA SECTION */}
      <section className="border-b border-white/10 bg-[#12151c] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              CRITERIOS CONFIGURADOS POR LA ORGANIZACIÓN
            </span>
            <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold text-white">
              Criterios configurables según la norma de tu obra
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
              Cada obra hereda su referencia de contrato (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-300">MX</code>,{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-300">US</code> o{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-300">BOTH</code>),
              conversión automática entre unidades métricas e imperiales y congelación de snapshot inmutable al guardar y certificar.
            </p>
          </EditorialReveal>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#18181b] p-5">
              <p className="font-mono text-xs font-bold uppercase text-amber-400">Compatibilidad MX / US</p>
              <p className="mt-2 text-sm font-semibold text-white">Metadatos de referencia por obra</p>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Registra el código de referencia, año de edición y parámetros numéricos definidos por
                tu contrato de obra, siempre etiquetados como Configurado por la organización.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181b] p-5">
              <p className="font-mono text-xs font-bold uppercase text-amber-400">Unidades Métricas e Imperiales</p>
              <p className="mt-2 text-sm font-semibold text-white">Conversión determinista en vivo</p>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Soporte nativo para kN, kgf, cm, mm, kg/cm², MPa, g/cm³ y lbf, kip, in, psi, pcf con
                verificación autoritativa en servidor antes de persistir.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181b] p-5">
              <p className="font-mono text-xs font-bold uppercase text-amber-400">Seguridad Operativa</p>
              <p className="mt-2 text-sm font-semibold text-white">Revisión humana sin automatización ciega</p>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                Las desviaciones de umbral o inconsistencias geométricas activan revisión humana y
                sugieren RNC, sin rechazar ni cerrar estructuras sin un rol autorizado.
              </p>
            </div>
          </div>

          <ParametricWorkflowStrip />

          <div className="mt-6 rounded-xl border border-amber-500/25 bg-[#0f1115] px-5 py-4 text-xs leading-relaxed text-zinc-300">
            <strong className="text-amber-300">Aviso normativo:</strong> DDC ejecuta cálculos
            paramétricos con los criterios definidos por el cliente y no reemplaza ni redistribuye
            normas vigentes.
          </div>
        </div>
      </section>

      {/* SAMPLING CYCLE */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              CICLO DE CONTROL
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-white">
              Del muestreo en obra al dictamen certificado.
            </h2>
          </EditorialReveal>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {SAMPLING_CYCLE.map((item, idx) => (
              <EditorialReveal key={item.step} delay={idx * 0.06}>
                <div className="h-full rounded-2xl border border-white/10 bg-[#18181b]/75 p-6">
                  <span className="font-mono text-xs font-bold text-[#ea580c]">
                    ETAPA {item.step}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">{item.detail}</p>
                </div>
              </EditorialReveal>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#18181b] p-6">
            <div>
              <p className="font-display text-lg font-bold text-white">
                ¿Cómo se protegen los resultados una vez aprobados?
              </p>
              <p className="mt-1 text-sm text-zinc-400">
                Conoce el sellado criptográfico SHA-256 y la verificación pública por QR.
              </p>
            </div>
            <Link
              href="/certificacion"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-5 text-sm font-semibold text-white hover:bg-[#c2410c]"
            >
              <span>Ver Certificación SHA-256</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
