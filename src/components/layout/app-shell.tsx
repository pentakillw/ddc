'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  ClipboardCheck,
  FlaskConical,
  AlertTriangle,
  FileBadge2,
  FolderKanban,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  Database,
  X,
  UserCircle2,
  Building2,
  KeyRound,
  LogOut,
  LogIn,
  Clock,
  CreditCard,
  Crown,
} from 'lucide-react';
import { DdcLogo } from '@/components/ui/ddc-logo';
import { SiteAnnouncementBanner } from '@/components/ui/site-announcement-banner';
import { AccountSupportWidget } from '@/components/support/AccountSupportWidget';
import { ROLE_LABELS } from '@/lib/domain/qc-calculations';
import type { ProjectFrontRecord, ProjectRecord, UserProfile } from '@/lib/domain/types';
import type { TenantSubscriptionSummary } from '@/lib/data/queries';
import type { ActiveSiteBanner } from '@/lib/site-banners';

interface AppShellProps {
  children: React.ReactNode;
  supabaseConfigured: boolean;
  authenticated?: boolean;
  userEmail?: string | null;
  profile: UserProfile | null;
  subscription?: TenantSubscriptionSummary | null;
  projects: ProjectRecord[];
  fronts: ProjectFrontRecord[];
  banners?: ActiveSiteBanner[];
}

interface NavGroup {
  heading: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    heading: 'OPERACIÓN EN OBRA',
    items: [
      { href: '/dashboard', label: 'Dashboard de Calidad', icon: LayoutDashboard },
      { href: '/inspections', label: 'Inspecciones y Muestreos', icon: ClipboardCheck },
      { href: '/tests', label: 'Ensayos de Materiales', icon: FlaskConical },
      { href: '/rnc', label: 'No Conformidades (RNC)', icon: AlertTriangle },
    ],
  },
  {
    heading: 'GESTIÓN Y CERTIFICACIÓN',
    items: [
      { href: '/certificates', label: 'Certificados SHA-256 / QR', icon: FileBadge2 },
      { href: '/verify/consulta', label: 'Verificador Público QR', icon: ShieldCheck },
    ],
  },
  {
    heading: 'CONFIGURACIÓN',
    items: [
      { href: '/settings/projects', label: 'Proyectos y Frentes', icon: FolderKanban },
      { href: '/settings/roles', label: 'Roles y Permisos (RBAC)', icon: KeyRound },
    ],
  },
];

const MOBILE_BOTTOM_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/inspections', label: 'Inspecciones', icon: ClipboardCheck },
  { href: '/tests', label: 'Ensayos', icon: FlaskConical },
  { href: '/rnc', label: 'RNC', icon: AlertTriangle },
];

