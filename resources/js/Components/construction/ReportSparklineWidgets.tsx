import * as React from 'react';
import { useId, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SparklinePoint {
    label: string;
    range?: string;
    value: number;
}

interface InteractiveAreaSparklineProps {
    data: SparklinePoint[];
    strokeColor: string;
    formatValue: (val: number) => string;
    heightClass?: string;
    showZeroBaseline?: boolean;
}

export function InteractiveAreaSparkline({
    data,
    strokeColor,
    formatValue,
    heightClass = 'h-[76px]',
    showZeroBaseline = false,
}: InteractiveAreaSparklineProps) {
    const uid = useId().replace(/:/g, '');
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const width = 280;
    const height = 78;
    const padX = 12;
    const padTop = 14;
    const padBottom = 10;
    const usableW = width - padX * 2;
    const usableH = height - padTop - padBottom;

    const values = data.length > 0 ? data.map((d) => d.value) : [0, 0, 0, 0];
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const min = showZeroBaseline ? Math.min(0, rawMin) : rawMin;
    const max = showZeroBaseline ? Math.max(0, rawMax) : rawMax;
    const span = max - min;
    const allZero = values.every((v) => v === 0);

    const pts = (data.length > 0 ? data : [{ label: 'M1', value: 0 }, { label: 'M2', value: 0 }, { label: 'M3', value: 0 }, { label: 'M4', value: 0 }]).map(
        (d, i, arr) => {
            const x = arr.length === 1 ? width / 2 : padX + (i / (arr.length - 1)) * usableW;
            const norm = span === 0 ? (allZero ? 0.12 : 0.5) : (d.value - min) / span;
            const y = height - padBottom - norm * usableH;
            return { x, y, ...d };
        },
    );

    const buildLine = () => {
        if (pts.length === 1) {
            return `M ${padX} ${pts[0].y.toFixed(1)} L ${width - padX} ${pts[0].y.toFixed(1)}`;
        }
        let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i];
            const p1 = pts[i + 1];
            const cpx = ((p0.x + p1.x) / 2).toFixed(1);
            d += ` C ${cpx} ${p0.y.toFixed(1)}, ${cpx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
        }
        return d;
    };

    const linePath = buildLine();
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height - 2} L ${pts[0].x.toFixed(1)} ${height - 2} Z`;
    const zeroY =
        span > 0
            ? height - padBottom - ((0 - min) / span) * usableH
            : height - padBottom - 0.12 * usableH;

    const active = hoveredIdx !== null ? pts[hoveredIdx] : null;
    const tooltipAlign =
        hoveredIdx === null
            ? 'center'
            : hoveredIdx === 0
              ? 'left'
              : hoveredIdx === pts.length - 1
                ? 'right'
                : 'center';

    return (
        <div
            className="relative w-full select-none"
            onMouseLeave={() => setHoveredIdx(null)}
        >
            {/* Floating Dark Tooltip */}
            {active && (
                <div
                    className={cn(
                        'pointer-events-none absolute -top-2 z-20 -translate-y-full rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10.5px] leading-tight text-white shadow-lg transition-all duration-150',
                        tooltipAlign === 'left'
                            ? 'left-1'
                            : tooltipAlign === 'right'
                              ? 'right-1'
                              : '-translate-x-1/2',
                    )}
                    style={
                        tooltipAlign === 'center'
                            ? { left: `${(active.x / width) * 100}%` }
                            : undefined
                    }
                >
                    <p className="text-[9.5px] font-medium text-slate-300">
                        {active.range ? `${active.label} · ${active.range}` : active.label}
                    </p>
                    <p className="font-num mt-0.5 font-bold whitespace-nowrap text-white">
                        {formatValue(active.value)}
                    </p>
                </div>
            )}

            <svg
                viewBox={`0 0 ${width} ${height}`}
                className={cn('w-full overflow-visible', heightClass)}
            >
                <defs>
                    <linearGradient id={`grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
                        <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
                    </linearGradient>
                </defs>

                {(showZeroBaseline || allZero) && (
                    <line
                        x1={padX}
                        y1={zeroY}
                        x2={width - padX}
                        y2={zeroY}
                        stroke="#CBD5E1"
                        strokeWidth="1"
                        strokeDasharray="4 4"
                    />
                )}

                {!allZero && <path d={areaPath} fill={`url(#grad-${uid})`} className="transition-all duration-300" />}

                <path
                    d={linePath}
                    fill="none"
                    stroke={allZero ? '#CBD5E1' : strokeColor}
                    strokeWidth={allZero ? '1.5' : '2.25'}
                    strokeDasharray={allZero ? '4 4' : undefined}
                    strokeLinecap="round"
                    className="transition-all duration-300"
                />

                {/* Vertical hover guide + active point */}
                {active && (
                    <>
                        <line
                            x1={active.x}
                            y1={padTop - 6}
                            x2={active.x}
                            y2={height - 2}
                            stroke={strokeColor}
                            strokeWidth="1"
                            strokeOpacity="0.55"
                            strokeDasharray="3 3"
                        />
                        <circle
                            cx={active.x}
                            cy={active.y}
                            r="8"
                            fill={strokeColor}
                            fillOpacity="0.16"
                        />
                        <circle
                            cx={active.x}
                            cy={active.y}
                            r="4"
                            fill="#FFFFFF"
                            stroke={strokeColor}
                            strokeWidth="2.5"
                        />
                    </>
                )}

                {/* Invisible Hover Hit Zones */}
                {pts.map((p, idx) => {
                    const colW = usableW / Math.max(1, pts.length - 1);
                    const hitX = idx === 0 ? 0 : p.x - colW / 2;
                    const hitW = idx === 0 || idx === pts.length - 1 ? colW / 2 + padX : colW;
                    return (
                        <rect
                            key={p.label}
                            x={hitX}
                            y={0}
                            width={hitW}
                            height={height}
                            fill="transparent"
                            className="cursor-crosshair"
                            onMouseEnter={() => setHoveredIdx(idx)}
                        />
                    );
                })}
            </svg>

            <div className="mt-1 flex justify-between px-1 text-[10px] font-semibold text-slate-400">
                {pts.map((p, idx) => (
                    <span
                        key={p.label}
                        className={cn(
                            'transition-colors',
                            hoveredIdx === idx ? 'text-slate-800' : 'text-slate-400',
                        )}
                    >
                        {p.label}
                    </span>
                ))}
            </div>
        </div>
    );
}

interface InteractiveHorizontalBarProps {
    label: string;
    valueText: string;
    tooltipText?: string;
    percent: number;
    barClassName: string;
    labelWidthClass?: string;
}

export function InteractiveHorizontalBar({
    label,
    valueText,
    tooltipText,
    percent,
    barClassName,
    labelWidthClass = 'w-[86px]',
}: InteractiveHorizontalBarProps) {
    const [hover, setHover] = useState(false);
    const safePct = Math.max(0, Math.min(100, percent));

    return (
        <div
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            className="group relative flex items-center gap-2.5 text-[11px]"
        >
            <span className={cn('shrink-0 truncate text-slate-500 transition-colors group-hover:text-slate-800', labelWidthClass)}>
                {label}
            </span>
            <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100/90">
                <div
                    className={cn(
                        'h-full rounded-full transition-all duration-500 ease-out group-hover:brightness-105',
                        barClassName,
                    )}
                    style={{ width: `${safePct > 0 ? Math.max(4, safePct) : 0}%` }}
                />
            </div>
            <span className="font-num shrink-0 text-right font-semibold whitespace-nowrap text-slate-700">
                {valueText}
            </span>
            {hover && tooltipText && (
                <div className="pointer-events-none absolute -top-2 right-0 z-20 -translate-y-full rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold whitespace-nowrap text-white shadow-md">
                    {tooltipText}
                </div>
            )}
        </div>
    );
}

interface ReportTablePaginationProps {
    total: number;
    page: number;
    pageSize: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
}

export function ReportTablePagination({
    total,
    page,
    pageSize,
    onPageChange,
    onPageSizeChange,
}: ReportTablePaginationProps) {
    if (total === 0) {
        return null;
    }
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const showingStart = (safePage - 1) * pageSize + 1;
    const showingEnd = Math.min(total, safePage * pageSize);

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-5 py-3 text-[11px] text-slate-500">
            <div className="flex items-center gap-2.5">
                <select
                    value={pageSize}
                    onChange={(e) => {
                        onPageSizeChange(Number(e.target.value));
                        onPageChange(1);
                    }}
                    className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 shadow-2xs outline-none focus:border-blue-400"
                >
                    {[10, 20, 50, 100].map((s) => (
                        <option key={s} value={s}>
                            {s}
                        </option>
                    ))}
                </select>
                <span>
                    Menampilkan <strong className="text-slate-700">{showingStart}–{showingEnd}</strong> dari{' '}
                    <strong className="text-slate-700">{total}</strong> data
                </span>
            </div>

            <div className="flex items-center gap-1">
                <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => onPageChange(safePage - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Halaman sebelumnya"
                >
                    <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#0F4C9A] px-2 text-[11px] font-bold text-white shadow-2xs">
                    {safePage}
                </span>
                {totalPages > 1 && (
                    <span className="px-1 text-[10.5px] text-slate-400">/ {totalPages}</span>
                )}
                <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => onPageChange(safePage + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Halaman berikutnya"
                >
                    <ChevronRight className="h-3.5 w-3.5" />
                </button>
            </div>
        </div>
    );
}
