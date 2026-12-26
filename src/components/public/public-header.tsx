'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Menu, QrCode, X } from 'lucide-react';
import { DdcLogo } from '@/components/ui/ddc-logo';

const NAV_LINKS = [
  { href: '/plataforma', label: 'Plataforma' },
  { href: '/ensayos', label: 'Ensayos' },
  { href: '/certificacion', label: 'Certificación' },
  { href: '/precios', label: 'Precios' },
  { href: '/nosotros', label: 'Nosotros' },
  { href: '/contacto', label: 'Contacto' },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'border-b border-white/10 bg-[#0f1115]/90 backdrop-blur-xl shadow-[0_8px_32px_-12px_rgba(0,0,0,0.8)]'
            : 'border-b border-white/[0.06] bg-[#0f1115]/70 backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Brand — responsive: compact emblem on narrow mobile, full horizontal lockup on sm+ */}
          <Link
            href="/"
            className="ddc-dark-focus group flex shrink-0 items-center rounded-lg py-1 transition-opacity hover:opacity-95"
          >
            <span className="sm:hidden">
              <DdcLogo variant="compact" subtitle="QA/QC · SHA-256" priority />
            </span>
            <span className="hidden sm:inline-flex">
              <DdcLogo variant="horizontal" size="md" priority />
            </span>
          </Link>

          {/* Desktop Navigation — single-line, compact rhythm */}
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-0.5 lg:flex xl:gap-1"
          >
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`ddc-dark-focus relative inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors xl:px-3 ${
                    active
                      ? 'text-white'
                      : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-2.5 right-2.5 h-[2px] rounded-full bg-[#ea580c] xl:left-3 xl:right-3"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Desktop CTAs — single-line, sleek height, zero wrapping */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <Link
              href="/verify"
              className="ddc-dark-focus inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-3 text-[13px] font-medium text-zinc-100 transition-colors hover:border-amber-400/50 hover:bg-white/[0.08]"
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
              <span>Verificar QR</span>
            </Link>
            <Link
              href="/login"
              className="ddc-dark-focus inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 text-[13px] font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="ddc-dark-focus inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#ea580c] px-3.5 text-[13px] font-semibold text-white shadow-[0_6px_20px_-6px_rgba(234,88,12,0.7)] transition-colors hover:bg-[#c2410c]"
            >
              <span>Crear cuenta</span>
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          {/* Mobile Drawer Trigger (>=44px touch target) */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-expanded={drawerOpen}
            aria-controls="public-mobile-drawer"
            aria-label="Abrir menú de navegación"
            className="ddc-dark-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            id="public-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación DDC"
            className="fixed inset-0 z-[70] lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-0 top-0 bottom-0 flex w-full max-w-xs flex-col border-l border-white/10 bg-[#0f1115] p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3.5">
                <Link href="/" onClick={() => setDrawerOpen(false)} className="ddc-dark-focus rounded-md">
                  <DdcLogo variant="horizontal" size="sm" />
                </Link>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Cerrar menú"
                  className="ddc-dark-focus inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-zinc-200"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Navegación móvil" className="ddc-scroll-dark mt-4 flex flex-1 flex-col gap-1 overflow-y-auto">
                <Link
                  href="/"
                  className={`ddc-dark-focus flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-semibold ${
                    pathname === '/'
                      ? 'border border-[#ea580c]/40 bg-[#ea580c]/15 text-amber-300'
                      : 'text-zinc-200 hover:bg-white/5'
                  }`}
                >
                  Inicio
                </Link>
                {NAV_LINKS.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      className={`ddc-dark-focus flex min-h-[44px] items-center rounded-lg px-3.5 text-sm font-semibold ${
                        active
                          ? 'border border-[#ea580c]/40 bg-[#ea580c]/15 text-amber-300'
                          : 'text-zinc-200 hover:bg-white/5'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                <Link
                  href="/verify"
                  className="ddc-dark-focus flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-100"
                >
                  <QrCode className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>Verificar QR</span>
                </Link>
                <Link
                  href="/login"
                  className="ddc-dark-focus flex min-h-[44px] w-full items-center justify-center rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-medium text-zinc-100"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/register"
                  className="ddc-dark-focus flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#ea580c] px-4 text-sm font-semibold text-white"
                >
                  <span>Crear cuenta</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
