import * as React from 'react';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';

export interface LightboxImage {
    url: string;
    name?: string;
    badge?: string;
}

interface ImageLightboxProps {
    images: LightboxImage[];
    initialIndex?: number;
    onClose: () => void;
}

export function ImageLightbox({
    images,
    initialIndex = 0,
    onClose,
}: ImageLightboxProps) {
    const [index, setIndex] = useState(
        Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1)),
    );

    useEffect(() => {
        setIndex(
            Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1)),
        );
    }, [initialIndex, images]);

    useEffect(() => {
        if (images.length === 0) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            } else if (e.key === 'ArrowRight' && images.length > 1) {
                setIndex((prev) => (prev + 1) % images.length);
            } else if (e.key === 'ArrowLeft' && images.length > 1) {
                setIndex((prev) => (prev - 1 + images.length) % images.length);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [images.length, onClose]);

    if (images.length === 0) {
        return null;
    }

    const current = images[index] ?? images[0];
    const hasMultiple = images.length > 1;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label={current.name || 'Pratinjau gambar'}
            onClick={onClose}
            className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/85 p-3 backdrop-blur-xs sm:p-6"
        >
            {/* Top Bar */}
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex w-full max-w-5xl items-center justify-between gap-3 pb-3 text-white"
            >
                <div className="flex min-w-0 items-center gap-2">
                    {current.badge && (
                        <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            {current.badge}
                        </span>
                    )}
                    {hasMultiple && (
                        <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white/80">
                            {index + 1} / {images.length}
                        </span>
                    )}
                    {current.name && (
                        <p className="truncate text-xs font-medium text-white/90 sm:text-sm">
                            {current.name}
                        </p>
                    )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    <a
                        href={current.url}
                        download={current.name || true}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-medium text-white transition hover:bg-white/20"
                        title="Unduh gambar"
                    >
                        <Download className="size-3.5" />
                        <span className="hidden sm:inline">Unduh</span>
                    </a>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup gambar"
                        className="inline-flex size-9 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/30"
                        title="Tutup (Esc)"
                    >
                        <X className="size-5" />
                    </button>
                </div>
            </div>

            {/* Image Stage */}
            <div className="relative flex w-full max-w-5xl flex-1 items-center justify-center overflow-hidden">
                {hasMultiple && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIndex((prev) => (prev - 1 + images.length) % images.length);
                        }}
                        aria-label="Gambar sebelumnya"
                        className="absolute left-1 z-10 inline-flex size-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition hover:bg-black/80 sm:left-3"
                    >
                        <ChevronLeft className="size-5" />
                    </button>
                )}

                <img
                    src={current.url}
                    alt={current.name || 'Pratinjau gambar'}
                    onClick={(e) => e.stopPropagation()}
                    className="max-h-[82vh] max-w-full rounded-xl object-contain shadow-2xl select-none"
                />

                {hasMultiple && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIndex((prev) => (prev + 1) % images.length);
                        }}
                        aria-label="Gambar berikutnya"
                        className="absolute right-1 z-10 inline-flex size-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/20 transition hover:bg-black/80 sm:right-3"
                    >
                        <ChevronRight className="size-5" />
                    </button>
                )}
            </div>
        </div>
    );
}
