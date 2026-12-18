import * as React from 'react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    BarChart3,
    Building2,
    CalendarClock,
    ChevronRight,
    Clock,
    Database,
    Folder,
    FolderPlus,
    ShoppingCart,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import {
    formatCompactRp,
    formatRp,
    PROJECT_STATUS_META,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface DashboardProject {
    id: number;
    project_code: string;
    name: string;
    client_name: string;
    location: string | null;
    project_type: string;
    construction_type: string;
    status: string;
    progress_percent: number;
    estimated_budget: number | null;
    retention_percent: number | null;
    total_expenses: number | null;
    unpaid_payables: number | null;
    est_margin: number | null;
    est_margin_percent: number | null;
    billing_percent: number | null;
    health: string | null;
    start_date: string | null;
    due_date: string | null;
    owner_name: string;
}

interface CashflowPoint {
    month_key: string;
    label: string;
    short_label: string;
    inflow: number;
    outflow: number;
    net: number;
    status: string;
}

interface SparklinePoint {
    month_key: string;
    label: string;
    short_label: string;
    value: number;
}

interface AttentionItem {
    id: string;
    kind: string;
    severity: 'danger' | 'warning';
    title: string;
    subtitle: string;
    amount: number;
    url: string;
}

interface Props extends PageProps {
    canViewFinancials: boolean;
    todayIso: string;
    stats: {
        upcoming_count: number;
        in_progress_count: number;
        completed_count: number;
        avg_progress_rate: number;
        total_projects: number;
        total_contract_value: number;
        total_cash: number;
        total_receivable: number;
        running_profit: number;
        total_unpaid_payables: number;
        today_site_visits: number;
    };
    kpiSparklines: {
        portfolio: SparklinePoint[];
        cash: SparklinePoint[];
        receivable: SparklinePoint[];
        profit: SparklinePoint[];
    };
    projects: DashboardProject[];
    cashflow12m: CashflowPoint[];
    attentionItems: AttentionItem[];
    upcomingEvents: Array<{
        id: number;
        title: string;
        type: string;
        time: string;
        date: string;
        project_name: string;
    }>;
    recentActivities: Array<{
        id: number;
        user_name: string;
        user_photo_url: string | null;
        description: string;
        time_ago: string;
    }>;
}

type KpiAccent = 'emerald' | 'sky' | 'amber' | 'violet';
type SortKey = 'name' | 'estimated_budget' | 'total_expenses' | 'est_margin' | 'due_date' | 'status';

const KPI_THEME: Record<
    KpiAccent,
    {
        card: string;
        iconBox: string;
        barGradient: string;
        barHoverGradient: string;
        zeroBar: string;
        monthTag: string;
        hoverSlot: string;
    }
> = {
    emerald: {
        card: 'border-emerald-200/80 bg-gradient-to-b from-[#EBFBF3] via-white/95 to-white hover:border-emerald-300',
        iconBox: 'bg-emerald-100/80 text-emerald-600 ring-1 ring-emerald-200/70',
        barGradient: 'bg-gradient-to-b from-emerald-200/95 via-emerald-400/90 to-emerald-500',
        barHoverGradient: 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-600',
        zeroBar: 'bg-emerald-500/85',
        monthTag: 'text-emerald-600',
        hoverSlot: 'bg-slate-200/50',
    },
    sky: {
        card: 'border-sky-200/80 bg-gradient-to-b from-[#ECF6FF] via-white/95 to-white hover:border-sky-300',
        iconBox: 'bg-sky-100/80 text-sky-600 ring-1 ring-sky-200/70',
        barGradient: 'bg-gradient-to-b from-sky-200/95 via-sky-400/90 to-blue-500',
        barHoverGradient: 'bg-gradient-to-b from-sky-300 via-blue-500 to-blue-600',
        zeroBar: 'bg-blue-500/85',
        monthTag: 'text-sky-600',
        hoverSlot: 'bg-slate-200/50',
    },
    amber: {
        card: 'border-amber-200/80 bg-gradient-to-b from-[#FFF8EB] via-white/95 to-white hover:border-amber-300',
        iconBox: 'bg-amber-100/85 text-amber-600 ring-1 ring-amber-200/70',
        barGradient: 'bg-gradient-to-b from-amber-200/95 via-amber-300/95 to-amber-500',
        barHoverGradient: 'bg-gradient-to-b from-amber-300 via-amber-400 to-amber-600',
        zeroBar: 'bg-amber-400/90',
        monthTag: 'text-amber-500',
        hoverSlot: 'bg-slate-200/50',
    },
    violet: {
        card: 'border-violet-200/80 bg-gradient-to-b from-[#F4EEFF] via-white/95 to-white hover:border-violet-300',
        iconBox: 'bg-violet-100/85 text-violet-600 ring-1 ring-violet-200/70',
        barGradient: 'bg-gradient-to-b from-violet-200/95 via-violet-400/90 to-violet-500',
        barHoverGradient: 'bg-gradient-to-b from-violet-300 via-violet-500 to-violet-600',
        zeroBar: 'bg-violet-500/85',
        monthTag: 'text-violet-600',
        hoverSlot: 'bg-slate-200/50',
    },
};

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/**
 * Holsite / NumberFlow-style mechanical vertical rolling digit slot.
 * Each digit column slides smoothly to 0..9 on the GPU via translate3d.
 */
function OdometerDigit({ digit, animateOnMount }: { digit: number; animateOnMount: boolean }) {
    const [displayDigit, setDisplayDigit] = useState<number>(animateOnMount ? 0 : digit);
    const isFirstRender = useRef(true);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            if (animateOnMount) {
                const raf = requestAnimationFrame(() => {
                    setDisplayDigit(digit);
                });
                return () => cancelAnimationFrame(raf);
            }
        }
        setDisplayDigit(digit);
    }, [digit, animateOnMount]);

    return (
        <span
            className="relative inline-block h-[1.16em] w-[0.61em] overflow-hidden align-baseline"
            style={{
                maskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%)',
                WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, #000 12%, #000 88%, transparent 100%)',
            }}
        >
            <span
                className="flex h-[11.6em] flex-col will-change-transform"
                style={{
                    transform: `translate3d(0, -${displayDigit * 10}%, 0)`,
                    transition: 'transform 480ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
            >
                {DIGITS.map((d) => (
                    <span
                        key={d}
                        className="flex h-[1.16em] shrink-0 items-center justify-center leading-none"
                    >
                        {d}
                    </span>
                ))}
            </span>
        </span>
    );
}

