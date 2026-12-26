import React from 'react';
import {
  PublicMotionProvider,
  ReadingProgressBar,
} from '@/components/public/motion-primitives';
import { PublicHeader } from '@/components/public/public-header';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicSupportWidget } from '@/components/support/PublicSupportWidget';
import { SiteAnnouncementBanner } from '@/components/ui/site-announcement-banner';
import { getSupportScheduleStatusServer } from '@/lib/support-schedule';
import { getActiveSiteBanners } from '@/lib/site-banners';

export default async function PublicSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [initialSchedule, banners] = await Promise.all([
    getSupportScheduleStatusServer(),
    getActiveSiteBanners('public'),
  ]);

  return (
    <PublicMotionProvider>
      <div className="flex min-h-screen flex-col bg-[#0f1115] text-zinc-100 selection:bg-[#ea580c] selection:text-white">
        <ReadingProgressBar />
        <PublicHeader />
        <div className="pt-[72px]">
          <SiteAnnouncementBanner banners={banners} theme="dark" />
        </div>
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <PublicFooter />
        <PublicSupportWidget initialSchedule={initialSchedule} />
      </div>
    </PublicMotionProvider>
  );
}
