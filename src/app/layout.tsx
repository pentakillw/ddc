import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import { getAppUrl } from '@/lib/supabase/config';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(getAppUrl()),
  title: 'DDC — Delegación de la Construcción | Control de Calidad QA/QC',
  description:
    'Plataforma multi-tenant de Control de Calidad en Construcción (Concreto Hidráulico, Terracerías, RNC y Certificados inmutables con SHA-256 y QR). En honor a Daniel Duarte Cano.',
  openGraph: {
    type: 'website',
    locale: 'es_MX',
    siteName: 'DDC — Delegación de la Construcción',
    title: 'DDC — Delegación de la Construcción | Control de Calidad QA/QC',
    description:
      'Control de calidad en obra y laboratorio para concreto hidráulico, terracerías, RNC y certificados inmutables con SHA-256 y QR.',
    images: [
      {
        url: '/images/ddc-og.png',
        width: 1200,
        height: 630,
        alt: 'DDC — Delegación de la Construcción · Control de Calidad QA/QC',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DDC — Delegación de la Construcción | Control de Calidad QA/QC',
    description:
      'Control de calidad en obra y laboratorio con trazabilidad inmutable SHA-256 y QR.',
    images: ['/images/ddc-og.png'],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#121212',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="font-sans min-h-screen bg-[#f4f5f7] text-slate-900">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-orange-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Saltar al contenido principal
        </a>
        {children}
      </body>
    </html>
  );
}
