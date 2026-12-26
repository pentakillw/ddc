import type { Metadata } from 'next';
import { AdminConsoleClient } from '@/components/admin/admin-console-client';
import { getPlatformAdminSession } from '@/lib/supabase/platform-admin';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Administración Interna | DDC — Delegación de la Construcción',
  description: 'Consola integral de soporte y administración global de la plataforma DDC.',
};

export default async function AdminPage() {
  const session = await getPlatformAdminSession();
  const adminProfile = session.admin ?? {
    email: 'admin@ddc.local',
    fullName: 'Administrador DDC',
    role: 'platform_admin' as const,
  };

  return (
    <AdminConsoleClient
      adminProfile={{
        email: adminProfile.email,
        fullName: adminProfile.fullName,
        role: adminProfile.role,
      }}
    />
  );
}
