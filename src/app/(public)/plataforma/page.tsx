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
  Lock,
  Users,
} from 'lucide-react';
import { EditorialReveal } from '@/components/public/motion-primitives';
import { ParametricWorkflowStrip } from '@/components/public/parametric-standards-showcase';

export const metadata: Metadata = {
  title: 'Plataforma Operativa | DDC — Delegación de la Construcción',
  description:
    'Arquitectura operativa de los módulos QA/QC de DDC: Dashboard, Inspecciones en campo, Ensayos de laboratorio, No Conformidades RNC y Certificados SHA-256/QR.',
};

const MODULES = [
  {
    index: '01',
    route: '/dashboard',
    tag: 'SUPERVISIÓN EN TIEMPO REAL',
    title: 'Dashboard de Control de Calidad',
    summary:
      'Consolida el pulso operativo de cada proyecto y frente de obra sin depender de reportes manuales.',
    bullets: [
      'Contadores reales de inspecciones completadas, ensayos ejecutados y RNC abiertos.',
      'Calendario de próximas roturas de especímenes de concreto (7, 14 y 28 días).',
      'Filtros por frente de obra y acceso directo a acciones críticas.',
    ],
    icon: LayoutDashboard,
  },
  {
    index: '02',
    route: '/inspections',
    tag: 'CAMPO Y MUESTREO',
    title: 'Inspecciones y Muestreos',
    summary:
      'Registra levantamientos de concreto hidráulico, terracerías e inspecciones generales con folios únicos y cadena de custodia.',
    bullets: [
      'Captura ergonómica en obra desde teléfono móvil (>= 44px por control táctil).',
      'Transiciones controladas de estado: borrador, muestreado, en laboratorio, revisado y certificado.',
      'Asociación directa con proyecto, frente, ubicación/elemento y responsable.',
    ],
    icon: ClipboardCheck,
  },
  {
    index: '03',
    route: '/tests',
    tag: 'LABORATORIO DE MATERIALES',
    title: 'Ensayos de Laboratorio',
    summary:
      'Motor determinista para ensayos de compresión en concreto y compactación de suelos, eliminando errores aritméticos.',
    bullets: [
      "Concreto: carga en kN, diámetro del cilindro, área seccional, f'c en kg/cm² y MPa, y % respecto al f'c de diseño.",
      'Terracerías: PVS seco en campo contra PVSM de laboratorio para obtener % GC y dictamen automático.',
      'Disparo automático de No Conformidad (RNC) cuando un ensayo resulta fuera de especificación.',
    ],
    icon: FlaskConical,
  },
  {
    index: '04',
    route: '/rnc',
    tag: 'GESTIÓN CORRECTIVA',
    title: 'Reportes de No Conformidad (RNC)',
    summary:
      'Ciclo formal para atender desviaciones técnicas antes de liberar elementos estructurales o capas de terracería.',
    bullets: [
      'Generación automática desde ensayos reprobados o apertura manual en campo.',
      'Clasificación de severidad, asignación de responsable y registro de acción correctiva.',
      'Flujo auditable: abierta → en proceso → en revisión → cerrada.',
    ],
    icon: AlertTriangle,
  },
  {
    index: '05',
    route: '/certificates',
    tag: 'INMUTABILIDAD CRIPTOGRÁFICA',
    title: 'Certificados SHA-256 y QR',
    summary:
      'Emite dictámenes PDF con huella criptográfica SHA-256 y código QR para verificación pública independiente.',
    bullets: [
      'Serialización determinista del payload JSON canónico antes de calcular el hash.',
      'Bloqueo post-emisión: ninguna corrección sobreescribe un certificado emitido; se emite una revisión trazable.',
      'Validación pública abierta en /verify/[code] sin requerir cuenta.',
    ],
    icon: FileBadge2,
  },
];

const WORKFLOW_STATES = [
  { key: 'draft', label: 'Borrador', desc: 'Registro inicial de inspección o muestra.' },
  { key: 'sampled', label: 'Muestreado', desc: 'Levantamiento en obra con folio asignado.' },
  { key: 'in_lab', label: 'En Laboratorio', desc: 'Especímenes en curado o ejecución de ensayos.' },
  { key: 'reviewed', label: 'Revisado QC', desc: 'Dictamen técnico validado por supervisión.' },
  { key: 'certified', label: 'Certificado', desc: 'Sellado inmutable SHA-256 + PDF con QR.' },
];

const ROLES = [
  {
    role: 'Administrador',
    code: 'admin',
    scope: 'Configuración multi-tenant, proyectos, frentes, catálogo de normas y permisos.',
  },
  {
    role: 'Supervisor QA/QC',
    code: 'supervisor_qc',
    scope: 'Revisión técnica, validación de dictámenes, cierre de RNC y emisión de certificados.',
  },
  {
    role: 'Inspector de Campo',
    code: 'inspector',
    scope: 'Registro de inspecciones, muestreos en obra y apertura manual de no conformidades.',
  },
  {
    role: 'Laboratorista',
    code: 'lab_tech',
    scope: 'Captura de roturas de concreto, ensayos de compactación y actualización de resultados.',
  },
  {
    role: 'Cliente / Auditor',
    code: 'client_viewer',
    scope: 'Consulta de solo lectura y verificación pública de certificados emitidos.',
  },
];