/**
 * Animated vertical odometer Rupiah readout keyed from right-to-left place values
 * so digits align cleanly as numbers roll between e.g. 132.097.704 <-> 75.867.580 <-> 0.
 */
function RollingRupiah({ value, className }: { value: number; className?: string }) {
    const hasMountedRef = useRef(false);
    useEffect(() => {
        hasMountedRef.current = true;
    }, []);

    const rounded = Math.round(Number(value ?? 0));
    const isNegative = rounded < 0;
    const formatted = Math.abs(rounded).toLocaleString('id-ID');
    const chars = formatted.split('');
    const totalLen = chars.length;

    return (
        <span className={cn('font-num inline-flex items-baseline leading-none', className)}>
            <span className="mr-1.5 text-[13px] font-normal text-slate-400">
                {isNegative ? '-Rp' : 'Rp'}
            </span>
            <span
                className={cn(
                    'inline-flex items-center tracking-[-0.02em]',
                    isNegative ? 'text-rose-600' : 'text-slate-900',
                )}
            >
                {chars.map((ch, idx) => {
                    const placeFromRight = totalLen - 1 - idx;
                    if (ch >= '0' && ch <= '9') {
                        return (
                            <OdometerDigit
                                key={`p-${placeFromRight}`}
                                digit={Number(ch)}
                                animateOnMount={hasMountedRef.current}
                            />
                        );
                    }
                    return (
                        <span
                            key={`sep-${placeFromRight}`}
                            className="inline-flex h-[1.16em] items-center leading-none"
                        >
                            {ch}
                        </span>
                    );
                })}
            </span>
        </span>
    );
}

function formatAxisRp(val: number): string {
    if (val === 0) return '0';
    const abs = Math.abs(val);
    if (abs >= 1_000_000_000) {
        const num = (val / 1_000_000_000).toFixed(1).replace(/\.0$/, '');
        return `${num}M`;
    }
    if (abs >= 1_000_000) {
        const num = (val / 1_000_000).toFixed(1).replace(/\.0$/, '');
        return `${num}Jt`;
    }
    if (abs >= 1_000) {
        return `${Math.round(val / 1_000)}Rb`;
    }
    return `${Math.round(val)}`;
}

