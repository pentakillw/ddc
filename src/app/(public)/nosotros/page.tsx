import React from 'react';
import type { Metadata } from 'next';
import { ArrowDown, ArrowUpRight, FileText } from 'lucide-react';
import { EditorialReveal } from '@/components/public/motion-primitives';
import { NosotrosAlbum } from '@/components/public/nosotros-album';
import { loadNosotrosAlbumPhotos } from '@/lib/nosotros-album-loader';

export const metadata: Metadata = {
  title: 'Nosotros | DDC — Delegación de la Construcción',
  description:
    'Homenaje y dedicatoria a Daniel Duarte Cano: más de 40 años de rigor en control de calidad en construcción y archivo fotográfico de obras.',
};

const DEDICATION_PDF_HREF = '/docs/04_nosotros_y_dedicatoria_ddc.pdf';

const DEDICATION_STANZAS = [
  [
    'No es solo concreto lo que el tiempo guarda,',
    'ni acero tensado frente al horizonte:',
    'es el pulso firme de quien mide y cuida',
    'cada fundamento antes de que el sol monte.',
  ],
  [
    'Entre tierra abierta, agua contenida',
    'y puentes que vencen la brisa y el mar,',
    'se forja el oficio en la larga distancia,',
    'donde la exactitud aprende a perdurar.',
  ],
  [
    'Cada prueba exacta, cada trazo limpio,',
    'sostiene en silencio lo que ha de quedar:',
    'caminos que enlazan, presas que resguardan,',
    'pistas que despiertan frente a la inmensidad.',
  ],
  [
    'En estas tres letras vive su legado,',
    'testimonio fiel de honor y verdad:',
    'que construir con rigor y conciencia',
    'es dejar en pie la eternidad.',
  ],
];

const TRAJECTORY_TAGS = [
  'LANCO',
  'SICSA',
  'Grupo GLTA / SEDENA',
  'LIAC',
];

const PROJECT_TAGS = [
  'Pista 18–36 (Isla Socorro)',
  'Puente Albatros',
  'Presa Picacho Tlacotepec',
  'CASP Pachuca',
];

export default function NosotrosPage() {
  const albumPhotos = loadNosotrosAlbumPhotos();

  return (
    <div className="bg-[#0f1115] text-zinc-100">
      {/* 1. Encabezado sobrio */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#0b0d11] py-20 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(234,88,12,0.14),transparent_58%),radial-gradient(ellipse_at_bottom_right,rgba(245,158,11,0.07),transparent_55%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
        />

        <div className="relative mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-3">
            <span aria-hidden="true" className="h-px w-8 bg-[#ea580c]" />
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              HOMENAJE · DDC
            </span>
          </div>

          <h1 className="mt-6 max-w-4xl font-serif text-4xl font-normal leading-[1.14] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
            Delegación de la Construcción —{' '}
            <span className="italic text-amber-200/95">en honor a Daniel Duarte Cano.</span>
          </h1>

          <p className="mt-6 max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
            Más de cuarenta años de rigor en control de calidad, medición exacta y respeto por cada
            estructura que sostiene al país.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <a
              href="#dedicatoria"
              className="ddc-dark-focus inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#ea580c] px-5 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(234,88,12,0.75)] transition-colors hover:bg-[#c2410c]"
            >
              <span>Leer dedicatoria</span>
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </a>

            <a
              href={DEDICATION_PDF_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="ddc-dark-focus inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-amber-500/35 bg-[#18181b]/90 px-5 text-sm font-semibold text-amber-100 transition-colors hover:border-amber-400/70 hover:bg-[#18181b]"
            >
              <FileText className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Ver Dedicatoria en PDF</span>
              <ArrowUpRight className="h-4 w-4 text-amber-400/80" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* 2. Dedicatoria en verso */}
      <section
        id="dedicatoria"
        aria-labelledby="dedicatoria-heading"
        className="border-b border-white/10 bg-[#0f1115] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]/85 shadow-[0_32px_90px_-32px_rgba(0,0,0,0.9)]">
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#ea580c] via-[#f59e0b] to-[#ea580c]/60"
              />

              <div className="p-7 pl-8 sm:p-12 sm:pl-14 lg:p-14 lg:pl-16">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="h-px w-6 bg-[#ea580c]" />
                    <h2
                      id="dedicatoria-heading"
                      className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-400"
                    >
                      DEDICATORIA
                    </h2>
                  </div>
                  <span
                    aria-hidden="true"
                    className="hidden font-serif text-4xl leading-none text-amber-500/35 sm:inline"
                  >
                    “
                  </span>
                </div>

                <blockquote className="mt-9 space-y-7 border-l border-amber-500/20 pl-5 sm:pl-8">
                  {DEDICATION_STANZAS.map((stanza, stanzaIdx) => (
                    <p
                      key={stanzaIdx}
                      className="font-serif text-lg italic leading-[1.9] text-zinc-100 sm:text-xl lg:text-[1.3rem]"
                    >
                      {stanza.map((line, lineIdx) => (
                        <React.Fragment key={lineIdx}>
                          <span
                            className={
                              lineIdx % 2 === 1 ? 'inline-block sm:pl-4' : 'inline-block'
                            }
                          >
                            {line}
                          </span>
                          {lineIdx < stanza.length - 1 && <br />}
                        </React.Fragment>
                      ))}
                    </p>
                  ))}
                </blockquote>

                <div className="mt-10 flex flex-col gap-5 border-t border-white/10 pt-8 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <div
                      aria-hidden="true"
                      className="mb-3 h-px w-16 bg-gradient-to-r from-[#ea580c] to-[#f59e0b]"
                    />
                    <p className="font-serif text-base font-semibold text-amber-100 sm:text-lg">
                      Con respeto, orgullo y admiración eterna — DDC
                    </p>
                  </div>

                  <a
                    href={DEDICATION_PDF_HREF}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ddc-dark-focus inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-[#0f1115]/90 px-4 py-2.5 text-sm font-semibold text-amber-100 transition-colors hover:border-amber-400 hover:bg-[#0f1115]"
                  >
                    <FileText className="h-4 w-4 text-amber-400" aria-hidden="true" />
                    <span>Ver Dedicatoria en PDF</span>
                    <ArrowUpRight className="h-4 w-4 text-amber-400/80" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>
          </EditorialReveal>
        </div>
      </section>

      {/* 3. Álbum fotográfico de trayectoria y obras */}
      <section
        aria-labelledby="album-heading"
        className="bg-[#0b0d11] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal>
            <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
              ARCHIVO FOTOGRÁFICO
            </span>
            <h2
              id="album-heading"
              className="mt-3 font-serif text-3xl font-normal tracking-tight text-white sm:text-4xl"
            >
              Trayectoria y obras en imágenes.
            </h2>

            {/* Discrete trajectory & emblematic project tags (no long paragraphs) */}
            <div className="mt-6 space-y-3 border-y border-white/10 py-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  Trayectoria:
                </span>
                {TRAJECTORY_TAGS.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-white/10 bg-[#18181b]/90 px-3 py-1 text-xs font-medium text-zinc-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-400">
                  Obras:
                </span>
                {PROJECT_TAGS.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </EditorialReveal>

          <NosotrosAlbum photos={albumPhotos} />
        </div>
      </section>
    </div>
  );
}
