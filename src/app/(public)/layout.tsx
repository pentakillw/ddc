import React from 'react';
import {
  PublicMotionProvider,
  ReadingProgressBar,
} from '@/components/public/motion-primitives';
import { PublicHeader } from '@/components/public/public-header';
import { PublicFooter } from '@/components/public/public-footer';
import { PublicSupportWidget } from '@/components/support/PublicSupportWidget';
import { evaluateSupportSchedule } from '@/lib/support-schedule';

export default function PublicSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialSchedule = evaluateSupportSchedule();

  return (
    <PublicMotionProvider>
      <div className="flex min-h-screen flex-col bg-[#0f1115] text-zinc-100 selection:bg-[#ea580c] selection:text-white">
        <ReadingProgressBar />
        <PublicHeader />
        <main id="main-content" className="flex-1 pt-[72px]">
          {children}
        </main>
        <PublicFooter />
        <PublicSupportWidget initialSchedule={initialSchedule} />
      </div>
    </PublicMotionProvider>
  );
}
