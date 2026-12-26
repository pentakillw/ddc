'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Images,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AlbumCategory, AlbumPhoto } from '@/lib/nosotros-album-manifest';

const CATEGORY_ORDER: AlbumCategory[] = [
  'Todas',
  'Obra y Puentes',
  'Presas y Tierra',
  'Laboratorio y Muestras',
  'Aviación y Pistas',
  'Archivo de Obra',
];

const INITIAL_VISIBLE_COUNT = 12;

interface NosotrosAlbumProps {
  photos: AlbumPhoto[];
}

export function NosotrosAlbum({ photos }: NosotrosAlbumProps) {
  const prefersReduced = useReducedMotion();
  const [activeCategory, setActiveCategory] = useState<AlbumCategory>('Todas');
  const [showAll, setShowAll] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});

  const availablePhotos = useMemo(
    () => photos.filter((photo) => !failedIds[photo.id]),
    [photos, failedIds]
  );

  const availableCategories = useMemo(() => {
    const present = new Set<AlbumCategory>(['Todas']);
    for (const photo of availablePhotos) {
      present.add(photo.category);
    }
    return CATEGORY_ORDER.filter((cat) => present.has(cat));
  }, [availablePhotos]);

  const filteredPhotos = useMemo(() => {
    if (activeCategory === 'Todas') return availablePhotos;
    return availablePhotos.filter((photo) => photo.category === activeCategory);
  }, [availablePhotos, activeCategory]);

  const visiblePhotos = showAll
    ? filteredPhotos
    : filteredPhotos.slice(0, INITIAL_VISIBLE_COUNT);

  const activePhoto =
    lightboxIndex !== null && filteredPhotos[lightboxIndex]
      ? filteredPhotos[lightboxIndex]
      : null;

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
    setZoomed(false);
  }, []);

  const showPrev = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return null;
      return (prev - 1 + filteredPhotos.length) % filteredPhotos.length;
    });
    setZoomed(false);
  }, [filteredPhotos.length]);

  const showNext = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return null;
      return (prev + 1) % filteredPhotos.length;
    });
    setZoomed(false);
  }, [filteredPhotos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeLightbox();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showPrev();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxIndex, closeLightbox, showPrev, showNext]);

  if (availablePhotos.length === 0) {
    return (
      <div className="mt-8 rounded-2xl border border-white/10 bg-[#18181b]/70 p-8 text-center">
        <Images className="mx-auto h-7 w-7 text-amber-400" aria-hidden="true" />
        <p className="mt-3 text-sm text-zinc-300">
          El archivo fotográfico de obra estará disponible próximamente.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-8">
      {/* Compact quick filters + photo counter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filtrar fotografías del álbum de obra"
          className="flex flex-wrap items-center gap-2"
        >
          {availableCategories.map((category) => {
            const isActive = activeCategory === category;
            const count =
              category === 'Todas'
                ? availablePhotos.length
                : availablePhotos.filter((p) => p.category === category).length;

            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveCategory(category);
                  setLightboxIndex(null);
                  setZoomed(false);
                }}
                className={`ddc-dark-focus inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-[#ea580c] bg-[#ea580c]/15 text-amber-200'
                    : 'border-white/10 bg-[#18181b]/75 text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span>{category}</span>
                <span className="font-mono text-[11px] text-zinc-400">{count}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono text-xs uppercase tracking-[0.14em] text-zinc-400">
          {filteredPhotos.length} fotografías · Archivo real
        </span>
      </div>

      {/* Responsive Album: Cards on mobile (<768px), clean grid on desktop (>=1024px) */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visiblePhotos.map((photo, idx) => (
          <motion.article
            key={photo.id}
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{
              duration: 0.4,
              delay: Math.min((idx % 4) * 0.05, 0.15),
              ease: [0.22, 1, 0.36, 1],
            }}
            className="group overflow-hidden rounded-2xl border border-white/10 bg-[#18181b]/85 transition-colors duration-300 hover:border-amber-500/45"
          >
            <button
              type="button"
              onClick={() => {
                setLightboxIndex(idx);
                setZoomed(false);
              }}
              aria-label={`Abrir ${photo.label} (${photo.category}) en visor ampliado`}
              className="ddc-dark-focus block w-full text-left"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0b0d11]">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={() =>
                    setFailedIds((prev) => ({
                      ...prev,
                      [photo.id]: true,
                    }))
                  }
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0f1115]/75 via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-90"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0f1115]/75 text-zinc-200 backdrop-blur-sm transition-colors group-hover:border-amber-400/60 group-hover:text-amber-300"
                >
                  <Maximize2 className="h-4 w-4" />
                </span>
              </div>

              <div className="flex min-h-[48px] items-center justify-between gap-2 px-4 py-3">
                <span className="truncate text-sm font-medium text-zinc-100">
                  {photo.label}
                </span>
                <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-amber-400/90">
                  {photo.category}
                </span>
              </div>
            </button>
          </motion.article>
        ))}
      </div>

      {/* Expand / collapse full album */}
      {filteredPhotos.length > INITIAL_VISIBLE_COUNT && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="ddc-dark-focus inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-amber-500/35 bg-[#18181b] px-6 text-sm font-semibold text-amber-100 transition-colors hover:border-amber-400 hover:bg-[#1f1f24]"
          >
            <Images className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span>
              {showAll
                ? 'Mostrar vista compacta'
                : `Ver todas las fotografías (${filteredPhotos.length})`}
            </span>
          </button>
        </div>
      )}

      {/* Lightbox Modal */}
      <AnimatePresence>
        {activePhoto && lightboxIndex !== null && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Visor fotográfico — ${activePhoto.label}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeLightbox}
            className="fixed inset-0 z-[80] flex flex-col bg-[#080a0e]/95 backdrop-blur-md"
          >
            {/* Top bar */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0f1115]/90 px-4 py-3 sm:px-6"
            >
              <div className="min-w-0">
                <p className="truncate font-serif text-base text-white sm:text-lg">
                  {activePhoto.label}
                </p>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-amber-400">
                  {activePhoto.category} · {String(lightboxIndex + 1).padStart(2, '0')} /{' '}
                  {String(filteredPhotos.length).padStart(2, '0')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label={zoomed ? 'Reducir zoom' : 'Ampliar fotografía'}
                  className="ddc-dark-focus inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#18181b] text-zinc-100 transition-colors hover:border-amber-400/60 hover:text-amber-300"
                >
                  {zoomed ? (
                    <ZoomOut className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <ZoomIn className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>

                <a
                  href={activePhoto.src}
                  download={activePhoto.filename}
                  aria-label={`Descargar ${activePhoto.label}`}
                  className="ddc-dark-focus inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#18181b] text-zinc-100 transition-colors hover:border-amber-400/60 hover:text-amber-300"
                >
                  <Download className="h-5 w-5" aria-hidden="true" />
                </a>

                <a
                  href={activePhoto.src}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir ${activePhoto.label} en pestaña nueva`}
                  className="ddc-dark-focus hidden h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#18181b] text-zinc-100 transition-colors hover:border-amber-400/60 hover:text-amber-300 sm:inline-flex"
                >
                  <ExternalLink className="h-5 w-5" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Cerrar visor fotográfico"
                  className="ddc-dark-focus inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#ea580c] text-white transition-colors hover:bg-[#c2410c]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Center image viewport */}
            <div className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showPrev();
                }}
                aria-label="Fotografía anterior"
                className="ddc-dark-focus fixed left-3 top-1/2 z-20 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#18181b]/90 text-white shadow-xl transition-colors hover:border-amber-400/60 hover:text-amber-300 sm:left-6"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>

              <div
                onClick={(e) => {
                  e.stopPropagation();
                  setZoomed((z) => !z);
                }}
                className={`relative transition-transform duration-300 ${
                  zoomed
                    ? 'h-[78vh] w-[92vw] max-w-6xl scale-125 cursor-zoom-out sm:scale-150'
                    : 'h-[70vh] w-[88vw] max-w-5xl cursor-zoom-in'
                }`}
              >
                <Image
                  src={activePhoto.src}
                  alt={activePhoto.alt}
                  fill
                  sizes="92vw"
                  priority
                  className="object-contain select-none"
                />
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showNext();
                }}
                aria-label="Fotografía siguiente"
                className="ddc-dark-focus fixed right-3 top-1/2 z-20 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#18181b]/90 text-white shadow-xl transition-colors hover:border-amber-400/60 hover:text-amber-300 sm:right-6"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
