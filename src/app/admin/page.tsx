import type { Metadata } from 'next';
import { AdminConsoleClient } from '@/components/admin/admin-console-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Administración Interna | DDC — Delegación de la Construcción',
  description: 'Consola interna de plataforma DDC aislada de organizaciones cliente.',
};

export default function AdminPage() {
  return <AdminConsoleClient />;
}
