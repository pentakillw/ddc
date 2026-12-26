import React from 'react';
import Link from 'next/link';
import { Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { DdcLogo } from '@/components/ui/ddc-logo';
import { getPublicSiteConfig } from '@/lib/public-site-config';

export function PublicFooter() {
  const site = getPublicSiteConfig();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-[#0b0d11] text-zinc-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.35fr_0.95fr_1fr_1.3fr] lg:gap-8">
          {/* Column 1: Marca DDC */}
          <div className="space-y-4">
            <Link href="/" className="ddc-dark-focus inline-flex items-center rounded-lg">
              <DdcLogo variant="horizontal" size="xl" />
            </Link>

            <p className="max-w-xs text-[13px] leading-relaxed text-zinc-400">
              Control de calidad en obra y laboratorio para concreto hidráulico, terracerías, RNC y
              certificados inmutables con sello SHA-256 y QR.
            </p>

            <p className="border-l-2 border-[#ea580c] pl-2.5 text-xs font-medium text-zinc-300">
              En honor a Daniel Duarte Cano.
            </p>
          </div>

          {/* Column 2: Plataforma */}
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-400">
              Plataforma
            </h2>
            <ul className="mt-3.5 space-y-1.5 text-[13px]">
              <li>
                <Link
                  href="/plataforma"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Arquitectura de módulos
                </Link>
              </li>
              <li>
                <Link
                  href="/ensayos"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Ensayos de concreto y terracerías
                </Link>
              </li>
              <li>
                <Link
                  href="/certificacion"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Certificación SHA-256 y QR
                </Link>
              </li>
              <li>
                <Link
                  href="/precios"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Precios y planes MXN
                </Link>
              </li>
              <li>
                <Link
                  href="/dashboard"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center font-medium text-amber-300 transition-colors hover:text-amber-200"
                >
                  Dashboard Operativo →
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Herramientas */}
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-400">
              Herramientas
            </h2>
            <ul className="mt-3.5 space-y-1.5 text-[13px]">
              <li>
                <Link
                  href="/inspections"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Inspecciones y muestreos
                </Link>
              </li>
              <li>
                <Link
                  href="/tests"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Laboratorio y ensayos
                </Link>
              </li>
              <li>
                <Link
                  href="/rnc"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  No conformidades (RNC)
                </Link>
              </li>
              <li>
                <Link
                  href="/certificates"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center text-zinc-300 transition-colors hover:text-white"
                >
                  Emisión de certificados PDF
                </Link>
              </li>
              <li>
                <Link
                  href="/verify"
                  className="ddc-dark-focus inline-flex min-h-[32px] items-center gap-1.5 text-zinc-300 transition-colors hover:text-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                  <span>Verificador público QR</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal y Contacto */}
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-400">
              Legal y Contacto
            </h2>
            <ul className="mt-3.5 space-y-2.5 text-[13px] text-zinc-400">
              <li className="flex items-start gap-2">
                <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                <a
                  href={`mailto:${site.contactEmail}`}
                  className="ddc-dark-focus break-words text-zinc-300 transition-colors hover:text-white"
                >
                  {site.contactEmail}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                <a
                  href={`tel:${site.contactPhone.replace(/[^+\d]/g, '')}`}
                  className="ddc-dark-focus text-zinc-300 transition-colors hover:text-white"
                >
                  {site.contactPhone}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea580c]" aria-hidden="true" />
                <span>{site.officeLocation}</span>
              </li>
            </ul>

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-white/10 pt-3.5 text-xs">
              <Link
                href="/register"
                className="ddc-dark-focus font-semibold text-amber-300 transition-colors hover:text-amber-200"
              >
                Crear cuenta
              </Link>
              <Link
                href="/login"
                className="ddc-dark-focus text-zinc-300 transition-colors hover:text-white"
              >
                Iniciar sesión
              </Link>
              <Link
                href="/terminos"
                className="ddc-dark-focus text-zinc-400 transition-colors hover:text-white"
              >
                Políticas de uso
              </Link>
              <Link
                href="/privacidad"
                className="ddc-dark-focus text-zinc-400 transition-colors hover:text-white"
              >
                Aviso de privacidad
              </Link>
              <Link
                href="/nosotros"
                className="ddc-dark-focus text-zinc-400 transition-colors hover:text-white"
              >
                Nosotros
              </Link>
              <Link
                href="/contacto"
                className="ddc-dark-focus text-zinc-400 transition-colors hover:text-white"
              >
                Contacto
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Legal Bar — right padding reserves space for floating chat button */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 pr-16 text-xs text-zinc-500 sm:flex-row sm:items-center">
          <p>© {currentYear} DDC · Delegación de la Construcción. Todos los derechos reservados.</p>
          <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
            QA/QC · Trazabilidad Inmutable · SHA-256
          </p>
        </div>
      </div>
    </footer>
  );
}
