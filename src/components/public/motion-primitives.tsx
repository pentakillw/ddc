'use client';

import React, { useRef } from 'react';
import Image from 'next/image';
import {
  motion,
  MotionConfig,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

export function PublicMotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function ReadingProgressBar() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReduced) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-[#ea580c] via-[#f59e0b] to-[#ea580c] shadow-[0_0_12px_rgba(234,88,12,0.55)]"
    />
  );
}

interface EditorialRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  clip?: boolean;
}

export function EditorialReveal({
  children,
  className = '',
  delay = 0,
  clip = false,
}: EditorialRevealProps) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={
        clip
          ? { opacity: 0, y: 20, clipPath: 'inset(0 0 12% 0)' }
          : { opacity: 0, y: 20 }
      }
      whileInView={
        clip
          ? { opacity: 1, y: 0, clipPath: 'inset(0 0 0% 0)' }
          : { opacity: 1, y: 0 }
      }
      viewport={{ once: true, amount: 0.16 }}
      transition={{
        duration: 0.65,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

interface ParallaxFrameProps {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  speed?: number;
  priority?: boolean;
}

export function ParallaxMedia({
  src,
  alt,
  className = '',
  imageClassName = '',
  speed = 48,
}: ParallaxFrameProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 1], [-speed, speed]);

  return (
    <div ref={containerRef} className={`relative overflow-hidden ${className}`}>
      <motion.img
        src={src}
        alt={alt}
        style={prefersReduced ? undefined : { y }}
        className={`h-[118%] w-full object-cover -mt-[6%] will-change-transform ${imageClassName}`}
      />
    </div>
  );
}

export function HeroParallaxBackdrop({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 1], ['0%', '22%']);
  const scale = useTransform(scrollYProgress, [0, 1], [1.04, 1.12]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <motion.img
        src={src}
        alt={alt}
        style={prefersReduced ? undefined : { y, scale }}
        className="h-full w-full object-cover object-center opacity-50 will-change-transform"
      />
      {/* Architectural dark scrim */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0f1115]/85 via-[#0f1115]/70 to-[#0f1115]" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0f1115]/95 via-[#0f1115]/55 to-transparent" />
      {/* Subtle structural blueprint grid */}
      <div
        className="absolute inset-0 opacity-[0.09]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />
    </div>
  );
}

export function DeviceDepthShowcase() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  const desktopY = useTransform(scrollYProgress, [0, 1], [28, -28]);
  const mobileY = useTransform(scrollYProgress, [0, 1], [72, -56]);

  return (
    <div ref={sectionRef} className="relative mx-auto max-w-6xl pt-4 pb-10 sm:pb-16">
      {/* Subtle structural axis marks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-4 top-1/2 -z-10 h-px bg-gradient-to-r from-transparent via-amber-500/25 to-transparent"
      />

      <div className="relative grid grid-cols-1 items-end gap-8 lg:grid-cols-12">
        {/* Desktop frame */}
        <motion.div
          style={prefersReduced ? undefined : { y: desktopY }}
          className="lg:col-span-10 will-change-transform"
        >
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#18181b] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)]">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#12141a] px-4 py-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-700" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#ea580c]" />
              </div>
              <span className="font-mono text-[11px] tracking-wider text-zinc-400">
                DDC · /dashboard · ESCRITORIO 1440px
              </span>
              <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                SISTEMA REAL
              </span>
            </div>
            <div className="relative aspect-[16/10] w-full bg-[#0f1115]">
              <Image
                src="/images/app-dashboard-desktop.png"
                alt="Captura real del panel de control de calidad DDC en vista de escritorio"
                fill
                sizes="(min-width: 1024px) 80vw, 100vw"
                className="object-cover object-top"
              />
            </div>
          </div>
        </motion.div>

        {/* Mobile frame moving faster for parallax depth */}
        <motion.div
          style={prefersReduced ? undefined : { y: mobileY }}
          className="mx-auto w-[250px] sm:w-[270px] lg:absolute lg:right-0 lg:-bottom-6 lg:w-[275px] will-change-transform"
        >
          <div className="overflow-hidden rounded-[2rem] border-[5px] border-zinc-800 bg-[#0b0d11] shadow-[0_30px_70px_-10px_rgba(0,0,0,0.95)] ring-1 ring-amber-500/30">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#12141a] px-4 py-2">
              <span className="font-mono text-[10px] text-zinc-400">CAMPO · 390px</span>
              <span className="h-1.5 w-10 rounded-full bg-zinc-700" />
              <span className="font-mono text-[10px] text-amber-400">QA/QC</span>
            </div>
            <div className="relative aspect-[9/17] w-full bg-[#0f1115]">
              <Image
                src="/images/app-dashboard-mobile.png"
                alt="Captura real del sistema DDC en vista móvil para supervisión en campo"
                fill
                sizes="275px"
                className="object-cover object-top"
              />
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
