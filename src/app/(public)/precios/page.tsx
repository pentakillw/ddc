import type { Metadata } from 'next';
import { Layers } from 'lucide-react';
import { getActivePlansServer } from '@/lib/pricing-server';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';
import { PricingClient } from '@/components/public/pricing-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Precios y Planes en MXN | DDC — Delegación de la Construcción',
  description:
    'Planes transparentes en MXN para constructoras, firmas de supervisión y laboratorios de control de calidad con certificados SHA-256 y QR.',
};

export default async function PreciosPage() {
  const [plans, schedule] = await Promise.all([
    getActivePlansServer(),
    getSupportScheduleStatusServer(),
  ]);

  return (
    <div className="bg-[#0f1115] text-zinc-100">
      <section className="border-b border-white/10 bg-[#12151c] py-16">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-amber-300">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Planes Comerciales DDC · MXN</span>
          </div>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Precios claros para obra, supervisión y laboratorio
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-zinc-300">
            Escala el control de calidad de tus proyectos con aislamiento multi-tenant, roles
            personalizados y certificados criptográficos SHA-256 + QR verificables en campo.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <PricingClient plans={plans} scheduleSummary={schedule.scheduleSummary} />
      </div>
    </div>
  );
}
