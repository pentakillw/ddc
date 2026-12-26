import React from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { CompleteProfileCard } from '@/components/auth/complete-profile-card';
import { getWorkspaceContext } from '@/lib/data/queries';
import { getActiveSiteBanners } from '@/lib/site-banners';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [ctx, banners] = await Promise.all([
    getWorkspaceContext(),
    getActiveSiteBanners('workspace'),
  ]);

  const needsOnboarding = ctx.authenticated && !ctx.profile;

  return (
    <AppShell
      supabaseConfigured={ctx.supabaseConfigured}
      authenticated={ctx.authenticated}
      userEmail={ctx.userEmail}
      profile={ctx.profile}
      subscription={ctx.subscription}
      projects={ctx.projects}
      fronts={ctx.fronts}
      banners={banners}
    >
      {needsOnboarding ? (
        <div className="py-6 sm:py-10">
          <CompleteProfileCard
            userEmail={ctx.userEmail ?? ''}
            invitedTenantId={ctx.invitedTenantId}
          />
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}