function formatTooltipCompactRp(val: number): string {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1_000_000_000) {
        return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
    }
    if (abs >= 1_000_000) {
        return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}Jt`;
    }
    if (abs >= 1_000) {
        return `${sign}Rp ${Math.round(abs / 1_000)}Rb`;
    }
    return `${sign}Rp ${Math.round(abs).toLocaleString('id-ID')}`;
}

function formatTargetDate(iso: string | null): string {
    if (!iso) return '—';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const year = parts[0];
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (!year || !month || !day) return iso;
    return `${day}/${month}/${year}`;
}

/**
 * Compute nice rounded Y-axis ceiling & 3 equal step intervals (4 ticks: 0, s, 2s, 3s).
 */
function computeNiceYScale(rawMax: number): { max: number; ticks: number[] } {
    if (rawMax <= 0) {
        return { max: 150_000_000, ticks: [0, 50_000_000, 100_000_000, 150_000_000] };
    }
    const roughStep = rawMax / 3;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const normalized = roughStep / magnitude;
    let niceNormalized = 1;
    if (normalized <= 1) niceNormalized = 1;
    else if (normalized <= 1.5) niceNormalized = 1.5;
    else if (normalized <= 2) niceNormalized = 2;
    else if (normalized <= 2.5) niceNormalized = 2.5;
    else if (normalized <= 5) niceNormalized = 5;
    else niceNormalized = 10;

    const step = niceNormalized * magnitude;
    const max = step * 3;
    return {
        max,
        ticks: [0, step, step * 2, max],
    };
}

/**
 * Fritsch-Carlson monotone cubic Hermite spline path generator.
 * Produces smooth Holsite-style curves that stay strictly flat on zero runs without overshooting.
 */
function buildMonotoneSplinePath(pts: Array<{ x: number; y: number }>): string {
    const n = pts.length;
    if (n === 0) return '';
    if (n === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;

    const dx: number[] = [];
    const dy: number[] = [];
    const slopes: number[] = [];
    for (let i = 0; i < n - 1; i++) {
        const dxi = pts[i + 1].x - pts[i].x;
        const dyi = pts[i + 1].y - pts[i].y;
        dx.push(dxi);
        dy.push(dyi);
        slopes.push(dxi === 0 ? 0 : dyi / dxi);
    }

    const m: number[] = new Array(n).fill(0);
    m[0] = slopes[0];
    m[n - 1] = slopes[n - 2];

    for (let i = 1; i < n - 1; i++) {
        if (slopes[i - 1] * slopes[i] <= 0) {
            m[i] = 0;
        } else {
            m[i] = (slopes[i - 1] + slopes[i]) / 2;
        }
    }

    for (let i = 0; i < n - 1; i++) {
        if (slopes[i] === 0) {
            m[i] = 0;
            m[i + 1] = 0;
        } else {
            const alpha = m[i] / slopes[i];
            const beta = m[i + 1] / slopes[i];
            const h = Math.hypot(alpha, beta);
            if (h > 3) {
                const t = 3 / h;
                m[i] = t * alpha * slopes[i];
                m[i + 1] = t * beta * slopes[i];
            }
        }
    }

    let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
    for (let i = 0; i < n - 1; i++) {
        const step = dx[i] / 3;
        const cp1x = pts[i].x + step;
        const cp1y = pts[i].y + m[i] * step;
        const cp2x = pts[i + 1].x - step;
        const cp2y = pts[i + 1].y - m[i + 1] * step;
        d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
    }

    return d;
}

/**
 * Smoothly animate SVG numeric coordinates (crosshair X, dot Y, clipPath split X)
 * via requestAnimationFrame exponential damping so scrubbing glides at 60fps.
 */
function useGlidingValues(
    target: { x: number; yIn: number; yOut: number } | null,
): { x: number; yIn: number; yOut: number } | null {
    const [current, setCurrent] = useState<{ x: number; yIn: number; yOut: number } | null>(target);
    const currentRef = useRef<{ x: number; yIn: number; yOut: number } | null>(target);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        if (!target) {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
            currentRef.current = null;
            setCurrent(null);
            return;
        }

        // First appearance snaps directly to cursor's month; subsequent moves glide smoothly
        if (!currentRef.current) {
            currentRef.current = { ...target };
            setCurrent({ ...target });
            return;
        }

        const animate = () => {
            const cur = currentRef.current;
            if (!cur) return;
            const factor = 0.24;
            const nx = cur.x + (target.x - cur.x) * factor;
            const nyIn = cur.yIn + (target.yIn - cur.yIn) * factor;
            const nyOut = cur.yOut + (target.yOut - cur.yOut) * factor;

            const done =
                Math.abs(target.x - nx) < 0.35 &&
                Math.abs(target.yIn - nyIn) < 0.35 &&
                Math.abs(target.yOut - nyOut) < 0.35;

            const next = done ? { ...target } : { x: nx, yIn: nyIn, yOut: nyOut };
            currentRef.current = next;
            setCurrent(next);

            if (!done) {
                rafRef.current = requestAnimationFrame(animate);
            }
        };

        rafRef.current = requestAnimationFrame(animate);
        return () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        };
    }, [target?.x, target?.yIn, target?.yOut]);

    return current;
}

function KpiSparklineCard({
    title,
    value,
    href,
    accent,
    icon: Icon,
    series,
}: {
    title: string;
    value: number;
    href: string;
    accent: KpiAccent;
    icon: typeof Folder;
    series: SparklinePoint[];
}) {
    const theme = KPI_THEME[accent];
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

    const maxPositive = useMemo(() => {
        const positives = series.map((pt) => Math.max(0, pt.value));
        return Math.max(1, ...positives);
    }, [series]);

    const hoveredPoint = hoveredIdx !== null ? series[hoveredIdx] ?? null : null;
    const displayedValue = hoveredPoint ? hoveredPoint.value : value;

    return (
        <div
            onClick={() => router.visit(href)}
            onMouseLeave={() => setHoveredIdx(null)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    router.visit(href);
                }
            }}
            className={cn(
                'group relative flex cursor-pointer flex-col justify-between rounded-2xl border px-4 pt-3.5 pb-3 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(15,23,42,0.14)]',
                theme.card,
            )}
        >
            {/* Card Header */}
            <div className="flex items-center gap-2">
                <span
                    className={cn(
                        'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105',
                        theme.iconBox,
                    )}
                >
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.85} />
                </span>
                <span className="truncate text-[12px] font-medium text-slate-600">{title}</span>
            </div>

            {/* Big Rolling Odometer Numeral + Animated Month Suffix */}
            <div className="mt-2.5 flex min-h-[34px] items-baseline gap-2 overflow-hidden">
                <RollingRupiah
                    value={displayedValue}
                    className="text-[23px] font-light sm:text-[25px] 2xl:text-[27px]"
                />
                <span
                    className={cn(
                        'shrink-0 text-[11px] font-semibold transition-all duration-200',
                        theme.monthTag,
                        hoveredPoint
                            ? 'translate-y-0 opacity-100'
                            : 'pointer-events-none translate-y-1 opacity-0',
                    )}
                >
                    {hoveredPoint?.short_label ?? ''}
                </span>
            </div>

            {/* Interactive 6-Month Bar Sparkline with Full-Height Hover Slot */}
            <div
                className="mt-3"
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="grid h-[48px] grid-cols-6 items-end gap-1.5">
                    {series.map((pt, idx) => {
                        const positiveVal = Math.max(0, pt.value);
                        const hasHeight = positiveVal > 0;
                        const barHeight = hasHeight
                            ? Math.max(8, Math.round((positiveVal / maxPositive) * 38))
                            : 4;
                        const isHovered = hoveredIdx === idx;
                        const isDimmed = hoveredIdx !== null && !isHovered;

                        return (
                            <div
                                key={pt.month_key}
                                onMouseEnter={() => setHoveredIdx(idx)}
                                onClick={() => setHoveredIdx(isHovered ? null : idx)}
                                className={cn(
                                    'relative flex h-full cursor-pointer flex-col items-center justify-end rounded-t-[7px] rounded-b-[3px] transition-colors duration-200',
                                    isHovered ? theme.hoverSlot : 'bg-transparent',
                                )}
                            >
                                <div
                                    style={{ height: `${barHeight}px` }}
                                    className={cn(
                                        'w-full transition-all duration-200',
                                        hasHeight
                                            ? cn(
                                                  'rounded-t-[6px] rounded-b-[2px]',
                                                  isHovered
                                                      ? cn(theme.barHoverGradient, 'shadow-xs')
                                                      : theme.barGradient,
                                              )
                                            : cn('rounded-full', theme.zeroBar),
                                        isDimmed && 'opacity-30',
                                    )}
                                />
                            </div>
                        );
                    })}
                </div>
                <div className="mt-1.5 grid grid-cols-6 gap-1.5 text-center">
                    {series.map((pt, idx) => {
                        const isHovered = hoveredIdx === idx;
                        const isDimmed = hoveredIdx !== null && !isHovered;
                        return (
                            <span
                                key={`${pt.month_key}-lbl`}
                                onMouseEnter={() => setHoveredIdx(idx)}
                                className={cn(
                                    'cursor-pointer text-[10px] transition-all duration-150',
                                    isHovered
                                        ? 'font-semibold text-slate-900'
                                        : isDimmed
                                          ? 'font-medium text-slate-300'
                                          : 'font-medium text-slate-400',
                                )}
                            >
                                {pt.short_label}
                            </span>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

function CashflowAreaChart({ data }: { data: CashflowPoint[] }) {
    const uid = useId().replace(/:/g, '');
    const [rangeMonths, setRangeMonths] = useState<12 | 6>(12);
    const [showInflow, setShowInflow] = useState(true);
    const [showOutflow, setShowOutflow] = useState(true);
    const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);

    const visibleData = useMemo(
        () => (rangeMonths === 6 ? data.slice(-6) : data),
        [data, rangeMonths],
    );

    const chartWidth = 760;
    const chartHeight = 250;
    const pad = { top: 20, right: 26, bottom: 30, left: 48 };
    const plotW = chartWidth - pad.left - pad.right;
    const plotH = chartHeight - pad.top - pad.bottom;
    const baselineY = pad.top + plotH;

    const { max: yMax, ticks: yTicks } = useMemo(() => {
        const vals: number[] = [];
        visibleData.forEach((pt) => {
            if (showInflow) vals.push(pt.inflow);
            if (showOutflow) vals.push(pt.outflow);
        });
        return computeNiceYScale(Math.max(0, ...vals));
    }, [visibleData, showInflow, showOutflow]);

    const pointCoords = useMemo(() => {
        const count = visibleData.length;
        return visibleData.map((pt, idx) => {
            const x =
                count <= 1
                    ? pad.left + plotW / 2
                    : pad.left + (idx / (count - 1)) * plotW;
            const yIn = baselineY - (Math.max(0, pt.inflow) / yMax) * plotH;
            const yOut = baselineY - (Math.max(0, pt.outflow) / yMax) * plotH;
            return { pt, idx, x, yIn, yOut };
        });
    }, [visibleData, plotW, plotH, baselineY, yMax, pad.left]);

    // Gently extend curve flat to the right edge after the last month just like Holsite
    const extendedInflowPoints = useMemo(() => {
        const base = pointCoords.map((c) => ({ x: c.x, y: c.yIn }));
        if (base.length > 0) {
            base.push({ x: chartWidth - 2, y: base[base.length - 1].y });
        }
        return base;
    }, [pointCoords]);

    const extendedOutflowPoints = useMemo(() => {
        const base = pointCoords.map((c) => ({ x: c.x, y: c.yOut }));
        if (base.length > 0) {
            base.push({ x: chartWidth - 2, y: base[base.length - 1].y });
        }
        return base;
    }, [pointCoords]);

    const inflowLinePath = useMemo(
        () => buildMonotoneSplinePath(extendedInflowPoints),
        [extendedInflowPoints],
    );
    const outflowLinePath = useMemo(
        () => buildMonotoneSplinePath(extendedOutflowPoints),
        [extendedOutflowPoints],
    );

    const inflowAreaPath = useMemo(() => {
        if (!inflowLinePath || extendedInflowPoints.length === 0) return '';
        const first = extendedInflowPoints[0];
        const last = extendedInflowPoints[extendedInflowPoints.length - 1];
        return `${inflowLinePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
    }, [inflowLinePath, extendedInflowPoints, baselineY]);

    const outflowAreaPath = useMemo(() => {
        if (!outflowLinePath || extendedOutflowPoints.length === 0) return '';
        const first = extendedOutflowPoints[0];
        const last = extendedOutflowPoints[extendedOutflowPoints.length - 1];
        return `${outflowLinePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
    }, [outflowLinePath, extendedOutflowPoints, baselineY]);

    const activeCoord = hoveredIdx !== null ? pointCoords[hoveredIdx] ?? null : null;
    const smoothPos = useGlidingValues(
        activeCoord
            ? { x: activeCoord.x, yIn: activeCoord.yIn, yOut: activeCoord.yOut }
            : null,
    );

    const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
        const svg = svgRef.current;
        if (!svg || pointCoords.length === 0) return;
        const rect = svg.getBoundingClientRect();
        if (rect.width <= 0) return;
        const relX = ((e.clientX - rect.left) / rect.width) * chartWidth;

        let nearestIdx = 0;
        let minDist = Infinity;
        for (let i = 0; i < pointCoords.length; i++) {
            const dist = Math.abs(pointCoords[i].x - relX);
            if (dist < minDist) {
                minDist = dist;
                nearestIdx = i;
            }
        }
        setHoveredIdx(nearestIdx);
    };

    const tooltipAlignLeft =
        activeCoord !== null && activeCoord.idx >= Math.max(1, visibleData.length - 4);

    // Position tooltip vertically near the midpoint of the active points, clamped safely inside the chart
    const tooltipTopPct = useMemo(() => {
        if (!smoothPos) return 30;
        const midY =
            showInflow && showOutflow
                ? (smoothPos.yIn + smoothPos.yOut) / 2
                : showInflow
                  ? smoothPos.yIn
                  : smoothPos.yOut;
        const clampedY = Math.min(Math.max(midY, 44), chartHeight - 86);
        return (clampedY / chartHeight) * 100;
    }, [smoothPos, showInflow, showOutflow]);

    const toggleSeries = (series: 'inflow' | 'outflow') => {
        if (series === 'inflow') {
            if (showInflow && !showOutflow) return;
            setShowInflow((v) => !v);
        } else {
            if (showOutflow && !showInflow) return;
            setShowOutflow((v) => !v);
        }
    };

    const renderCurves = (dimmed: boolean) => (
        <g opacity={dimmed ? 0.28 : 1} style={{ transition: 'opacity 180ms ease' }}>
            {showInflow && inflowAreaPath && (
                <>
                    <path d={inflowAreaPath} fill={`url(#inflowGrad-${uid})`} />
                    <path
                        d={inflowLinePath}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth={2.15}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </>
            )}
            {showOutflow && outflowAreaPath && (
                <>
                    <path d={outflowAreaPath} fill={`url(#outflowGrad-${uid})`} />
                    <path
                        d={outflowLinePath}
                        fill="none"
                        stroke="#E11D48"
                        strokeWidth={2.15}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </>
            )}
        </g>
    );

    return (
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)] lg:col-span-8">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
                        <BarChart3 className="h-4 w-4" strokeWidth={1.85} />
                    </span>
                    <div>
                        <h2 className="text-[15px] font-bold tracking-tight text-slate-900">
                            Arus Kas Perusahaan
                        </h2>
                        <p className="text-[11.5px] text-slate-400">
                            Termin Klien vs Pengeluaran — {rangeMonths} Bulan Terakhir
                        </p>
                    </div>
                </div>

                <div className="inline-flex rounded-full bg-slate-100 p-0.5 text-[11px] font-semibold">
                    {([12, 6] as const).map((m) => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => {
                                setRangeMonths(m);
                                setHoveredIdx(null);
                            }}
                            className={cn(
                                'rounded-full px-2.5 py-1 transition',
                                rangeMonths === m
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-500 hover:text-slate-800',
                            )}
                        >
                            {m} Bln
                        </button>
                    ))}
                </div>
            </div>

            {/* Interactive SVG Area Chart with Left-Vivid / Right-Dimmed Split & Gliding Crosshair */}
            <div
                className="relative mt-4 w-full select-none"
                onMouseLeave={() => setHoveredIdx(null)}
            >
                <svg
                    ref={svgRef}
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                    onMouseMove={handlePointerMove}
                    onClick={handlePointerMove}
                    className="h-[225px] w-full cursor-crosshair overflow-visible sm:h-[250px]"
                    role="img"
                    aria-label="Grafik Arus Kas Perusahaan"
                >
                    <defs>
                        <linearGradient id={`inflowGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#10B981" stopOpacity="0.26" />
                            <stop offset="85%" stopColor="#10B981" stopOpacity="0.03" />
                            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id={`outflowGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#E11D48" stopOpacity="0.19" />
                            <stop offset="85%" stopColor="#E11D48" stopOpacity="0.02" />
                            <stop offset="100%" stopColor="#E11D48" stopOpacity="0" />
                        </linearGradient>
                        {smoothPos && (
                            <>
                                <clipPath id={`pastClip-${uid}`}>
                                    <rect
                                        x={0}
                                        y={0}
                                        width={Math.max(0, smoothPos.x)}
                                        height={chartHeight}
                                    />
                                </clipPath>
                                <clipPath id={`futureClip-${uid}`}>
                                    <rect
                                        x={smoothPos.x}
                                        y={0}
                                        width={Math.max(0, chartWidth - smoothPos.x)}
                                        height={chartHeight}
                                    />
                                </clipPath>
                            </>
                        )}
                    </defs>

                    {/* Horizontal Dashed Gridlines + Y-axis labels */}
                    {yTicks.map((tick, i) => {
                        const y = baselineY - (tick / yMax) * plotH;
                        return (
                            <g key={i}>
                                <line
                                    x1={pad.left}
                                    y1={y}
                                    x2={chartWidth - 2}
                                    y2={y}
                                    stroke={tick === 0 ? '#E2E8F0' : '#EBF0F6'}
                                    strokeDasharray={tick === 0 ? undefined : '3 4'}
                                    strokeWidth={1}
                                />
                                <text
                                    x={pad.left - 10}
                                    y={y + 3.5}
                                    textAnchor="end"
                                    className="font-num fill-slate-400 text-[10px]"
                                >
                                    {formatAxisRp(tick)}
                                </text>
                            </g>
                        );
                    })}

                    {/* Curves: Full vivid when idle; Left vivid + Right softly dimmed when scrubbing! */}
                    {smoothPos ? (
                        <>
                            <g clipPath={`url(#pastClip-${uid})`}>{renderCurves(false)}</g>
                            <g clipPath={`url(#futureClip-${uid})`}>{renderCurves(true)}</g>
                        </>
                    ) : (
                        renderCurves(false)
                    )}

                    {/* Gliding Vertical Crosshair + Active Glowing Dots */}
                    {smoothPos && (
                        <g className="pointer-events-none">
                            <line
                                x1={smoothPos.x}
                                y1={pad.top - 4}
                                x2={smoothPos.x}
                                y2={baselineY}
                                stroke="#CBD5E1"
                                strokeDasharray="3 3"
                                strokeWidth={1.25}
                            />
                            {showInflow && (
                                <>
                                    <circle
                                        cx={smoothPos.x}
                                        cy={smoothPos.yIn}
                                        r={7.5}
                                        fill="#10B981"
                                        opacity={0.18}
                                    />
                                    <circle
                                        cx={smoothPos.x}
                                        cy={smoothPos.yIn}
                                        r={4}
                                        fill="#10B981"
                                        stroke="#FFFFFF"
                                        strokeWidth={1.8}
                                    />
                                </>
                            )}
                            {showOutflow && (
                                <>
                                    <circle
                                        cx={smoothPos.x}
                                        cy={smoothPos.yOut}
                                        r={7.5}
                                        fill="#E11D48"
                                        opacity={0.18}
                                    />
                                    <circle
                                        cx={smoothPos.x}
                                        cy={smoothPos.yOut}
                                        r={4}
                                        fill="#E11D48"
                                        stroke="#FFFFFF"
                                        strokeWidth={1.8}
                                    />
                                </>
                            )}
                        </g>
                    )}

                    {/* X-axis Month Labels */}
                    {pointCoords.map((c) => {
                        const isHovered = hoveredIdx === c.idx;
                        return (
                            <text
                                key={c.pt.month_key}
                                x={c.x}
                                y={chartHeight - 6}
                                textAnchor="middle"
                                className={cn(
                                    'text-[10.5px] transition-colors duration-150',
                                    isHovered
                                        ? 'fill-slate-900 font-bold'
                                        : 'fill-slate-400 font-medium',
                                )}
                            >
                                {c.pt.short_label}
                            </text>
                        );
                    })}
                </svg>

                {/* Gliding Holsite Glass Tooltip */}
                {activeCoord && smoothPos && (
                    <div
                        style={{
                            left: `${(smoothPos.x / chartWidth) * 100}%`,
                            top: `${tooltipTopPct}%`,
                        }}
                        className={cn(
                            'pointer-events-none absolute z-10 w-[188px] -translate-y-1/2 rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 shadow-[0_10px_28px_-8px_rgba(15,23,42,0.16)] backdrop-blur-md transition-[transform,opacity] duration-150 ease-out',
                            tooltipAlignLeft
                                ? '-translate-x-[calc(100%+16px)]'
                                : 'translate-x-4',
                        )}
                    >
                        <div className="flex items-center justify-between gap-2 pb-1.5">
                            <span className="text-[11px] font-medium text-slate-400">
                                {activeCoord.pt.short_label}
                            </span>
                            <span
                                className={cn(
                                    'font-num text-[10px] font-semibold',
                                    activeCoord.pt.net >= 0 ? 'text-emerald-600' : 'text-rose-600',
                                )}
                            >
                                {activeCoord.pt.net >= 0 ? '+' : ''}
                                {formatTooltipCompactRp(activeCoord.pt.net)}
                            </span>
                        </div>
                        <div className="space-y-1 text-[11.5px]">
                            <div className="flex items-center justify-between gap-3">
                                <span className="flex items-center gap-1.5 text-slate-500">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                    Pemasukan
                                </span>
                                <span className="font-num font-bold text-slate-900">
                                    {formatTooltipCompactRp(activeCoord.pt.inflow)}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="flex items-center gap-1.5 text-slate-500">
                                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                                    Pengeluaran
                                </span>
                                <span className="font-num font-bold text-slate-900">
                                    {formatTooltipCompactRp(activeCoord.pt.outflow)}
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Interactive Centered Legend (Clickable to toggle series) */}
            <div className="mt-2 flex items-center justify-center gap-4">
                <button
                    type="button"
                    onClick={() => toggleSeries('inflow')}
                    className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition',
                        showInflow
                            ? 'text-slate-600 hover:bg-emerald-50 hover:text-slate-900'
                            : 'text-slate-400 line-through opacity-50 hover:opacity-80',
                    )}
                >
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    Pemasukan
                </button>
                <button
                    type="button"
                    onClick={() => toggleSeries('outflow')}
                    className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition',
                        showOutflow
                            ? 'text-slate-600 hover:bg-rose-50 hover:text-slate-900'
                            : 'text-slate-400 line-through opacity-50 hover:opacity-80',
                    )}
                >
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Pengeluaran
                </button>
            </div>
        </div>
    );
}

