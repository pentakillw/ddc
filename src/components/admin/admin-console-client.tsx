'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  HeartPulse,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  TicketPercent,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DdcLogo } from '@/components/ui/ddc-logo';
import {
  EMPTY_METRICS,
  type AdminAuditLog,
  type AdminBanner,
  type AdminCoupon,
  type AdminCouponRedemption,
  type AdminEmailLog,
  type AdminEmailProviderStatus,
  type AdminInvoice,
  type AdminLead,
  type AdminLegalDoc,
  type AdminPlatformSettings,
  type AdminProfileInfo,
  type AdminRefund,
  type AdminScheduleWindow,
  type AdminSection,
  type AdminSubscription,
  type AdminSupportTicket,
  type AdminTenant,
  type AdminUserRecord,
  type CrmActivity,
  type CrmDeal,
  type CrmPipelineSummary,
  type CsmAccountRecord,
  type OverviewMetrics,
  type PlatformAdminRecord,
  type ReportedErrorTicket,
} from './admin-types';
import { OverviewSection } from './sections/overview-section';
import { CrmActivitiesSection, CrmPipelineSection } from './sections/crm-pipeline-section';
import { CsmSuccessSection } from './sections/csm-success-section';
import { AdminGuideSection } from './sections/admin-guide-section';
import { TenantsSection, UsersSection } from './sections/tenants-users-section';
import {
  BillingSection,
  CouponsSection,
  RefundsSection,
} from './sections/commercial-section';
import {
  EmailsSection,
  LeadsSection,
  ScheduleSection,
  SupportSection,
} from './sections/support-comms-section';
import {
  BannersSection,
  LegalSection,
  SystemAuditSection,
} from './sections/content-system-section';

interface AdminNavGroup {
  heading: string;
  items: Array<{
    key: AdminSection;
    label: string;
    shortLabel: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeKey?: 'tenants' | 'users' | 'tickets' | 'leads' | 'refunds' | 'banners' | 'deals' | 'tasks';
  }>;
}

