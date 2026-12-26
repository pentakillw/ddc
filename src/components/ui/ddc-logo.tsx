import React from 'react';
import Image from 'next/image';

export type DdcLogoVariant = 'horizontal' | 'emblem' | 'compact';
export type DdcLogoSize = 'sm' | 'md' | 'lg' | 'xl';

interface DdcLogoProps {
  variant?: DdcLogoVariant;
  size?: DdcLogoSize;
  subtitle?: string;
  compact?: boolean;
  priority?: boolean;
  className?: string;
}

const HORIZONTAL_SIZE_CLASSES: Record<DdcLogoSize, string> = {
  sm: 'h-11 w-auto max-w-[190px]',
  md: 'h-12 w-auto max-w-[230px]',
  lg: 'h-[62px] w-auto max-w-[262px]',
  xl: 'h-[68px] w-auto max-w-[300px]',
};

const EMBLEM_SIZE_PX: Record<DdcLogoSize, { px: number; cls: string }> = {
  sm: { px: 46, cls: 'h-11 w-11' },
  md: { px: 68, cls: 'h-16 w-16' },
  lg: { px: 96, cls: 'h-24 w-24' },
  xl: { px: 120, cls: 'h-[120px] w-[120px]' },
};

export function DdcLogo({
  variant,
  size = 'md',
  subtitle = 'DELEGACIÓN DE LA CONSTRUCCIÓN',
  compact = false,
  priority = false,
  className = '',
}: DdcLogoProps) {
  const resolvedVariant: DdcLogoVariant = variant ?? (compact ? 'compact' : 'horizontal');

  if (resolvedVariant === 'horizontal') {
    return (
      <span className={`inline-flex items-center shrink-0 ${className}`}>
        <Image
          src="/images/ddc-logo-horizontal.png"
          alt="DDC — Delegación de la Construcción · Control de Calidad QA/QC"
          width={1075}
          height={280}
          priority={priority}
          className={`object-contain select-none ${HORIZONTAL_SIZE_CLASSES[size]}`}
        />
      </span>
    );
  }

  if (resolvedVariant === 'emblem') {
    const dim = EMBLEM_SIZE_PX[size];
    return (
      <span className={`inline-flex shrink-0 items-center justify-center ${className}`}>
        <Image
          src="/images/ddc-emblem.png"
          alt="Emblema oficial DDC — Delegación de la Construcción"
          width={dim.px}
          height={dim.px}
          priority={priority}
          className={`object-contain select-none drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${dim.cls}`}
        />
      </span>
    );
  }

  // 'compact' — official emblem + crisp DDC typography for mobile headers & tight slots
  return (
    <div className={`flex items-center gap-2.5 min-w-0 ${className}`}>
      <Image
        src="/images/ddc-logo.png"
        alt="DDC — Delegación de la Construcción"
        width={52}
        height={52}
        priority={priority}
        className="h-12 w-12 shrink-0 object-contain select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
      />
      <div className="min-w-0 leading-tight">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-[17px] font-bold tracking-tight text-white">
            DDC
          </span>
          <span className="rounded bg-[#ea580c]/20 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-amber-300 border border-[#ea580c]/40">
            QA/QC
          </span>
        </div>
        <p className="mt-0.5 truncate font-sans text-[10px] font-semibold uppercase tracking-[0.06em] text-zinc-300">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
