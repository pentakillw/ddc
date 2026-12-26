import React from 'react';
import type { Metadata } from 'next';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { ContactForm } from '@/components/public/contact-form';
import { EditorialReveal } from '@/components/public/motion-primitives';
import { SupportHighlightSection } from '@/components/public/support-highlight-section';
import { getPublicSiteConfig } from '@/lib/public-site-config';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contacto y Solicitud de Acceso | DDC — Delegación de la Construcción',
  description:
    'Solicita acceso al sistema DDC — Delegación de la Construcción para tu constructora, supervisión de obra o laboratorio de materiales.',
};

export default async function ContactoPage({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string }>;
}) {
  const [params, initialSchedule] = await Promise.all([
    searchParams,
    getSupportScheduleStatusServer(),
  ]);
  const site = getPublicSiteConfig();
  const telHref = `tel:${site.contactPhone.replace(/[^+\d]/g, '')}`;

  return (
    <div className="bg-[#0f1115] text-zinc-100">
      {/* Header */}
      <section className="border-b border-white/10 bg-[#0b0d11] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-[#ea580c]">
            CONTACTO · ALTA DE ORGANIZACIONES
          </span>
          <h1 className="mt-4 max-w-3xl font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Hablemos sobre el control de calidad de tu obra.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-400">
            Solicita acceso al entorno multi-tenant de DDC o coordina la configuración de proyectos,
            frentes de obra y roles para tu equipo de supervisión y laboratorio.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <EditorialReveal className="lg:col-span-7">
            <ContactForm initialPlanSlug={params.plan} />
          </EditorialReveal>

          <EditorialReveal delay={0.08} className="space-y-6 lg:col-span-5">
            <div className="rounded-2xl border border-white/10 bg-[#18181b]/75 p-6">
              <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
                CANALES CONFIGURABLES
              </h2>
              <ul className="mt-5 space-y-4 text-sm text-zinc-300">
                <li className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-zinc-500">Correo</p>
                    <a
                      href={`mailto:${site.contactEmail}`}
                      className="ddc-dark-focus break-all font-medium text-white hover:text-amber-300"
                    >
                      {site.contactEmail}
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-zinc-500">Teléfono</p>
                    <a
                      href={telHref}
                      className="ddc-dark-focus font-medium text-white hover:text-amber-300"
                    >
                      {site.contactPhone}
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-zinc-500">Cobertura</p>
                    <p className="font-medium text-white">{site.officeLocation}</p>
                  </div>
                </li>
              </ul>
            </div>

            <SupportHighlightSection initialSchedule={initialSchedule} compact />

            <div
              id="privacidad"
              className="rounded-2xl border border-white/10 bg-[#18181b]/75 p-6"
            >
              <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-amber-400">
                <ShieldCheck className="h-4 w-4 text-[#ea580c]" aria-hidden="true" />
                <span>AVISO DE PRIVACIDAD</span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                Los datos proporcionados en este formulario se utilizan exclusivamente para atender
                tu solicitud de acceso, soporte técnico o evaluación de DDC — Delegación de la
                Construcción. No comercializamos ni compartimos tu información con terceros.
              </p>
            </div>
          </EditorialReveal>
        </div>
      </section>
    </div>
  );
}
