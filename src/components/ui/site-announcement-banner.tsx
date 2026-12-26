'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Megaphone,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ActiveSiteBanner, BannerVariant } from '@/lib/site-banners';

interface SiteAnnouncementBannerProps {
  banners: ActiveSiteBanner[];
  theme?: 'dark' | 'light';
}

const VARIANT_STYLES: Record<
  BannerVariant,
  {
    dark: string;
    light: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  info: {
    dark: 'border-blue-500/30 bg-blue-950/90 text-blue-100',
    light: 'border-blue-300 bg-blue-50 text-blue-950',
    icon: Info,
  },
  promo: {
    dark: 'border-orange-500/40 bg-orange-950/90 text-orange-100',
    light: 'border-orange-300 bg-orange-50 text-orange-950',
    icon: Megaphone,
  },
  success: {
    dark: 'border-emerald-500/35 bg-emerald-950/90 text-emerald-100',
    light: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    icon: CheckCircle2,
  },
  warning: {
    dark: 'border-amber-500/40 bg-amber-950/90 text-amber-100',
    light: 'border-amber-300 bg-amber-50 text-amber-950',
    icon: AlertTriangle,
  },
  critical: {
    dark: 'border-red-500/45 bg-red-950/95 text-red-100',
    light: 'border-red-300 bg-red-50 text-red-950',
    icon: ShieldAlert,
  },
};

export function SiteAnnouncementBanner({
  banners,
  theme = 'dark',
}: SiteAnnouncementBannerProps) {
  const [hydrated, setHydrated] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ddc_dismissed_banners');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setDismissedIds(parsed);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  function dismiss(id: string) {
    setDismissedIds((prev) => {
      const next = [...prev, id];
      try {
        localStorage.setItem('ddc_dismissed_banners', JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
  }

  if (!hydrated) return null;
  const visible = banners.filter((b) => !dismissedIds.includes(b.id));
  if (visible.length === 0) return null;

  return (
    <div className="w-full shrink-0" role="region" aria-label="Avisos de la plataforma">
      {visible.map((banner) => {
        const style = VARIANT_STYLES[banner.variant] ?? VARIANT_STYLES.info;
        const Icon = style.icon;
        const colorClasses = theme === 'dark' ? style.dark : style.light;
        const isExternal = Boolean(banner.cta_href && /^https?:\/\//i.test(banner.cta_href));

        return (
          <div
            key={banner.id}
            role="status"
            className={`border-b px-4 py-2.5 text-xs sm:text-sm ${colorClasses}`}
          >
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="min-w-0 leading-snug">
                  <strong className="font-bold">{banner.title}:</strong> {banner.message}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {banner.cta_label && banner.cta_href ? (
                  isExternal ? (
                    <a
                      href={banner.cta_href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[32px] items-center rounded-md bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700"
                    >
                      {banner.cta_label}
                    </a>
                  ) : (
                    <Link
                      href={banner.cta_href}
                      className="inline-flex min-h-[32px] items-center rounded-md bg-orange-600 px-3 text-xs font-semibold text-white hover:bg-orange-700"
                    >
                      {banner.cta_label}
                    </Link>
                  )
                ) : null}
                {banner.dismissible ? (
                  <button
                    type="button"
                    onClick={() => dismiss(banner.id)}
                    aria-label={`Cerrar aviso: ${banner.title}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md opacity-75 hover:opacity-100"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