export default function ConstructionIndex({
    canViewFinancials,
    stats,
    kpiSparklines,
    projects,
    cashflow12m,
    attentionItems,
    upcomingEvents,
}: Props) {
    const { auth } = usePage<PageProps>().props;
    const firstName = (auth?.user?.name || 'Admin').split(' ')[0];

    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ongoing' | 'on_hold' | 'done'>('ongoing');
    const [attentionFilter, setAttentionFilter] = useState<'all' | 'debt' | 'termin'>('all');
    const [sortKey, setSortKey] = useState<SortKey>('estimated_budget');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

    const handleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortDir(key === 'name' || key === 'status' || key === 'due_date' ? 'asc' : 'desc');
        }
    };

    const statusCounts = useMemo(
        () => ({
            ongoing: projects.filter((p) => p.status === 'ongoing').length,
            on_hold: projects.filter((p) => p.status === 'on_hold').length,
            done: projects.filter((p) => p.status === 'done').length,
        }),
        [projects],
    );

    const filteredAndSortedProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = projects.filter((p) => {
            if (p.status !== statusFilter) return false;
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.client_name.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                (p.location || '').toLowerCase().includes(q)
            );
        });

        return [...filtered].sort((a, b) => {
            const mult = sortDir === 'asc' ? 1 : -1;
            switch (sortKey) {
                case 'name':
                    return a.name.localeCompare(b.name) * mult;
                case 'status':
                    return a.status.localeCompare(b.status) * mult;
                case 'due_date':
                    return (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31') * mult;
                case 'estimated_budget':
                    return ((a.estimated_budget ?? 0) - (b.estimated_budget ?? 0)) * mult;
                case 'total_expenses':
                    return ((a.total_expenses ?? 0) - (b.total_expenses ?? 0)) * mult;
                case 'est_margin':
                    return ((a.est_margin ?? 0) - (b.est_margin ?? 0)) * mult;
                default:
                    return 0;
            }
        });
    }, [projects, searchQuery, statusFilter, sortKey, sortDir]);

    const filteredAttention = useMemo(() => {
        if (attentionFilter === 'all') return attentionItems;
        return attentionItems.filter((it) => it.kind === attentionFilter);
    }, [attentionItems, attentionFilter]);

    const hasMixedAttention = useMemo(() => {
        const kinds = new Set(attentionItems.map((i) => i.kind));
        return kinds.has('debt') && kinds.has('termin');
    }, [attentionItems]);

    const renderSortIcon = (key: SortKey) => {
        if (sortKey !== key) {
            return <ArrowUpDown className="h-3 w-3 text-slate-300 transition group-hover/th:text-slate-500" />;
        }
        return sortDir === 'asc' ? (
            <ArrowUp className="h-3 w-3 text-[#1B3158]" />
        ) : (
            <ArrowDown className="h-3 w-3 text-[#1B3158]" />
        );
    };

    return (
        <ConstructionShell
            activeNav="dashboard"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari proyek, kode PRJ, klien, atau lokasi..."
            headerActions={
                canViewFinancials ? (
                    <Link
                        href={route('construction.projects.index')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B26A14]"
                    >
                        <FolderPlus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Proyek Baru</span>
                    </Link>
                ) : null
            }
        >
            <Head title="Dashboard — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Clean Executive Greeting Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 sm:text-2xl">
                            Dashboard
                        </h1>
                        <p className="mt-0.5 text-[13px] text-slate-500">
                            Selamat Datang, <span className="font-medium text-slate-700">{firstName}</span>
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={route('construction.purchases.index')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
                        >
                            <ShoppingCart className="h-3.5 w-3.5 text-[#1B3158]" />
                            Input Belanja / Bulk Nota
                        </Link>
                        {canViewFinancials && (
                            <Link
                                href={route('construction.master-data.index')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
                            >
                                <Database className="h-3.5 w-3.5 text-[#C97A1A]" />
                                Master Data
                            </Link>
                        )}
                    </div>
                </div>

                {/* 4 Holsite-Style Pastel Glow KPI Cards with Rolling Odometer Numbers & 6-Month Sparklines */}
                {canViewFinancials ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <KpiSparklineCard
                            title="Total Nilai Portofolio"
                            value={stats.total_contract_value}
                            href={route('construction.projects.index')}
                            accent="emerald"
                            icon={Folder}
                            series={kpiSparklines?.portfolio ?? []}
                        />
                        <KpiSparklineCard
                            title="Saldo Kas Utama"
                            value={stats.total_cash}
                            href={route('construction.finance.index')}
                            accent="sky"
                            icon={Wallet}
                            series={kpiSparklines?.cash ?? []}
                        />
                        <KpiSparklineCard
                            title="Total Piutang"
                            value={stats.total_receivable}
                            href={route('construction.debts.index')}
                            accent="amber"
                            icon={Clock}
                            series={kpiSparklines?.receivable ?? []}
                        />
                        <KpiSparklineCard
                            title="Total Laba Berjalan"
                            value={stats.running_profit}
                            href={route('construction.finance.index')}
                            accent="violet"
                            icon={TrendingUp}
                            series={kpiSparklines?.profit ?? []}
                        />
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500">Proyek Ditugaskan</p>
                            <p className="font-num mt-2 text-2xl font-bold text-slate-900">
                                {stats.total_projects}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                                {stats.in_progress_count} sedang berjalan
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500">Rata-rata Progres</p>
                            <p className="font-num mt-2 text-2xl font-bold text-slate-900">
                                {stats.avg_progress_rate}%
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                                {stats.completed_count} proyek selesai
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500">Site Visit Hari Ini</p>
                            <p className="font-num mt-2 text-2xl font-bold text-slate-900">
                                {stats.today_site_visits}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">Absensi lapangan aktif</p>
                        </div>
                    </div>
                )}

                {/* Middle Row: Smooth Gliding Cashflow Spline Chart + Butuh Perhatian */}
                {canViewFinancials && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <CashflowAreaChart data={cashflow12m} />

                        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)] lg:col-span-4">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
                                        <AlertCircle className="h-4 w-4" strokeWidth={1.85} />
                                    </span>
                                    <h2 className="text-[15px] font-bold tracking-tight text-slate-900">
                                        Butuh Perhatian
                                    </h2>
                                </div>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                        attentionItems.length === 0
                                            ? 'bg-slate-100 text-slate-500'
                                            : attentionItems.some((i) => i.severity === 'danger')
                                              ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                              : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                                    )}
                                >
                                    {attentionItems.length} item
                                </span>
                            </div>

                            {hasMixedAttention && (
                                <div className="mt-3 flex items-center gap-1.5">
                                    {[
                                        { key: 'all' as const, label: 'Semua' },
                                        { key: 'debt' as const, label: 'Hutang' },
                                        { key: 'termin' as const, label: 'Termin' },
                                    ].map((tab) => (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setAttentionFilter(tab.key)}
                                            className={cn(
                                                'rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold transition',
                                                attentionFilter === tab.key
                                                    ? 'bg-[#12203B] text-white'
                                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70',
                                            )}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="mt-4 flex flex-1 flex-col">
                                {filteredAttention.length === 0 ? (
                                    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                                        <p className="text-[13px] font-medium text-slate-500">
                                            Semua aman.
                                        </p>
                                        <p className="mt-1 text-[12px] text-slate-400">
                                            Tidak ada peringatan mendesak saat ini.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="max-h-[245px] space-y-2 overflow-y-auto pr-0.5">
                                        {filteredAttention.map((item) => (
                                            <Link
                                                key={item.id}
                                                href={item.url}
                                                className={cn(
                                                    'group/alert flex items-center justify-between gap-2.5 rounded-xl border p-3 transition-all duration-150 hover:-translate-y-[1px] hover:shadow-xs',
                                                    item.severity === 'danger'
                                                        ? 'border-rose-200/80 bg-rose-50/50 hover:border-rose-300 hover:bg-rose-50'
                                                        : 'border-amber-200/80 bg-amber-50/50 hover:border-amber-300 hover:bg-amber-50',
                                                )}
                                            >
                                                <div className="flex min-w-0 items-start gap-2.5">
                                                    <span
                                                        className={cn(
                                                            'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                                                            item.severity === 'danger'
                                                                ? 'bg-rose-500'
                                                                : 'bg-amber-500',
                                                        )}
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-semibold text-slate-900">
                                                            {item.title}
                                                        </p>
                                                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                                            {item.subtitle}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex shrink-0 items-center gap-1">
                                                    <span className="font-num text-[11.5px] font-bold text-slate-900">
                                                        {formatCompactRp(item.amount)}
                                                    </span>
                                                    <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition group-hover/alert:translate-x-0.5 group-hover/alert:text-slate-600" />
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {upcomingEvents.length > 0 && (
                                <div className="mt-3 border-t border-slate-100 pt-3">
                                    <p className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-slate-400 uppercase">
                                        <CalendarClock className="h-3 w-3" /> Agenda Site Visit Terdekat
                                    </p>
                                    <div className="space-y-1.5">
                                        {upcomingEvents.slice(0, 2).map((ev) => (
                                            <div
                                                key={ev.id}
                                                className="flex items-center justify-between gap-2 text-[11.5px] text-slate-600"
                                            >
                                                <span className="truncate font-medium">{ev.title}</span>
                                                <span className="font-num shrink-0 text-[10.5px] text-slate-400">
                                                    {ev.date} · {ev.time}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Bottom Operational Projects Sortable Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)]">
                    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/70">
                                <Building2 className="h-4 w-4" strokeWidth={1.85} />
                            </span>
                            <h2 className="text-[15px] font-bold tracking-tight text-slate-900">
                                Status Operasional Proyek Berjalan
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="inline-flex rounded-full bg-slate-100/90 p-0.5 text-[11px]">
                                {(
                                    [
                                        { key: 'ongoing', label: 'Aktif', count: statusCounts.ongoing },
                                        { key: 'on_hold', label: 'Ditahan', count: statusCounts.on_hold },
                                        { key: 'done', label: 'Selesai', count: statusCounts.done },
                                    ] as const
                                ).map((f) => (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setStatusFilter(f.key)}
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition',
                                            statusFilter === f.key
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-800',
                                        )}
                                    >
                                        <span>{f.label}</span>
                                        <span
                                            className={cn(
                                                'font-num text-[10px]',
                                                statusFilter === f.key
                                                    ? 'text-slate-500'
                                                    : 'text-slate-400',
                                            )}
                                        >
                                            {f.count}
                                        </span>
                                    </button>
                                ))}
                            </div>
                            <Link
                                href={route('construction.projects.index')}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900"
                            >
                                Lihat Semua Proyek
                            </Link>
                        </div>
                    </div>

                    <div className="overflow-x-auto px-4 pb-4">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="rounded-xl bg-slate-50/90 text-[10.5px] font-semibold tracking-wider text-slate-400 uppercase">
                                    <th className="rounded-l-xl px-4 py-3">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('name')}
                                            className="group/th inline-flex items-center gap-1.5 transition hover:text-slate-700"
                                        >
                                            <span>PROYEK &amp; KLIEN</span>
                                            {renderSortIcon('name')}
                                        </button>
                                    </th>
                                    {canViewFinancials && (
                                        <>
                                            <th className="px-4 py-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSort('estimated_budget')}
                                                    className="group/th inline-flex items-center gap-1.5 transition hover:text-slate-700"
                                                >
                                                    <span>NILAI KONTRAK</span>
                                                    {renderSortIcon('estimated_budget')}
                                                </button>
                                            </th>
                                            <th className="px-4 py-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSort('total_expenses')}
                                                    className="group/th inline-flex items-center gap-1.5 transition hover:text-slate-700"
                                                >
                                                    <span>TERPAKAI</span>
                                                    {renderSortIcon('total_expenses')}
                                                </button>
                                            </th>
                                            <th className="px-4 py-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleSort('est_margin')}
                                                    className="group/th inline-flex items-center gap-1.5 transition hover:text-slate-700"
                                                >
                                                    <span>EST. MARGIN</span>
                                                    {renderSortIcon('est_margin')}
                                                </button>
                                            </th>
                                        </>
                                    )}
                                    <th className="px-4 py-3">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('due_date')}
                                            className="group/th inline-flex items-center gap-1.5 transition hover:text-slate-700"
                                        >
                                            <span>TARGET</span>
                                            {renderSortIcon('due_date')}
                                        </button>
                                    </th>
                                    <th className="rounded-r-xl px-4 py-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('status')}
                                            className="group/th ml-auto inline-flex items-center gap-1.5 transition hover:text-slate-700"
                                        >
                                            <span>STATUS</span>
                                            {renderSortIcon('status')}
                                        </button>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredAndSortedProjects.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={canViewFinancials ? 6 : 3}
                                            className="px-4 py-10 text-center text-slate-400"
                                        >
                                            {searchQuery.trim() ? (
                                                <>
                                                    Tidak ada proyek berstatus{' '}
                                                    <strong className="font-semibold text-slate-600">
                                                        {statusFilter === 'ongoing'
                                                            ? 'Aktif'
                                                            : statusFilter === 'on_hold'
                                                              ? 'Ditahan'
                                                              : 'Selesai'}
                                                    </strong>{' '}
                                                    yang cocok dengan &ldquo;{searchQuery.trim()}&rdquo;.
                                                </>
                                            ) : statusFilter === 'ongoing' ? (
                                                <>
                                                    Belum ada proyek berstatus Aktif. Klik{' '}
                                                    <Link
                                                        href={route('construction.projects.index')}
                                                        className="font-semibold text-[#1B3158] underline"
                                                    >
                                                        Proyek Baru
                                                    </Link>{' '}
                                                    untuk mulai mencatat proyek lapangan.
                                                </>
                                            ) : (
                                                <>
                                                    Belum ada proyek berstatus{' '}
                                                    {statusFilter === 'on_hold' ? 'Ditahan' : 'Selesai'}.
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ) : (
                                    filteredAndSortedProjects.map((p) => {
                                        const stMeta =
                                            PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                                        return (
                                            <tr
                                                key={p.id}
                                                onClick={() =>
                                                    router.visit(route('construction.projects.show', p.id))
                                                }
                                                className="group/row cursor-pointer transition-colors hover:bg-sky-50/45"
                                            >
                                                <td className="px-4 py-4">
                                                    <div className="font-semibold text-slate-900 transition-colors group-hover/row:text-[#1B3158]">
                                                        {p.name}
                                                    </div>
                                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                                                        <span>{p.client_name}</span>
                                                        <span>•</span>
                                                        <span className="font-mono text-[10.5px] font-medium text-slate-500">
                                                            {p.project_code}
                                                        </span>
                                                        {p.progress_percent > 0 && (
                                                            <>
                                                                <span>•</span>
                                                                <span className="font-num text-emerald-600">
                                                                    Progres {p.progress_percent}%
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </td>
                                                {canViewFinancials && (
                                                    <>
                                                        <td className="font-num px-4 py-4">
                                                            <div className="font-semibold text-slate-900">
                                                                {formatRp(p.estimated_budget)}
                                                            </div>
                                                            <div className="mt-0.5 text-[10.5px] text-slate-400">
                                                                Termin masuk {p.billing_percent ?? 0}%
                                                            </div>
                                                        </td>
                                                        <td className="font-num px-4 py-4">
                                                            <div className="font-semibold text-slate-800">
                                                                {formatRp(p.total_expenses)}
                                                            </div>
                                                            {(p.unpaid_payables ?? 0) > 0 && (
                                                                <div className="mt-0.5 text-[10.5px] text-rose-600">
                                                                    +Hutang {formatCompactRp(p.unpaid_payables)}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="font-num px-4 py-4">
                                                            <div
                                                                className={cn(
                                                                    'font-bold',
                                                                    (p.est_margin ?? 0) < 0
                                                                        ? 'text-rose-600'
                                                                        : (p.est_margin_percent ?? 0) < 15
                                                                          ? 'text-amber-600'
                                                                          : 'text-slate-900',
                                                                )}
                                                            >
                                                                {formatRp(p.est_margin)}
                                                            </div>
                                                            <div className="mt-0.5 text-[10.5px] text-slate-400">
                                                                {p.est_margin_percent ?? 0}% · {p.health}
                                                            </div>
                                                        </td>
                                                    </>
                                                )}
                                                <td className="font-num px-4 py-4 text-[12px] text-slate-600">
                                                    {formatTargetDate(p.due_date)}
                                                </td>
                                                <td className="px-4 py-4 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <span
                                                            className={cn(
                                                                'inline-flex items-center rounded-lg px-2.5 py-1 text-[11px] font-semibold',
                                                                p.status === 'ongoing'
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : stMeta.badgeClass,
                                                            )}
                                                        >
                                                            {stMeta.label}
                                                        </span>
                                                        <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition group-hover/row:translate-x-0.5 group-hover/row:text-[#1B3158]" />
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </ConstructionShell>
    );
}