const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    heading: 'VISIÓN GENERAL',
    items: [
      {
        key: 'overview',
        label: 'Panel General',
        shortLabel: 'Inicio',
        description: 'Métricas globales en tiempo real, estado de soporte y accesos rápidos.',
        icon: LayoutDashboard,
      },
      {
        key: 'guide',
        label: 'Guía del Operador',
        shortLabel: 'Guía',
        description: 'Manual paso a paso para operar CRM, CSM, Fundadores, Facturación y Soporte.',
        icon: BookOpen,
      },
    ],
  },
  {
    heading: 'CRM Y ÉXITO (CSM)',
    items: [
      {
        key: 'crm_pipeline',
        label: 'Pipeline CRM (Ventas)',
        shortLabel: 'CRM',
        description: 'Embudo comercial Kanban, pronóstico MXN y conversión 1-clic a cliente.',
        icon: Briefcase,
        badgeKey: 'deals',
      },
      {
        key: 'crm_activities',
        label: 'Actividades y Tareas',
        shortLabel: 'Tareas',
        description: 'Llamadas, demos, WhatsApp y recordatorios de seguimiento comercial y CSM.',
        icon: CalendarCheck2,
        badgeKey: 'tasks',
      },
      {
        key: 'csm_accounts',
        label: 'Salud y Onboarding CSM',
        shortLabel: 'CSM',
        description: 'Health Score automático, checklist de onboarding, NPS y datos fiscales CFDI 4.0.',
        icon: HeartPulse,
      },
      {
        key: 'leads',
        label: 'Prospectos y Contacto',
        shortLabel: 'Prospectos',
        description: 'Solicitudes captadas desde /contacto y chat público listas para pasar al CRM.',
        icon: UserPlus,
        badgeKey: 'leads',
      },
    ],
  },
  {
    heading: 'CLIENTES Y ACCESOS',
    items: [
      {
        key: 'tenants',
        label: 'Clientes / Tenants',
        shortLabel: 'Clientes',
        description: 'Alta de organizaciones, suspensión y estatus de Organización Fundadora.',
        icon: Building2,
        badgeKey: 'tenants',
      },
      {
        key: 'users',
        label: 'Usuarios y Fundadores',
        shortLabel: 'Usuarios',
        description: 'Directorio global de cuentas, miembros fundadores sin restricción y equipo /admin.',
        icon: Users,
        badgeKey: 'users',
      },
    ],
  },
  {
    heading: 'COMERCIAL Y FACTURACIÓN',
    items: [
      {
        key: 'billing',
        label: 'Suscripciones y Facturación',
        shortLabel: 'Facturación',
        description: 'Control de suscripciones, planes, vigencias y registro de facturas CFDI.',
        icon: CreditCard,
      },
      {
        key: 'coupons',
        label: 'Cupones y Descuentos',
        shortLabel: 'Cupones',
        description: 'Creación de cupones promocionales y asignación directa a clientes.',
        icon: TicketPercent,
      },
      {
        key: 'refunds',
        label: 'Reembolsos',
        shortLabel: 'Reembolsos',
        description: 'Gestión, aprobación y trazabilidad de reembolsos vinculados a facturación.',
        icon: RotateCcw,
        badgeKey: 'refunds',
      },
    ],
  },
  {
    heading: 'SOPORTE Y COMUNICACIÓN',
    items: [
      {
        key: 'support',
        label: 'Tickets y Chats',
        shortLabel: 'Soporte',
        description: 'Atención a tickets multi-tenant, respuestas oficiales y errores técnicos.',
        icon: MessageSquare,
        badgeKey: 'tickets',
      },
      {
        key: 'emails',
        label: 'Correos y Envíos',
        shortLabel: 'Correos',
        description: 'Envío de correos corporativos DDC con plantillas y bitácora de despachos.',
        icon: Mail,
      },
      {
        key: 'schedule',
        label: 'Horarios de Soporte',
        shortLabel: 'Horarios',
        description: 'Días hábiles, ventanas de atención (CDMX) y mensajes SLA en vivo.',
        icon: Clock,
      },
    ],
  },
  {
    heading: 'CONTENIDO, LEGAL Y SISTEMA',
    items: [
      {
        key: 'banners',
        label: 'Banners y Avisos',
        shortLabel: 'Banners',
        description: 'Avisos publicados en la franja superior del sitio público y del workspace.',
        icon: Megaphone,
        badgeKey: 'banners',
      },
      {
        key: 'legal',
        label: 'Políticas y Privacidad',
        shortLabel: 'Legal',
        description: 'Administración en vivo de Términos de Uso y Aviso de Privacidad LFPDPPP.',
        icon: Scale,
      },
      {
        key: 'system',
        label: 'Sistema y Auditoría',
        shortLabel: 'Sistema',
        description: 'Parámetros globales, modo mantenimiento, errores reportados y auditoría.',
        icon: Settings,
      },
    ],
  },
];

const ALL_NAV_ITEMS = ADMIN_NAV_GROUPS.flatMap((g) => g.items);

const MOBILE_BOTTOM_KEYS: AdminSection[] = ['overview', 'crm_pipeline', 'csm_accounts', 'support'];

const EMPTY_CRM_SUMMARY: CrmPipelineSummary = {
  openCount: 0,
  wonCount: 0,
  lostCount: 0,
  totalOpenMxn: 0,
  weightedMxn: 0,
  wonMxn: 0,
  winRatePct: 0,
};

const DEFAULT_SETTINGS: AdminPlatformSettings = {
  maintenanceEnabled: false,
  maintenanceMessage: 'Mantenimiento programado en curso.',
  allowPublicSignup: true,
  trialDays: 7,
  emailFromName: 'DDC — Delegación de la Construcción',
  emailReplyTo: 'contacto@ddc-construccion.example',
};

interface AdminConsoleClientProps {
  adminProfile: AdminProfileInfo;
}