export function AppShell({
  children,
  supabaseConfigured,
  authenticated = false,
  userEmail = null,
  profile,
  subscription = null,
  projects,
  fronts,
  banners = [],
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [selectedFrontId, setSelectedFrontId] = useState<string>('');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileMoreOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMoreOpen]);

  const isActive = (href: string) => {
    if (href === '/dashboard') {
      return pathname === '/' || pathname === '/dashboard';
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeProjectName =
    projects[0]?.name ?? 'Sin obra activa registrada';

  return (
    <div className="min-h-screen w-full bg-[#f4f5f7] lg:flex lg:h-screen lg:overflow-hidden">
      {/* Desktop Left Sidebar (>=1024px) — Static pinned height, only nav scrolls if needed */}
      <aside
        aria-label="Navegación principal"
        className="hidden lg:flex lg:h-screen lg:w-[292px] lg:shrink-0 lg:flex-col bg-[#121212] text-zinc-200 border-r border-zinc-800"
      >
        <div className="flex h-[84px] shrink-0 items-center justify-center px-3.5 border-b border-zinc-800/90">
          <Link href="/dashboard" className="ddc-dark-focus flex w-full items-center rounded-md">
            <DdcLogo variant="horizontal" size="lg" priority className="w-full" />
          </Link>
        </div>

        <nav className="ddc-scroll-dark min-h-0 flex-1 space-y-4 px-3 py-3.5 overflow-y-auto">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.heading}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {group.heading}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={`ddc-dark-focus flex min-h-[38px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'bg-orange-600 text-white shadow-sm'
                            : 'text-zinc-300 hover:bg-zinc-800/90 hover:text-white'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar Profile Footer — Pinned permanently at bottom-left */}
        <div className="shrink-0 border-t border-zinc-800 bg-[#121212] p-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-amber-400">
              <UserCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">
                {profile
                  ? profile.full_name
                  : authenticated
                    ? userEmail || 'Cuenta autenticada'
                    : 'Sin sesión activa'}
              </p>
              <p className="truncate text-xs text-zinc-400">
                {profile
                  ? ROLE_LABELS[profile.role]
                  : authenticated
                    ? 'Perfil pendiente de activar'
                    : 'Inicia sesión para operar'}
              </p>
            </div>
          </div>
          {profile || authenticated ? (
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
          ) : (
            <Link
              href="/login"
              className="ddc-dark-focus flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Iniciar sesión</span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Column — Topbar pinned, ONLY inner content scrolls on desktop */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
        {/* Desktop Topbar (>=1024px) */}
        <header className="hidden lg:flex h-[84px] shrink-0 items-center justify-between gap-4 bg-[#18181b] px-6 text-white border-b border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 truncate">
              CONTROL DE CALIDAD Y SUPERVISIÓN ·{' '}
              <span className="text-amber-400">{activeProjectName}</span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/certificates"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-semibold text-zinc-100 transition-colors hover:bg-zinc-700"
            >
              <FileBadge2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Certificados PDF</span>
            </Link>
            <Link
              href="/inspections?new=1"
              className="ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Registrar Inspección</span>
            </Link>
          </div>
        </header>

        {/* Mobile Top Chrome (<1024px) */}
        <header className="lg:hidden bg-[#121212] text-white border-b border-zinc-800">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <Link href="/dashboard" className="ddc-dark-focus rounded-md min-w-0">
              <DdcLogo variant="compact" subtitle={activeProjectName} priority />
            </Link>
            <Link
              href="/settings/projects"
              aria-label="Configuración de proyectos y perfil"
              className="ddc-dark-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
            >
              <Building2 className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Front Selector + Primary CTA */}
          <div className="flex items-center gap-2.5 bg-[#18181b] px-4 py-2.5 border-t border-zinc-800/80">
            <label htmlFor="mobile-front-select" className="sr-only">
              Seleccionar frente de obra
            </label>
            <select
              id="mobile-front-select"
              value={selectedFrontId}
              onChange={(e) => {
                const next = e.target.value;
                setSelectedFrontId(next);
                if (next) {
                  router.push(`/inspections?front=${encodeURIComponent(next)}`);
                }
              }}
              className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm font-medium text-zinc-100 focus:border-orange-500 focus:outline-none"
            >
              <option value="">
                {fronts.length > 0 ? 'Todos los frentes activos' : 'Sin frentes registrados'}
              </option>
              {fronts.map((front) => (
                <option key={front.id} value={front.id}>
                  {front.code} — {front.name}
                </option>
              ))}
            </select>
            <Link
              href="/inspections?new=1"
              className="ddc-dark-focus inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 text-sm font-semibold text-white shadow-sm hover:bg-orange-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Inspección</span>
            </Link>
          </div>

          <div className="flex items-center gap-2 bg-[#1c1d22] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
            <span>CONTROL DE CALIDAD · EN HONOR A DANIEL DUARTE CANO</span>
          </div>
        </header>

        {/* Global Top Announcement Banners managed from /admin */}
        <SiteAnnouncementBanner banners={banners} theme="light" />

        {/* Configuration Notice (when Supabase env is not yet set) */}
        {!supabaseConfigured && (
          <div
            role="status"
            className="border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-xs sm:text-sm text-amber-950"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  <strong>Conexión Supabase pendiente:</strong> configura{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">
                    .env.local
                  </code>{' '}
                  y aplica las migraciones en{' '}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-xs">
                    supabase/migrations/
                  </code>{' '}
                  para persistir registros reales.
                </span>
              </div>
              <Link
                href="/settings/projects"
                className="font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800"
              >
                Configurar proyecto →
              </Link>
            </div>
          </div>
        )}

        {/* Founder Badge or 7-Day Free Trial / Payment Prompt Banner inside the workspace */}
        {profile && subscription?.isFounder ? (
          <div
            role="status"
            className="shrink-0 border-b border-amber-300/70 bg-amber-50/90 px-4 py-1.5 text-xs text-amber-950"
          >
            <div className="mx-auto flex max-w-7xl items-center gap-2">
              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
              <span>
                <strong>Miembro Fundador DDC:</strong> acceso completo sin restricciones de suscripción.
              </span>
            </div>
          </div>
        ) : profile && subscription && subscription.status !== 'active' && (
          <div
            role="status"
            className={`shrink-0 border-b px-4 py-2.5 text-xs sm:text-sm ${
              subscription.isTrial && !subscription.isTrialExpired
                ? 'border-amber-300/80 bg-amber-50 text-amber-950'
                : 'border-red-300 bg-red-50 text-red-950'
            }`}
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Clock
                  className={`h-4 w-4 shrink-0 ${
                    subscription.isTrial && !subscription.isTrialExpired
                      ? 'text-amber-700'
                      : 'text-red-600'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {subscription.isTrial && !subscription.isTrialExpired ? (
                    <>
                      <strong>
                        Prueba gratuita ({subscription.daysRemaining}{' '}
                        {subscription.daysRemaining === 1 ? 'día restante' : 'días restantes'}):
                      </strong>{' '}
                      estás explorando el sistema sin emisión de{' '}
                      <strong>Certificados QR</strong>. Elige un plan para activar tu suscripción.
                    </>
                  ) : (
                    <>
                      <strong>Tu prueba gratuita de 7 días ha finalizado:</strong> activa un plan
                      de pago para continuar operando y emitir Certificados SHA-256 con QR.
                    </>
                  )}
                </span>
              </div>
              <Link
                href="/precios"
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
              >
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Elegir plan y pagar</span>
              </Link>
            </div>
          </div>
        )}

        {/* Scrollable Workspace Area (only this white/light container scrolls on desktop) */}
        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          <main
            id="main-content"
            className="mx-auto w-full max-w-7xl px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10"
          >
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation (<1024px) */}
      <nav
        aria-label="Navegación móvil inferior"
        className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 border-t border-zinc-800 bg-[#121212] text-zinc-400 lg:hidden"
      >
        {MOBILE_BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`ddc-dark-focus flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                active ? 'text-orange-500' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          aria-expanded={mobileMoreOpen}
          aria-label="Abrir más módulos"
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
          aria-label="Más módulos de DDC"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMoreOpen(false);
          }}
        >
          <div className="w-full rounded-t-2xl bg-[#18181b] p-5 text-white border-t border-zinc-700">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <span className="text-sm font-bold uppercase tracking-wider text-amber-400">
                Módulos DDC
              </span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Cerrar menú"
                className="ddc-dark-focus flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg bg-zinc-800 text-zinc-200"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              <Link
                href="/certificates"
                onClick={() => setMobileMoreOpen(false)}
                className="flex min-h-[48px] items-center gap-3 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
              >
                <FileBadge2 className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <span>Certificados SHA-256 y QR</span>
              </Link>
              <Link
                href="/verify/consulta"
                onClick={() => setMobileMoreOpen(false)}
                className="flex min-h-[48px] items-center gap-3 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
              >
                <ShieldCheck className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <span>Verificador Público QR</span>
              </Link>
              <Link
                href="/settings/projects"
                onClick={() => setMobileMoreOpen(false)}
                className="flex min-h-[48px] items-center gap-3 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
              >
                <FolderKanban className="h-5 w-5 text-orange-400" aria-hidden="true" />
                <span>Proyectos y Frentes</span>
              </Link>
              <Link
                href="/settings/roles"
                onClick={() => setMobileMoreOpen(false)}
                className="flex min-h-[48px] items-center gap-3 rounded-lg bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
              >
                <KeyRound className="h-5 w-5 text-amber-400" aria-hidden="true" />
                <span>Roles y Permisos (RBAC)</span>
              </Link>
              <div className="pt-2 mt-2 border-t border-zinc-800">
                {profile || authenticated ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/auth/logout', { method: 'POST' });
                      window.location.href = '/login';
                    }}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800"
                  >
                    <LogOut className="h-4 w-4 text-red-400" aria-hidden="true" />
                    <span>Cerrar sesión</span>
                  </button>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMoreOpen(false)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-700"
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>Iniciar sesión</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Authenticated Account Support Widget (strictly requires active user profile) */}
      {profile ? (
        <AccountSupportWidget
          profile={profile}
          projects={projects}
          supabaseConfigured={supabaseConfigured}
        />
      ) : null}
    </div>
  );
}
