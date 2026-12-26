'use client';

import React from 'react';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Clock,
  CreditCard,
  Crown,
  FileBadge2,
  HeartPulse,
  Mail,
  Megaphone,
  MessageSquare,
  ReceiptText,
  RotateCcw,
  Scale,
  TicketPercent,
  Users,
} from 'lucide-react';
import type { AdminSection, OverviewMetrics } from '../admin-types';

interface OverviewSectionProps {
  metrics: OverviewMetrics;
  scheduleSummary: string;
  scheduleIsOpen: boolean;
  onNavigate: (section: AdminSection) => void;
}

function formatMxn(amount: number) {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function OverviewSection({
  metrics,
  scheduleSummary,
  scheduleIsOpen,
  onNavigate,
}: OverviewSectionProps) {
  const KPI_CARDS = [
    {
      label: 'Clientes / Tenants',
      value: String(metrics.tenantsCount),
      sub: `${metrics.suspendedTenantsCount} suspendidos · ${metrics.projectsCount} obras`,
      icon: Building2,
      accent: 'text-orange-600 bg-orange-50 border-orange-200',
      target: 'tenants' as AdminSection,
    },
    {
      label: 'Miembros Fundadores',
      value: String(metrics.foundersCount),
      sub: `${metrics.founderOrgsCount} orgs · ${metrics.founderUsersCount} usuarios ilimitados`,
      icon: Crown,
      accent: 'text-amber-600 bg-amber-50 border-amber-200',
      target: 'users' as AdminSection,
    },
    {
      label: 'Ingresos Facturados',
      value: formatMxn(metrics.paidRevenueMxn),
      sub: `${metrics.activeSubsCount} suscripciones · ${metrics.pendingInvoicesCount} facturas pendientes`,
      icon: ReceiptText,
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-200',
      target: 'billing' as AdminSection,
    },
    {
      label: 'Tickets de Soporte',
      value: String(metrics.openTicketsCount),
      sub: `${metrics.errorTicketsCount} con error reportado · ${metrics.leadsCount} prospectos`,
      icon: MessageSquare,
      accent: 'text-blue-600 bg-blue-50 border-blue-200',
      target: 'support' as AdminSection,
    },
    {
      label: 'Cupones y Reembolsos',
      value: `${metrics.activeCouponsCount} / ${metrics.pendingRefundsCount}`,
      sub: 'cupones activos / reembolsos pendientes',
      icon: TicketPercent,
      accent: 'text-purple-600 bg-purple-50 border-purple-200',
      target: 'coupons' as AdminSection,
    },
    {
      label: 'Comunicaciones y Banners',
      value: `${metrics.emailsSentCount} / ${metrics.activeBannersCount}`,
      sub: 'correos registrados / banners activos',
      icon: Megaphone,
      accent: 'text-rose-600 bg-rose-50 border-rose-200',
      target: 'banners' as AdminSection,
    },
    {
      label: 'Usuarios Globales',
      value: String(metrics.usersCount),
      sub: 'perfiles registrados en la plataforma',
      icon: Users,
      accent: 'text-zinc-700 bg-zinc-100 border-zinc-200',
      target: 'users' as AdminSection,
    },
    {
      label: 'Certificados SHA-256',
      value: String(metrics.certsCount),
      sub: `${metrics.auditLogsCount} eventos de auditoría /admin`,
      icon: FileBadge2,
      accent: 'text-teal-600 bg-teal-50 border-teal-200',
      target: 'system' as AdminSection,
    },
  ];

  const QUICK_ACTIONS: Array<{
    title: string;
    desc: string;
    section: AdminSection;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      title: 'Pipeline CRM de Ventas',
      desc: 'Embudo Kanban de oportunidades, pronóstico MXN y conversión 1-clic a cliente.',
      section: 'crm_pipeline',
      icon: Briefcase,
    },
    {
      title: 'Salud y Onboarding CSM',
      desc: 'Health Score automático (0-100), checklist de adopción, NPS y datos CFDI 4.0.',
      section: 'csm_accounts',
      icon: HeartPulse,
    },
    {
      title: 'Configurar Miembros Fundadores',
      desc: 'Otorga acceso ilimitado sin restricciones de suscripción a organizaciones o usuarios.',
      section: 'users',
      icon: Crown,
    },
    {
      title: 'Crear Cupones de Descuento',
      desc: 'Genera códigos por porcentaje o monto fijo MXN y aplícalos a clientes.',
      section: 'coupons',
      icon: TicketPercent,
    },
    {
      title: 'Gestionar Facturación y Reembolsos',
      desc: 'Controla facturas CFDI, pagos manuales y solicitudes de reembolso.',
      section: 'refunds',
      icon: RotateCcw,
    },
    {
      title: 'Enviar Correos desde Soporte',
      desc: 'Envía comunicados transaccionales con plantilla DDC y consulta la bitácora.',
      section: 'emails',
      icon: Mail,
    },
    {
      title: 'Horarios y Días de Soporte',
      desc: 'Configura la atención Lunes–Domingo (CDMX) y los mensajes SLA en vivo.',
      section: 'schedule',
      icon: Clock,
    },
    {
      title: 'Banners de Aviso Superior',
      desc: 'Publica avisos importantes arriba del sitio público o del workspace.',
      section: 'banners',
      icon: Megaphone,
    },
    {
      title: 'Políticas y Aviso de Privacidad',
      desc: 'Edita versiones, fechas de vigencia y contenido legal publicado.',
      section: 'legal',
      icon: Scale,
    },
    {
      title: 'Suscripciones y Planes',
      desc: 'Ajusta estados, ciclos de cobro y vigencias de cada organización.',
      section: 'billing',
      icon: CreditCard,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Support Schedule Status Banner */}
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`mt-1 h-3 w-3 shrink-0 rounded-full ${
              scheduleIsOpen ? 'bg-emerald-500' : 'bg-amber-500'
            }`}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold text-zinc-900">
              Soporte DDC: {scheduleIsOpen ? 'En línea ahora' : 'Fuera de horario laboral'}
            </p>
            <p className="text-xs text-zinc-600">{scheduleSummary}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('schedule')}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-zinc-50 px-4 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
        >
          <Clock className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <span>Editar horarios</span>
        </button>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {KPI_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="group rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm transition-all hover:border-orange-300 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  {card.label}
                </p>
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg border ${card.accent}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-zinc-900">{card.value}</p>
              <p className="mt-1 text-xs text-zinc-500">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Quick Control Center Modules */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-500">
          Centro de Control de Plataforma
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {QUICK_ACTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => onNavigate(item.section)}
                className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm transition-all hover:border-orange-400 hover:bg-orange-50/30"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 text-amber-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-zinc-900">{item.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">{item.desc}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-orange-600">
                  Administrar <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
