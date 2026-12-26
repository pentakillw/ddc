import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  ctaLabel?: string;
  ctaHref?: string;
  onCtaClick?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  ctaLabel,
  ctaHref,
  onCtaClick,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <div
        className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600"
        aria-hidden="true"
      >
        {icon}
      </div>
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
      {ctaLabel && ctaHref && (
        <Link
          href={ctaHref}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{ctaLabel}</span>
        </Link>
      )}
      {ctaLabel && !ctaHref && onCtaClick && (
        <button
          type="button"
          onClick={onCtaClick}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{ctaLabel}</span>
        </button>
      )}
    </div>
  );
}