export default function PlataformaPage() {
  return (
    <div className="bg-[#0f1115] text-zinc-100">
      {/* Header */}
      <section className="relative border-b border-white/10 bg-[#0b0d11] py-20 sm:py-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#ea580c]">
            ARQUITECTURA OPERATIVA · DDC
          </span>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Cinco módulos conectados bajo una sola máquina de estados QA/QC.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">
            Cada ruta del sistema DDC está diseñada para operar con consistencia de datos, control
            de acceso por rol (RBAC) y trazabilidad auditable desde la primera muestra hasta el
            certificado final.
          </p>
        </div>
      </section>

      {/* Scroll-editorial module stack */}
      <section className="border-b border-white/10 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          {MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <EditorialReveal key={mod.index} delay={idx * 0.04} clip>
                <div className="grid grid-cols-1 gap-8 rounded-2xl border border-white/10 bg-[#18181b]/75 p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
                  <div className="lg:col-span-5">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/10 text-amber-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-400">
                          MÓDULO {mod.index} · {mod.tag}
                        </p>
                        <p className="font-mono text-xs text-zinc-500">{mod.route}</p>
                      </div>
                    </div>

                    <h2 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
                      {mod.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-zinc-400">{mod.summary}</p>

                    <div className="mt-6">
                      <Link
                        href={mod.route}
                        className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#c2410c]"
                      >
                        <span>Abrir {mod.route}</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-7">
                    <ul className="space-y-3 rounded-xl border border-white/10 bg-[#0f1115] p-5">
                      {mod.bullets.map((bullet) => (
                        <li key={bullet} className="flex items-start gap-3 text-sm text-zinc-300">
                          <span
                            aria-hidden="true"
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ea580c]"
                          />
                          <span className="leading-relaxed">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </EditorialReveal>
            );
          })}
        </div>
      </section>

      {/* Configurable Standards Engine Commercial Highlight */}
      <section className="border-b border-white/10 bg-[#12151c] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              MOTOR PARAMÉTRICO · CONFIGURADO POR LA ORGANIZACIÓN
            </span>
            <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold text-white">
              Criterios configurables según la norma de tu obra
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400">
              Define por proyecto las referencias de contrato (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-300">MX</code>,{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-300">US</code> o{' '}
              <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-amber-300">BOTH</code>),
              el sistema de unidades y los umbrales numéricos de aceptación sin alterar certificados ya emitidos.
            </p>
          </EditorialReveal>

          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#18181b] p-5">
              <p className="font-mono text-xs font-bold uppercase text-amber-400">Referencias MX / US</p>
              <h3 className="mt-2 font-display text-lg font-bold text-white">
                Metadatos ligeros y parámetros propios
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Asocia código, año de edición y etiqueta de contrato a cada obra junto con tus
                umbrales de concreto (7, 14, 28 días) y terracerías (% GC y humedad óptima).
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181b] p-5">
              <p className="font-mono text-xs font-bold uppercase text-amber-400">Métrico ↔ Imperial</p>
              <h3 className="mt-2 font-display text-lg font-bold text-white">
                Conversión exacta con redondeo explícito
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Opera indistintamente con <code className="font-mono text-zinc-200">kN, kgf, cm, mm, kg/cm², MPa, g/cm³</code> o{' '}
                <code className="font-mono text-zinc-200">lbf, kip, in, psi, pcf</code> con validación autoritativa en servidor.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#18181b] p-5">
              <p className="font-mono text-xs font-bold uppercase text-amber-400">Snapshot Inmutable</p>
              <h3 className="mt-2 font-display text-lg font-bold text-white">
                Trazabilidad SHA-256 sin recálculo retroactivo
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                Cada ensayo y certificado congela su <code className="font-mono text-zinc-200">rules_snapshot</code> y{' '}
                <code className="font-mono text-zinc-200">computed_values</code>; las desviaciones marcan revisión humana antes de dictaminar.
              </p>
            </div>
          </div>

          <ParametricWorkflowStrip />

          <div className="mt-6 rounded-xl border border-amber-500/25 bg-[#0f1115] px-5 py-4 text-xs leading-relaxed text-zinc-300">
            <strong className="text-amber-300">Aviso de responsabilidad normativa:</strong> DDC
            ejecuta cálculos paramétricos con los criterios definidos por el cliente y no reemplaza
            ni redistribuye normas vigentes.
          </div>
        </div>
      </section>

      {/* State Machine Strip */}
      <section className="border-b border-white/10 bg-[#0b0d11] py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              <Lock className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
              <span>MÁQUINA DE ESTADOS E INMUTABILIDAD</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold text-white">
              Transiciones validadas sin saltos arbitrarios.
            </h2>
          </EditorialReveal>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {WORKFLOW_STATES.map((state, idx) => (
              <EditorialReveal key={state.key} delay={idx * 0.05}>
                <div className="h-full rounded-xl border border-white/10 bg-[#18181b] p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#ea580c]">
                      0{idx + 1}
                    </span>
                    <code className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                      {state.key}
                    </code>
                  </div>
                  <h3 className="mt-3 font-display text-lg font-bold text-white">{state.label}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{state.desc}</p>
                </div>
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {/* RBAC Matrix */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
                  <Users className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
                  <span>CONTROL DE ACCESO MULTI-TENANT</span>
                </div>
                <h2 className="mt-3 font-display text-3xl font-bold text-white">
                  Roles definidos para obra, laboratorio y supervisión.
                </h2>
              </div>
              <Link
                href="/contacto"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-amber-400 hover:text-amber-300"
              >
                <span>Solicitar alta de organización</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </EditorialReveal>

          <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]">
            <div className="divide-y divide-white/10">
              {ROLES.map((item) => (
                <div
                  key={item.code}
                  className="grid grid-cols-1 gap-2 px-6 py-4 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-4">
                    <span className="font-display text-base font-bold text-white">{item.role}</span>
                    <code className="ml-2 rounded bg-white/5 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                      {item.code}
                    </code>
                  </div>
                  <p className="text-sm text-zinc-400 sm:col-span-8">{item.scope}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