export function AdminConsoleClient({ adminProfile }: AdminConsoleClientProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  // Domain state
  const [metrics, setMetrics] = useState<OverviewMetrics>(EMPTY_METRICS);
  const [crmDeals, setCrmDeals] = useState<CrmDeal[]>([]);
  const [crmSummary, setCrmSummary] = useState<CrmPipelineSummary>(EMPTY_CRM_SUMMARY);
  const [crmActivities, setCrmActivities] = useState<CrmActivity[]>([]);
  const [csmAccounts, setCsmAccounts] = useState<CsmAccountRecord[]>([]);
  const [tenants, setTenants] = useState<AdminTenant[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [platformAdmins, setPlatformAdmins] = useState<PlatformAdminRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [invoices, setInvoices] = useState<AdminInvoice[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [redemptions, setRedemptions] = useState<AdminCouponRedemption[]>([]);
  const [refunds, setRefunds] = useState<AdminRefund[]>([]);
  const [leads, setLeads] = useState<AdminLead[]>([]);
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [emailLogs, setEmailLogs] = useState<AdminEmailLog[]>([]);
  const [emailProvider, setEmailProvider] = useState<AdminEmailProviderStatus>({
    resendConfigured: false,
    webhookConfigured: false,
    fromEmail: 'DDC Soporte <no-reply@ddc-construccion.example>',
  });
  const [scheduleWindows, setScheduleWindows] = useState<AdminScheduleWindow[]>([]);
  const [scheduleSummary, setScheduleSummary] = useState('Cargando horario...');
  const [scheduleIsOpen, setScheduleIsOpen] = useState(false);
  const [onlineSlaText, setOnlineSlaText] = useState('');
  const [offlineSlaText, setOfflineSlaText] = useState('');
  const [banners, setBanners] = useState<AdminBanner[]>([]);
  const [legalTerms, setLegalTerms] = useState<AdminLegalDoc | null>(null);
  const [legalPrivacy, setLegalPrivacy] = useState<AdminLegalDoc | null>(null);
  const [platformSettings, setPlatformSettings] = useState<AdminPlatformSettings>(DEFAULT_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [reportedErrors, setReportedErrors] = useState<ReportedErrorTicket[]>([]);

  // Sync initial section from URL ?section=...
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const s = params.get('section') as AdminSection | null;
    if (s && ALL_NAV_ITEMS.some((i) => i.key === s)) {
      setActiveSection(s);
    }
  }, []);

  const navigateSection = useCallback((section: AdminSection) => {
    setActiveSection(section);
    setMobileMoreOpen(false);
    setFeedback(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('section', section);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [
        ovRes,
        dealsRes,
        actRes,
        csmRes,
        tenRes,
        usrRes,
        subRes,
        bilRes,
        cpnRes,
        refRes,
        leadRes,
        supRes,
        emlRes,
        schRes,
        banRes,
        legRes,
        setRes,
        audRes,
      ] = await Promise.all([
        fetch('/api/admin/overview', { cache: 'no-store' }),
        fetch('/api/admin/crm/deals', { cache: 'no-store' }),
        fetch('/api/admin/crm/activities', { cache: 'no-store' }),
        fetch('/api/admin/csm/accounts', { cache: 'no-store' }),
        fetch('/api/admin/tenants', { cache: 'no-store' }),
        fetch('/api/admin/users', { cache: 'no-store' }),
        fetch('/api/admin/subscriptions', { cache: 'no-store' }),
        fetch('/api/admin/billing', { cache: 'no-store' }),
        fetch('/api/admin/coupons', { cache: 'no-store' }),
        fetch('/api/admin/refunds', { cache: 'no-store' }),
        fetch('/api/admin/leads', { cache: 'no-store' }),
        fetch('/api/admin/support', { cache: 'no-store' }),
        fetch('/api/admin/emails', { cache: 'no-store' }),
        fetch('/api/admin/schedule', { cache: 'no-store' }),
        fetch('/api/admin/banners', { cache: 'no-store' }),
        fetch('/api/admin/legal', { cache: 'no-store' }),
        fetch('/api/admin/settings', { cache: 'no-store' }),
        fetch('/api/admin/audit', { cache: 'no-store' }),
      ]);

      const failedEndpoints: string[] = [];
      const checkOk = (res: Response, name: string) => {
        if (!res.ok) failedEndpoints.push(`${name} (${res.status})`);
        return res.ok;
      };

      if (checkOk(ovRes, 'overview')) {
        const d = await ovRes.json();
        setMetrics(d.metrics ?? EMPTY_METRICS);
      }
      if (checkOk(dealsRes, 'crm/deals')) {
        const d = await dealsRes.json();
        setCrmDeals(d.deals ?? []);
        setCrmSummary(d.summary ?? EMPTY_CRM_SUMMARY);
      }
      if (checkOk(actRes, 'crm/activities')) {
        const d = await actRes.json();
        setCrmActivities(d.activities ?? []);
      }
      if (checkOk(csmRes, 'csm/accounts')) {
        const d = await csmRes.json();
        setCsmAccounts(d.accounts ?? []);
      }
      if (checkOk(tenRes, 'tenants')) {
        const d = await tenRes.json();
        setTenants(d.tenants ?? []);
      }
      if (checkOk(usrRes, 'users')) {
        const d = await usrRes.json();
        setUsers(d.users ?? []);
        setPlatformAdmins(d.platformAdmins ?? []);
      }
      if (checkOk(subRes, 'subscriptions')) {
        const d = await subRes.json();
        setSubscriptions(d.subscriptions ?? []);
      }
      if (checkOk(bilRes, 'billing')) {
        const d = await bilRes.json();
        setInvoices(d.invoices ?? []);
      }
      if (checkOk(cpnRes, 'coupons')) {
        const d = await cpnRes.json();
        setCoupons(d.coupons ?? []);
        setRedemptions(d.redemptions ?? []);
      }
      if (checkOk(refRes, 'refunds')) {
        const d = await refRes.json();
        setRefunds(d.refunds ?? []);
      }
      if (checkOk(leadRes, 'leads')) {
        const d = await leadRes.json();
        setLeads(d.leads ?? []);
      }
      if (checkOk(supRes, 'support')) {
        const d = await supRes.json();
        setTickets(d.tickets ?? []);
      }
      if (checkOk(emlRes, 'emails')) {
        const d = await emlRes.json();
        setEmailLogs(d.logs ?? []);
        if (d.providerStatus) setEmailProvider(d.providerStatus);
      }
      if (checkOk(schRes, 'schedule')) {
        const d = await schRes.json();
        setScheduleWindows(d.schedule?.windows ?? []);
        setScheduleSummary(d.schedule?.scheduleSummary ?? '');
        setScheduleIsOpen(Boolean(d.schedule?.isOpen));
        setOnlineSlaText(d.onlineSlaText ?? '');
        setOfflineSlaText(d.offlineSlaText ?? '');
      }
      if (checkOk(banRes, 'banners')) {
        const d = await banRes.json();
        setBanners(d.banners ?? []);
      }
      if (checkOk(legRes, 'legal')) {
        const d = await legRes.json();
        setLegalTerms(d.documents?.terms ?? null);
        setLegalPrivacy(d.documents?.privacy ?? null);
      }
      if (checkOk(setRes, 'settings')) {
        const d = await setRes.json();
        if (d.settings) setPlatformSettings(d.settings);
      }
      if (checkOk(audRes, 'audit')) {
        const d = await audRes.json();
        setAuditLogs(d.logs ?? []);
        setReportedErrors(d.reportedErrors ?? []);
      }

      if (failedEndpoints.length > 0) {
        setFeedback({
          type: 'error',
          text: `Algunos módulos no pudieron sincronizarse (${failedEndpoints.slice(0, 3).join(', ')}${failedEndpoints.length > 3 ? ` y ${failedEndpoints.length - 3} más` : ''}).`,
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: 'No se pudo sincronizar la información del panel interno.',
      });
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function getBadgeCount(badgeKey?: AdminNavGroup['items'][number]['badgeKey']): number | null {
    if (!badgeKey) return null;
    if (badgeKey === 'tenants') return metrics.tenantsCount;
    if (badgeKey === 'users') return metrics.usersCount;
    if (badgeKey === 'tickets') return metrics.openTicketsCount;
    if (badgeKey === 'leads') return metrics.leadsCount;
    if (badgeKey === 'refunds') return metrics.pendingRefundsCount;
    if (badgeKey === 'banners') return metrics.activeBannersCount;
    if (badgeKey === 'deals') return metrics.openDealsCount ?? crmSummary.openCount;
    if (badgeKey === 'tasks') return metrics.pendingTasksCount ?? 0;
    return null;
  }

  const currentMeta =
    ALL_NAV_ITEMS.find((i) => i.key === activeSection) ?? ALL_NAV_ITEMS[0];

  return (
    <div className="min-h-screen w-full bg-[#f4f5f7] text-zinc-900 lg:flex lg:h-screen lg:overflow-hidden">
      {/* Desktop Left Sidebar (>=1024px) — Same sleek layout as AppShell */}
      <aside
        aria-label="Navegación de administración DDC"
        className="hidden lg:flex lg:h-screen lg:w-[292px] lg:shrink-0 lg:flex-col border-r border-zinc-800 bg-[#121212] text-zinc-200"
      >
        <div className="flex h-[84px] shrink-0 items-center justify-center border-b border-zinc-800/90 px-3.5">
          <button
            type="button"
            onClick={() => navigateSection('overview')}
            className="ddc-dark-focus flex w-full items-center rounded-md text-left"
          >
            <DdcLogo variant="horizontal" size="lg" priority className="w-full" />
          </button>
        </div>

        <nav className="ddc-scroll-dark min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3.5">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.key;
                  const badge = getBadgeCount(item.badgeKey);
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => navigateSection(item.key)}
                        aria-current={active ? 'page' : undefined}
                        className={`ddc-dark-focus flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'bg-orange-600 text-white shadow-sm'
                            : 'text-zinc-300 hover:bg-zinc-800/90 hover:text-white'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {badge !== null && badge > 0 ? (
                          <span
                            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                              active
                                ? 'bg-black/25 text-white'
                                : 'bg-zinc-800 text-amber-400'
                            }`}
                          >
                            {badge}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Pinned Admin Profile Footer */}
        <div className="shrink-0 space-y-3 border-t border-zinc-800 bg-[#121212] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-amber-400">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {adminProfile.fullName}
              </p>
              <p className="truncate font-mono text-[11px] uppercase text-amber-400">
                {adminProfile.role}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.href = '/login';
            }}
            className="ddc-dark-focus flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-800"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
        {/* Desktop Topbar (>=1024px) */}
        <header className="hidden h-[84px] shrink-0 items-center justify-between gap-4 border-b border-zinc-800 bg-[#18181b] px-6 text-white lg:flex">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                scheduleIsOpen ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              aria-hidden="true"
            />
            <span className="truncate text-xs font-bold uppercase tracking-wider text-zinc-300">
              SOPORTE Y ADMINISTRACIÓN GLOBAL DDC ·{' '}
              <span className="text-amber-400">{currentMeta.label}</span>
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateSection('guide')}
              className="ddc-dark-focus inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Guía /admin</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="ddc-dark-focus inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Actualizar</span>
            </button>
            <Link
              href="/dashboard"
              className="ddc-dark-focus inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              <span>Workspace</span>
              <ExternalLink className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            </Link>
            <Link
              href="/"
              className="ddc-dark-focus inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-700"
            >
              <span>Sitio público</span>
            </Link>
          </div>
        </header>

        {/* Mobile Top Chrome (<1024px) */}
        <header className="border-b border-zinc-800 bg-[#121212] text-white lg:hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <button
              type="button"
              onClick={() => navigateSection('overview')}
              className="ddc-dark-focus min-w-0 rounded-md text-left"
            >
              <DdcLogo variant="compact" subtitle="Consola /admin" priority />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAll()}
                aria-label="Actualizar datos"
                className="ddc-dark-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-zinc-800 text-zinc-200"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <Link
                href="/"
                className="ddc-dark-focus inline-flex min-h-[44px] items-center rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white"
              >
                Sitio
              </Link>
            </div>
          </div>
          <div className="flex items-center justify-between bg-[#1c1d22] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <span className="truncate text-amber-400">{currentMeta.label}</span>
            <span className="font-mono text-[10px]">{adminProfile.role}</span>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          <main
            id="main-content"
            className="mx-auto w-full max-w-7xl space-y-5 px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10"
          >
            {/* Section Title Header */}
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-zinc-200 pb-4">
              <div>
                <h1 className="font-display text-2xl font-bold text-zinc-900">
                  {currentMeta.label}
                </h1>
                <p className="mt-0.5 text-sm text-zinc-600">{currentMeta.description}</p>
              </div>
              {activeSection !== 'overview' ? (
                <button
                  type="button"
                  onClick={() => navigateSection('overview')}
                  className="min-h-[38px] rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  ← Panel General
                </button>
              ) : null}
            </div>

            {/* Feedback Banner */}
            {feedback ? (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
                  feedback.type === 'error'
                    ? 'border-red-300 bg-red-50 text-red-900'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                }`}
              >
                {feedback.type === 'error' ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                )}
                <span>{feedback.text}</span>
              </div>
            ) : null}

            {/* Active Section Content */}
            {loading && !initialized ? (
              <div className="flex items-center justify-center gap-2 py-20 text-sm text-zinc-500">
                <Loader2 className="h-5 w-5 animate-spin text-orange-600" />
                <span>Sincronizando datos reales de la plataforma DDC...</span>
              </div>
            ) : (
              <>
                {activeSection === 'overview' && (
                  <OverviewSection
                    metrics={metrics}
                    scheduleSummary={scheduleSummary}
                    scheduleIsOpen={scheduleIsOpen}
                    onNavigate={navigateSection}
                  />
                )}
                {activeSection === 'guide' && (
                  <AdminGuideSection onNavigate={navigateSection} />
                )}
                {activeSection === 'crm_pipeline' && (
                  <CrmPipelineSection
                    deals={crmDeals}
                    summary={crmSummary}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'crm_activities' && (
                  <CrmActivitiesSection
                    activities={crmActivities}
                    deals={crmDeals}
                    tenants={tenants}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'csm_accounts' && (
                  <CsmSuccessSection
                    accounts={csmAccounts}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'tenants' && (
                  <TenantsSection
                    tenants={tenants}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'users' && (
                  <UsersSection
                    users={users}
                    platformAdmins={platformAdmins}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'billing' && (
                  <BillingSection
                    tenants={tenants}
                    subscriptions={subscriptions}
                    invoices={invoices}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'coupons' && (
                  <CouponsSection
                    coupons={coupons}
                    redemptions={redemptions}
                    tenants={tenants}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'refunds' && (
                  <RefundsSection
                    refunds={refunds}
                    tenants={tenants}
                    invoices={invoices}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'support' && (
                  <SupportSection
                    tickets={tickets}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'leads' && (
                  <LeadsSection
                    leads={leads}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'emails' && (
                  <EmailsSection
                    logs={emailLogs}
                    providerStatus={emailProvider}
                    users={users}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'schedule' && (
                  <ScheduleSection
                    windows={scheduleWindows}
                    onlineSlaText={onlineSlaText}
                    offlineSlaText={offlineSlaText}
                    scheduleSummary={scheduleSummary}
                    scheduleIsOpen={scheduleIsOpen}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'banners' && (
                  <BannersSection
                    banners={banners}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'legal' && (
                  <LegalSection
                    terms={legalTerms}
                    privacy={legalPrivacy}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
                {activeSection === 'system' && (
                  <SystemAuditSection
                    settings={platformSettings}
                    auditLogs={auditLogs}
                    reportedErrors={reportedErrors}
                    busy={busy}
                    setBusy={setBusy}
                    setFeedback={setFeedback}
                    onRefresh={loadAll}
                  />
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation (<1024px) */}
      <nav
        aria-label="Navegación móvil de administración"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-800 bg-[#121212] text-zinc-400 lg:hidden"
      >
        {MOBILE_BOTTOM_KEYS.map((key) => {
          const item = ALL_NAV_ITEMS.find((i) => i.key === key)!;
          const Icon = item.icon;
          const active = activeSection === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => navigateSection(key)}
              aria-current={active ? 'page' : undefined}
              className={`ddc-dark-focus flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium ${
                active ? 'text-orange-500' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          aria-expanded={mobileMoreOpen}
          aria-label="Abrir todas las secciones de administración"
          className="ddc-dark-focus flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium text-zinc-400 hover:text-white"
        >
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
          <span>Más</span>
        </button>
      </nav>

      {/* Mobile "Más" Drawer */}
      {mobileMoreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/60 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Todas las secciones de /admin"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div className="max-h-[82vh] w-full overflow-y-auto rounded-t-2xl border-t border-zinc-700 bg-[#18181b] p-5 text-white">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <span className="text-sm font-bold uppercase tracking-wider text-amber-400">
                Módulos de Administración
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Cerrar menú"
                className="ddc-dark-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-zinc-800 text-zinc-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              {ADMIN_NAV_GROUPS.map((group) => (
                <div key={group.heading} className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    {group.heading}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => navigateSection(item.key)}
                        className={`flex min-h-[48px] w-full items-center gap-3 rounded-lg px-4 text-sm font-semibold ${
                          active
                            ? 'bg-orange-600 text-white'
                            : 'bg-zinc-900 text-zinc-100 hover:bg-zinc-800'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
              <div className="space-y-2 border-t border-zinc-800 pt-4">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMoreOpen(false)}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
                >
                  <ArrowLeft className="h-4 w-4 text-amber-400" />
                  <span>Ir al Workspace (/dashboard)</span>
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch('/api/auth/logout', { method: 'POST' });
                    window.location.href = '/login';
                  }}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-red-900/60 bg-red-950/40 px-4 text-sm font-semibold text-red-200 hover:bg-red-950/70"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
