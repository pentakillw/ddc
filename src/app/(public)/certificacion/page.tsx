import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowUpRight,
  FileCode2,
  GitBranch,
  Hash,
  Lock,
  QrCode,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { EditorialReveal } from '@/components/public/motion-primitives';

export const metadata: Metadata = {
  title: 'Certificación SHA-256 y QR | DDC — Delegación de la Construcción',
  description:
    'Trazabilidad inmutable en certificados de control de calidad DDC: payload JSON canónico, hash criptográfico SHA-256, sellado de dictámenes y verificación pública en /verify/[code].',
};

const SEAL_STEPS = [
  {
    num: '01',
    title: 'Payload JSON Canónico',
    description:
      'Al emitir un certificado, DDC ordena recursivamente todas las claves del dictamen (organización, obra, frente, folio, resultados de ensayo, veredicto, emisor y fecha ISO) para obtener una representación determinista.',
    icon: FileCode2,
  },
  {
    num: '02',
    title: 'Cálculo de Huella SHA-256',
    description:
      'El payload canónico se procesa con SHA-256 para producir una huella hexadecimal de 64 caracteres. Cualquier modificación de un solo dígito invalida el hash.',
    icon: Hash,
  },
  {
    num: '03',
    title: 'PDF Sellado con Código QR',
    description:
      'El documento A4 emitido incluye el resumen técnico, el código de verificación DDC-CERT-YYYYMMDD-XXXXXXXX, la huella SHA-256 y un código QR directo a /verify/[code].',
    icon: QrCode,
  },
  {
    num: '04',
    title: 'Inmutabilidad y Revisiones Trazables',
    description:
      'Un dictamen emitido no se sobrescribe. Si se requiere una corrección posterior, se genera una nueva versión vinculada al certificado padre (parent_certificate_id) manteniendo el historial íntegro.',
    icon: GitBranch,
  },
];

export default function CertificacionPage() {
  return (
    <div className="bg-[#0f1115] text-zinc-100">
      {/* Header */}
      <section className="border-b border-white/10 bg-[#0b0d11] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#ea580c]">
            TRAZABILIDAD INMUTABLE · INTEGRIDAD CRIPTOGRÁFICA
          </span>
          <h1 className="mt-4 max-w-4xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Dictámenes verificables matemáticamente, sin depender de PDFs editables.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">
            Cada certificado emitido en DDC se sella con un hash SHA-256 calculado sobre su
            payload JSON canónico y puede auditarse públicamente escaneando su código QR.
          </p>
        </div>
      </section>

      {/* Quick Direct Verifier Box */}
      <section className="border-b border-white/10 bg-[#0f1115] py-14">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="rounded-2xl border border-[#ea580c]/40 bg-gradient-to-br from-[#18181b] to-[#12141a] p-6 sm:p-8 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-6 w-6 text-amber-400" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-white sm:text-2xl">
                    Acceso directo al verificador público
                  </h2>
                </div>
                <code className="rounded bg-white/5 px-2.5 py-1 font-mono text-xs text-amber-300">
                  /verify/[code]
                </code>
              </div>

              <p className="mt-2.5 text-sm text-zinc-400">
                Ingresa el código impreso en el certificado PDF DDC para recalcular su huella
                SHA-256 en tiempo constante y comprobar si el documento es auténtico y vigente.
              </p>

              <form
                action={async (formData: FormData) => {
                  'use server';
                  const nextCode = String(formData.get('code') ?? '').trim();
                  const { redirect } = await import('next/navigation');
                  if (nextCode) {
                    redirect(`/verify/${encodeURIComponent(nextCode)}`);
                  }
                  redirect('/verify/consulta');
                }}
                className="mt-5 flex flex-col gap-3 sm:flex-row"
              >
                <label htmlFor="cert-verify-code" className="sr-only">
                  Código de verificación del certificado DDC
                </label>
                <input
                  id="cert-verify-code"
                  name="code"
                  type="text"
                  placeholder="Ej. DDC-CERT-YYYYMMDD-XXXXXXXX"
                  className="ddc-dark-focus min-h-[48px] flex-1 rounded-xl border border-white/15 bg-[#0b0d11] px-4 font-mono text-sm text-white placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  className="ddc-dark-focus inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-6 text-sm font-semibold text-white hover:bg-[#c2410c]"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Verificar Certificado</span>
                </button>
              </form>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* 4-Step Cryptographic Architecture */}
      <section className="border-b border-white/10 py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              ARQUITECTURA DE SELLADO
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-white">
              Cómo garantiza DDC la integridad de cada dictamen.
            </h2>
          </EditorialReveal>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {SEAL_STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <EditorialReveal key={step.num} delay={idx * 0.06}>
                  <article className="h-full rounded-2xl border border-white/10 bg-[#18181b]/75 p-6">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-mono text-xs font-bold text-[#ea580c]">
                        PASO {step.num}
                      </span>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-bold text-white">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                      {step.description}
                    </p>
                  </article>
                </EditorialReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Canonical Payload Anatomy */}
      <section className="bg-[#0b0d11] py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <EditorialReveal className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
              <Lock className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
              <span>ESTRUCTURA CANÓNICA</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold text-white">
              Qué campos quedan sellados en el hash SHA-256.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">
              El verificador público compara en tiempo constante (<code className="font-mono">timingSafeEqual</code>)
              el digest almacenado contra el recálculo en vivo del payload canónico. Si existe
              discrepancia o revocación, el resultado se marca inmediatamente como inválido.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/certificates"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#ea580c] px-5 text-sm font-semibold text-white hover:bg-[#c2410c]"
              >
                <span>Ir a Emisión de Certificados</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/verify"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-5 text-sm font-semibold text-zinc-100 hover:bg-white/10"
              >
                <span>Abrir Verificador Público</span>
              </Link>
            </div>
          </EditorialReveal>

          <EditorialReveal className="lg:col-span-7">
            <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0f1115] p-6 font-mono text-xs leading-relaxed text-zinc-300">
{`{
  "certificate_code": "DDC-CERT-YYYYMMDD-XXXXXXXX",
  "folio": "<folio_unico_de_muestra>",
  "front_name": "<frente_de_obra>",
  "issued_at": "<timestamp_iso_8601_utc>",
  "issued_by_name": "<supervisor_qc_autorizado>",
  "organization_id": "<uuid_organizacion>",
  "parent_certificate_id": null,
  "project_id": "<uuid_proyecto>",
  "results": [ /* resultados normalizados del ensayo */ ],
  "sample_type": "concrete | soil | general",
  "verdict": "approved | approved_with_observations | rejected",
  "version": 1
}`}
            </pre>
          </EditorialReveal>
        </div>
      </section>
    </div>
  );
}
