import * as React from 'react';
import { useState } from 'react';
import {
    Activity,
    ArrowLeft,
    Banknote,
    ChevronRight,
    MapPin,
    PieChart,
    Receipt,
    TrendingUp,
    User,
    Wallet,
} from 'lucide-react';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

type OverviewTargetTab =
    | 'finance'
    | 'payments'
    | 'purchases'
    | 'debts'
    | 'attendance'
    | 'payroll'
    | 'subcontractors'
    | 'equipment'
    | 'daily-reports';

interface OverviewDebtRow {
    id: number;
    direction: 'payable' | 'receivable';
    counterparty_name: string;
    due_date_formatted: string | null;
    days_until_due?: number | null;
    is_overdue: boolean;
    remaining_amount: number;
}

interface OverviewTermRow {
    id: number;
    name: string;
    percentage: number;
    amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    target_date?: string | null;
    target_date_formatted: string | null;
}

interface OverviewActivityRow {
    tag: string;
    date_formatted: string;
    short_date?: string;
    title: string;
    amount: number;
    tab: OverviewTargetTab;
}

interface ProjectOverviewMetrics {
    contract_value: number;
    client_paid: number;
    billing_percent: number;
    client_receivable: number;
    total_inflow: number;
    total_expenses: number;
    unpaid_payables: number;
    due_soon_payables?: number;
    running_profit: number;
    est_margin: number;
    est_margin_percent: number;
    virtual_balance: number;
    free_cash: number;
    this_month_outflow: number;
    expense_by_category: Record<string, number>;
    health: string;
}

interface ProjectOverviewTabProps {
    project: {
        name: string;
        location: string | null;
        progress_percent: number;
    };
    metrics: ProjectOverviewMetrics | null;
    todayIso?: string;
    canViewFinancials: boolean;
    overviewMeta: {
        today_workers_present: number;
        weekly_avg_expense: number;
        pic_name: string | null;
    };
    debts?: OverviewDebtRow[];
    terms?: OverviewTermRow[];
    activityFeed?: OverviewActivityRow[];
    onBackToHub: () => void;
    onOpenModule: (tab: OverviewTargetTab) => void;
}

interface CategoryVisual {
    key: string;
    label: string;
    color: string;
    dotClass: string;
    targetTab: OverviewTargetTab;
}

const CATEGORY_VISUALS: CategoryVisual[] = [
    {
        key: 'pembelian_material',
        label: 'Pembelian Material',
        color: '#10B981',
        dotClass: 'bg-emerald-500',
        targetTab: 'purchases',
    },
    {
        key: 'gaji_upah',
        label: 'Gaji & Upah',
        color: '#3B82F6',
        dotClass: 'bg-blue-500',
        targetTab: 'payroll',
    },
    {
        key: 'subkon',
        label: 'Pekerjaan Subkon',
        color: '#8B5CF6',
        dotClass: 'bg-violet-500',
        targetTab: 'subcontractors',
    },
    {
        key: 'sewa_alat',
        label: 'Sewa Alat',
        color: '#06B6D4',
        dotClass: 'bg-cyan-500',
        targetTab: 'equipment',
    },
    {
        key: 'kasbon',
        label: 'Kasbon Pekerja',
        color: '#F59E0B',
        dotClass: 'bg-amber-500',
        targetTab: 'payroll',
    },
    {
        key: 'operasional',
        label: 'Operasional',
        color: '#F43F5E',
        dotClass: 'bg-rose-500',
        targetTab: 'finance',
    },
    {
        key: 'lainnya',
        label: 'Lainnya',
        color: '#94A3B8',
        dotClass: 'bg-slate-400',
        targetTab: 'finance',
    },
];

const formatNumberOnly = (val: number): string =>
    Math.round(Number(val || 0)).toLocaleString('id-ID');

const formatCurrencyDecimal = (val: number): string => {
    const n = Number(val || 0);
    return `Rp ${n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatPctId = (val: number): string =>
    `${val.toFixed(1).replace('.', ',')}%`;

const formatShortDayMonth = (iso: string | null | undefined, fallback: string | null): string => {
    if (!iso) {
        return fallback || '—';
    }
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const parts = iso.slice(0, 10).split('-');
    if (parts.length !== 3) {
        return fallback || iso;
    }
    const mIdx = Number(parts[1]) - 1;
    return `${Number(parts[2])} ${months[mIdx] ?? parts[1]}`;
};

export function ProjectOverviewTab({
    project,
    metrics,
    todayIso,
    canViewFinancials,
    overviewMeta,
    debts = [],
    terms = [],
    activityFeed = [],
    onBackToHub,
    onOpenModule,
}: ProjectOverviewTabProps) {
    const [debtTermTab, setDebtTermTab] = useState<'debts' | 'terms'>('debts');
    const [hoveredFundSeg, setHoveredFundSeg] = useState<'material' | 'operational' | 'remaining' | null>(null);
    const [hoveredCashSeg, setHoveredCashSeg] = useState<'used' | 'liability' | 'free' | null>(null);
    const [hoveredBillingSeg, setHoveredBillingSeg] = useState<'billed' | 'receivable' | null>(null);
    const [hoveredCatKey, setHoveredCatKey] = useState<string | null>(null);
    const [hoveredTermId, setHoveredTermId] = useState<number | null>(null);

    const effectiveToday = todayIso || new Date().toISOString().slice(0, 10);

    const header = (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={onBackToHub}
                    aria-label="Kembali ke Menu Proyek"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Overview Proyek
                    </h1>
                    <p className="text-xs text-slate-500">
                        Kondisi proyek, progress, cashflow, dan estimasi profit hari ini.
                    </p>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span className="max-w-[200px] truncate">{project.location || 'Lokasi belum diisi'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>{overviewMeta.pic_name || 'PIC belum ditunjuk'}</span>
                </span>
                <button
                    type="button"
                    onClick={() => onOpenModule('attendance')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-emerald-300 hover:bg-emerald-50/50"
                >
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span>{overviewMeta.today_workers_present} pekerja hari ini</span>
                </button>
            </div>
        </div>
    );

    if (!canViewFinancials || !metrics) {
        return (
            <div className="space-y-5">
                {header}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-600 shadow-sm">
                    Anda masuk sebagai tim lapangan untuk proyek <strong>{project.name}</strong>. Gunakan menu{' '}
                    <strong>Pembelian</strong> untuk mencatat nota belanja material dan <strong>Material Proyek</strong>{' '}
                    untuk melihat rekap material yang sudah masuk ke lokasi.
                </div>
            </div>
        );
    }

    // Row 1 proportional bar calculations & itemized breakdown
    const fundBase = Math.max(metrics.contract_value, metrics.total_inflow, 1);
    const cat = metrics.expense_by_category ?? {};
    const materialAmt = cat.pembelian_material ?? 0;
    const gajiAmt = (cat.gaji_upah ?? 0) + (cat.kasbon ?? 0);
    const subkonAmt = cat.subkon ?? 0;
    const sewaAlatAmt = cat.sewa_alat ?? 0;
    const opsLainnyaAmt = (cat.operasional ?? 0) + (cat.lainnya ?? 0);
    const operationalAmt = Math.max(0, metrics.total_expenses - materialAmt);
    const remainingFundAmt = Math.max(0, metrics.running_profit);

    const materialPct = (materialAmt / fundBase) * 100;
    const operationalPct = (operationalAmt / fundBase) * 100;
    const remainingPct = (remainingFundAmt / fundBase) * 100;

    const fundSegments = [
        {
            key: 'material' as const,
            label: 'Material',
            amount: materialAmt,
            pct: materialPct,
            barClass: 'bg-gradient-to-r from-emerald-500 to-emerald-400 text-white',
            dotClass: 'bg-emerald-500',
            minLabelPct: 5,
            leftPct: Math.min(82, Math.max(10, materialPct / 2)),
            rows: [{ label: 'Pembelian Material', value: materialAmt }],
        },
        {
            key: 'operational' as const,
            label: 'Operasional',
            amount: operationalAmt,
            pct: operationalPct,
            barClass: 'bg-gradient-to-r from-amber-400 to-amber-300 text-slate-900',
            dotClass: 'bg-amber-400',
            minLabelPct: 5,
            leftPct: Math.min(82, Math.max(14, materialPct + operationalPct / 2)),
            rows: [
                { label: 'Gaji', value: gajiAmt },
                { label: 'Subkon', value: subkonAmt },
                { label: 'Sewa Alat', value: sewaAlatAmt },
                { label: 'Operasional & Lainnya', value: opsLainnyaAmt },
                { label: 'PPh 4(2) Final', value: 0 },
            ],
        },
        {
            key: 'remaining' as const,
            label: 'Dana Tersisa',
            amount: remainingFundAmt,
            pct: remainingPct,
            barClass: 'bg-gradient-to-r from-sky-400 to-sky-300 text-white',
            dotClass: 'bg-sky-400',
            minLabelPct: 6,
            leftPct: Math.min(82, Math.max(18, materialPct + operationalPct + remainingPct / 2)),
            rows: [
                { label: 'Dana Masuk', value: metrics.total_inflow },
                { label: 'Total Keluar', value: metrics.total_expenses },
            ],
        },
    ].filter((s) => s.pct > 0);
    const activeFundTip = fundSegments.find((s) => s.key === hoveredFundSeg) ?? null;

    // Row 2 Left: Pemakaian Kas & Penagihan Kontrak bars
    const cashPool = Math.max(
        metrics.total_expenses + metrics.unpaid_payables + Math.max(0, metrics.free_cash),
        1,
    );
    const usedCashPct = (metrics.total_expenses / cashPool) * 100;
    const liabilityCashPct = (metrics.unpaid_payables / cashPool) * 100;
    const freeCashPct = (Math.max(0, metrics.free_cash) / cashPool) * 100;

    const cashSegments = [
        {
            key: 'used' as const,
            label: 'Terpakai',
            amount: metrics.total_expenses,
            pct: usedCashPct,
            barClass: 'bg-gradient-to-r from-rose-500 to-rose-400',
            dotClass: 'bg-rose-500',
            leftPct: Math.min(80, Math.max(14, usedCashPct / 2)),
        },
        {
            key: 'liability' as const,
            label: 'Tanggungan',
            amount: metrics.unpaid_payables,
            pct: liabilityCashPct,
            barClass: 'bg-gradient-to-r from-amber-300 to-amber-200',
            dotClass: 'bg-amber-400',
            leftPct: Math.min(80, Math.max(14, usedCashPct + liabilityCashPct / 2)),
        },
        {
            key: 'free' as const,
            label: 'Kas Bebas',
            amount: Math.max(0, metrics.free_cash),
            pct: freeCashPct,
            barClass: 'bg-gradient-to-r from-emerald-400 to-emerald-300',
            dotClass: 'bg-emerald-400',
            leftPct: Math.min(80, Math.max(14, usedCashPct + liabilityCashPct + freeCashPct / 2)),
        },
    ].filter((s) => s.pct > 0);
    const activeCashTip = cashSegments.find((s) => s.key === hoveredCashSeg) ?? null;

    const billingPool = Math.max(metrics.contract_value, metrics.client_paid, 1);
    const billedPct = Math.min(100, (metrics.client_paid / billingPool) * 100);
    const receivablePct = Math.max(0, 100 - billedPct);

    const billingSegments = [
        {
            key: 'billed' as const,
            label: 'Sudah Ditagih',
            amount: metrics.client_paid,
            pct: billedPct,
            barClass: 'bg-gradient-to-r from-emerald-500 to-emerald-400',
            dotClass: 'bg-emerald-500',
            leftPct: Math.min(80, Math.max(14, billedPct / 2)),
        },
        {
            key: 'receivable' as const,
            label: 'Piutang',
            amount: metrics.client_receivable,
            pct: receivablePct,
            barClass: 'bg-gradient-to-r from-sky-500 to-sky-400',
            dotClass: 'bg-sky-500',
            leftPct: Math.min(80, Math.max(14, billedPct + receivablePct / 2)),
        },
    ].filter((s) => s.pct > 0);
    const activeBillingTip = billingSegments.find((s) => s.key === hoveredBillingSeg) ?? null;

    // Row 2 Right: Expense Categories + Interactive Donut SVG
    const categoryRows = CATEGORY_VISUALS.map((c) => {
        const amount = metrics.expense_by_category?.[c.key] ?? 0;
        const pct = metrics.total_expenses > 0 ? (amount / metrics.total_expenses) * 100 : 0;
        return { ...c, amount, pct };
    }).sort((a, b) => b.amount - a.amount);

    const activeCategories = categoryRows.filter((c) => c.amount > 0);
    const hoveredCategory = activeCategories.find((c) => c.key === hoveredCatKey) ?? null;
    const radius = 46;
    const circumference = 2 * Math.PI * radius;
    const sliceGap = activeCategories.length > 1 ? 5 : 0;
    let cumulativeOffset = 0;

    const healthBadgeClass =
        metrics.health === 'Defisit'
            ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
            : metrics.health === 'Waspada'
              ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200';

    return (
        <div className="space-y-5">
            {header}

            {/* ROW 1: Ringkasan Dana Proyek (8 cols) + Nilai Kontrak & Laba Berjalan (4 cols) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-8">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <Wallet className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">Ringkasan Dana Proyek</h2>
                        </div>
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                            {Math.round(metrics.billing_percent)}%
                        </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:divide-x sm:divide-slate-100">
                        <div>
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-sm font-medium text-slate-400">Rp</span>
                                <span className="font-num text-3xl font-bold tracking-tight text-slate-900">
                                    {formatNumberOnly(metrics.total_inflow)}
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">Dana Masuk Bersih</p>
                        </div>
                        <div className="sm:pl-6">
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-sm font-medium text-slate-400">Rp</span>
                                <span
                                    className={cn(
                                        'font-num text-3xl font-bold tracking-tight',
                                        metrics.running_profit < 0 ? 'text-rose-600' : 'text-slate-900',
                                    )}
                                >
                                    {formatNumberOnly(metrics.running_profit)}
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">Dana Tersisa Proyek</p>
                        </div>
                    </div>

                    {/* Interactive Proportional Segmented Pill Bar + Floating Tooltip */}
                    <div className="mt-5 space-y-2.5">
                        <div
                            className="relative overflow-visible"
                            onMouseLeave={() => setHoveredFundSeg(null)}
                        >
                            {activeFundTip && (
                                <div
                                    style={{ left: `${activeFundTip.leftPct}%` }}
                                    className="pointer-events-none absolute bottom-full z-30 mb-2.5 w-60 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/98 p-3 text-[11px] shadow-xl backdrop-blur-xs"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                            <span className={cn('h-2 w-2 rounded-[3px]', activeFundTip.dotClass)} />
                                            {activeFundTip.label}
                                        </span>
                                        <span className="font-num font-bold text-slate-900">
                                            {formatRp(activeFundTip.amount)}
                                        </span>
                                    </div>
                                    <div className="mt-1 flex items-center justify-between text-slate-500">
                                        <span>Porsi</span>
                                        <span className="font-num font-semibold text-slate-700">
                                            {formatPctId(activeFundTip.pct)}
                                        </span>
                                    </div>
                                    <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                                        {activeFundTip.rows.map((r) => (
                                            <div key={r.label} className="flex items-center justify-between gap-2">
                                                <span className="text-slate-400">{r.label}</span>
                                                <span
                                                    className={cn(
                                                        'font-num font-medium',
                                                        r.value > 0 ? 'text-slate-700' : 'text-slate-400',
                                                    )}
                                                >
                                                    {formatRp(r.value)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex h-7 w-full gap-1 rounded-xl bg-slate-100/90 p-0.5">
                                {fundSegments.map((seg) => {
                                    const isHovered = hoveredFundSeg === seg.key;
                                    const isDimmed = hoveredFundSeg !== null && !isHovered;
                                    return (
                                        <button
                                            key={seg.key}
                                            type="button"
                                            onMouseEnter={() => setHoveredFundSeg(seg.key)}
                                            onFocus={() => setHoveredFundSeg(seg.key)}
                                            onBlur={() => setHoveredFundSeg(null)}
                                            style={{ width: `${Math.max(seg.pct, 3)}%` }}
                                            className={cn(
                                                'flex h-full cursor-pointer items-center justify-center rounded-lg px-1 text-[10px] font-bold transition-all duration-200 ease-out outline-none',
                                                seg.barClass,
                                                isHovered && 'z-10 scale-y-[1.14] shadow-sm brightness-105',
                                                isDimmed && 'opacity-35',
                                            )}
                                        >
                                            {seg.pct >= seg.minLabelPct ? formatPctId(seg.pct) : ''}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] font-medium text-slate-600">
                            {[
                                { key: 'material' as const, label: 'Material', dotClass: 'bg-emerald-500' },
                                { key: 'operational' as const, label: 'Operasional', dotClass: 'bg-amber-400' },
                                { key: 'remaining' as const, label: 'Dana Tersisa', dotClass: 'bg-sky-400' },
                            ].map((leg) => (
                                <button
                                    key={leg.key}
                                    type="button"
                                    onMouseEnter={() => setHoveredFundSeg(leg.key)}
                                    onMouseLeave={() => setHoveredFundSeg(null)}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 transition-opacity',
                                        hoveredFundSeg && hoveredFundSeg !== leg.key && 'opacity-40',
                                    )}
                                >
                                    <span className={cn('h-2 w-2 rounded-full', leg.dotClass)} />
                                    {leg.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Point 2: Compact right cards with icon inline with title */}
                <div className="flex flex-col gap-3.5 lg:col-span-4">
                    <div className="flex flex-1 flex-col justify-center rounded-2xl border border-sky-200/70 bg-gradient-to-tr from-white via-white to-sky-50/90 p-4 shadow-xs">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-100/80 text-sky-600">
                                <Banknote className="h-3.5 w-3.5" />
                            </span>
                            <p className="text-xs font-semibold text-slate-600">Nilai Kontrak</p>
                        </div>
                        <div className="mt-2 flex items-baseline gap-1.5">
                            <span className="text-xs font-medium text-slate-400">Rp</span>
                            <span className="font-num text-2xl font-bold tracking-tight text-slate-900">
                                {formatNumberOnly(metrics.contract_value)}
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Dibayar klien {Math.round(metrics.billing_percent)}% · sisa{' '}
                            <span className="font-num font-semibold text-slate-700">
                                {formatRp(metrics.client_receivable)}
                            </span>
                        </p>
                    </div>

                    <div className="flex flex-1 flex-col justify-center rounded-2xl border border-emerald-200/70 bg-gradient-to-tr from-white via-white to-emerald-50/90 p-4 shadow-xs">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600">
                                <TrendingUp className="h-3.5 w-3.5" />
                            </span>
                            <p className="text-xs font-semibold text-slate-600">Laba Berjalan</p>
                        </div>
                        <div className="mt-2 flex items-baseline gap-1.5">
                            <span className="text-xs font-medium text-slate-400">Rp</span>
                            <span
                                className={cn(
                                    'font-num text-2xl font-bold tracking-tight',
                                    metrics.running_profit < 0 ? 'text-rose-600' : 'text-slate-900',
                                )}
                            >
                                {formatNumberOnly(metrics.running_profit)}
                            </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Sejak awal proyek: uang dari klien – biaya proyek
                        </p>
                    </div>
                </div>
            </div>

            {/* ROW 2: Keuangan Proyek (left) + Pengeluaran per Kategori Donut (right) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Left: Keuangan Proyek */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <TrendingUp className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">Keuangan Proyek</h2>
                            </div>
                            <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-bold', healthBadgeClass)}>
                                {metrics.health}
                            </span>
                        </div>

                        {/* Center Hero */}
                        <div className="mt-6 text-center">
                            <div className="flex items-baseline justify-center gap-1.5">
                                <span className="text-base font-medium text-slate-400">Rp</span>
                                <span
                                    className={cn(
                                        'font-num text-4xl font-bold tracking-tight',
                                        metrics.est_margin < 0 ? 'text-rose-600' : 'text-slate-900',
                                    )}
                                >
                                    {formatNumberOnly(metrics.est_margin)}
                                </span>
                            </div>
                            <p className="mt-1.5 text-[10.5px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                                Estimasi Margin Proyek
                            </p>
                            <p className="mt-1 text-[11px] text-slate-400">
                                Nilai kontrak – seluruh biaya · {formatPctId(metrics.est_margin_percent)} dari nilai kontrak
                            </p>
                        </div>

                        {/* Point 4: Interactive Segmented Progress Bars with Hover Tooltips */}
                        <div className="mt-6 space-y-4">
                            <div onMouseLeave={() => setHoveredCashSeg(null)}>
                                <p className="mb-1.5 text-[10px] font-bold tracking-[0.1em] text-slate-400 uppercase">
                                    Pemakaian Kas
                                </p>
                                <div className="relative overflow-visible">
                                    {activeCashTip && (
                                        <div
                                            style={{ left: `${activeCashTip.leftPct}%` }}
                                            className="pointer-events-none absolute bottom-full z-30 mb-2.5 w-52 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/98 p-3 text-[11px] shadow-xl backdrop-blur-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                                    <span className={cn('h-2 w-2 rounded-[3px]', activeCashTip.dotClass)} />
                                                    {activeCashTip.label}
                                                </span>
                                                <span className="font-num font-bold text-slate-900">
                                                    {formatRp(activeCashTip.amount)}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex items-center justify-between text-slate-500">
                                                <span>Porsi</span>
                                                <span className="font-num font-semibold text-slate-700">
                                                    {formatPctId(activeCashTip.pct)}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                    <div className="flex h-3 w-full gap-1 rounded-full bg-slate-100 p-0.5">
                                        {cashSegments.map((seg) => {
                                            const isHovered = hoveredCashSeg === seg.key;
                                            const isDimmed = hoveredCashSeg !== null && !isHovered;
                                            return (
                                                <button
                                                    key={seg.key}
                                                    type="button"
                                                    aria-label={`${seg.label}: ${formatRp(seg.amount)}`}
                                                    onMouseEnter={() => setHoveredCashSeg(seg.key)}
                                                    style={{ width: `${Math.max(seg.pct, 2)}%` }}
                                                    className={cn(
                                                        'h-full cursor-pointer rounded-full transition-all duration-200 ease-out outline-none',
                                                        seg.barClass,
                                                        isHovered && 'scale-y-125 shadow-xs brightness-105',
                                                        isDimmed && 'opacity-30',
                                                    )}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="mt-1.5 flex items-center justify-center gap-4 text-[10.5px] text-slate-500">
                                    {[
                                        { key: 'used' as const, label: 'Terpakai', dot: 'bg-rose-400' },
                                        { key: 'liability' as const, label: 'Tanggungan', dot: 'bg-amber-300' },
                                        { key: 'free' as const, label: 'Kas Bebas', dot: 'bg-emerald-400' },
                                    ].map((l) => (
                                        <button
                                            key={l.key}
                                            type="button"
                                            onMouseEnter={() => setHoveredCashSeg(l.key)}
                                            onMouseLeave={() => setHoveredCashSeg(null)}
                                            className={cn(
                                                'inline-flex items-center gap-1 transition-opacity',
                                                hoveredCashSeg && hoveredCashSeg !== l.key && 'opacity-40',
                                            )}
                                        >
                                            <span className={cn('h-1.5 w-1.5 rounded-full', l.dot)} />
                                            {l.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div onMouseLeave={() => setHoveredBillingSeg(null)}>
                                <p className="mb-1.5 text-[10px] font-bold tracking-[0.1em] text-slate-400 uppercase">
                                    Penagihan Kontrak
                                </p>
                                <div className="relative overflow-visible">
                                    {activeBillingTip && (
                                        <div
                                            style={{ left: `${activeBillingTip.leftPct}%` }}
                                            className="pointer-events-none absolute bottom-full z-30 mb-2.5 w-52 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/98 p-3 text-[11px] shadow-xl backdrop-blur-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                                                    <span className={cn('h-2 w-2 rounded-[3px]', activeBillingTip.dotClass)} />
                                                    {activeBillingTip.label}
                                                </span>
                                                <span className="font-num font-bold text-slate-900">
                                                    {formatRp(activeBillingTip.amount)}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex items-center justify-between text-slate-500">
                                                <span>Porsi</span>
                                                <span className="font-num font-semibold text-slate-700">
                                                    {formatPctId(activeBillingTip.pct)}
                                                </span>
                                            </div>
                                        </div>
                                    )}
                                    <div className="flex h-3 w-full gap-1 rounded-full bg-slate-100 p-0.5">
                                        {billingSegments.map((seg) => {
                                            const isHovered = hoveredBillingSeg === seg.key;
                                            const isDimmed = hoveredBillingSeg !== null && !isHovered;
                                            return (
                                                <button
                                                    key={seg.key}
                                                    type="button"
                                                    aria-label={`${seg.label}: ${formatRp(seg.amount)}`}
                                                    onMouseEnter={() => setHoveredBillingSeg(seg.key)}
                                                    style={{ width: `${Math.max(seg.pct, 2)}%` }}
                                                    className={cn(
                                                        'h-full cursor-pointer rounded-full transition-all duration-200 ease-out outline-none',
                                                        seg.barClass,
                                                        isHovered && 'scale-y-125 shadow-xs brightness-105',
                                                        isDimmed && 'opacity-30',
                                                    )}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>
                                <div className="mt-1.5 flex items-center justify-center gap-4 text-[10.5px] text-slate-500">
                                    {[
                                        { key: 'billed' as const, label: 'Sudah Ditagih', dot: 'bg-emerald-500' },
                                        { key: 'receivable' as const, label: 'Piutang', dot: 'bg-sky-400' },
                                    ].map((l) => (
                                        <button
                                            key={l.key}
                                            type="button"
                                            onMouseEnter={() => setHoveredBillingSeg(l.key)}
                                            onMouseLeave={() => setHoveredBillingSeg(null)}
                                            className={cn(
                                                'inline-flex items-center gap-1 transition-opacity',
                                                hoveredBillingSeg && hoveredBillingSeg !== l.key && 'opacity-40',
                                            )}
                                        >
                                            <span className={cn('h-1.5 w-1.5 rounded-full', l.dot)} />
                                            {l.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 4 Clickable Summary Rows */}
                    <div className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
                        {[
                            {
                                label: 'Likuiditas Masuk',
                                amount: metrics.total_inflow,
                                dot: 'bg-emerald-500',
                                tab: 'payments' as OverviewTargetTab,
                            },
                            {
                                label: 'Pengeluaran',
                                amount: metrics.total_expenses,
                                dot: 'bg-rose-400',
                                tab: 'purchases' as OverviewTargetTab,
                            },
                            {
                                label: 'Hutang + Gaji Belum Dibayar',
                                amount: metrics.unpaid_payables,
                                dot: 'bg-amber-400',
                                tab: 'debts' as OverviewTargetTab,
                            },
                            {
                                label: 'Piutang Proyek',
                                amount: metrics.client_receivable,
                                dot: 'bg-sky-500',
                                tab: 'payments' as OverviewTargetTab,
                            },
                        ].map((row) => (
                            <button
                                key={row.label}
                                type="button"
                                onClick={() => onOpenModule(row.tab)}
                                className="group flex w-full items-center justify-between py-3 text-left text-xs transition hover:bg-slate-50/70"
                            >
                                <span className="inline-flex items-center gap-2.5 font-medium text-slate-600 group-hover:text-slate-900">
                                    <span className={cn('h-1.5 w-1.5 rounded-full', row.dot)} />
                                    {row.label}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="font-num font-bold text-slate-900">
                                        {formatRp(row.amount)}
                                    </span>
                                    <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Right: Pengeluaran per Kategori */}
                <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                    <div>
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                                    <PieChart className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">Pengeluaran per Kategori</h2>
                            </div>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                {activeCategories.length} kategori
                            </span>
                        </div>

                        {/* Point 5: Interactive Donut + Dynamic Center Label + Floating Tooltip */}
                        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
                            <div
                                className="relative flex h-[132px] w-[132px] shrink-0 items-center justify-center"
                                onMouseLeave={() => setHoveredCatKey(null)}
                            >
                                <svg width={132} height={132} viewBox="0 0 120 120" className="-rotate-90 overflow-visible">
                                    <circle
                                        cx="60"
                                        cy="60"
                                        r={radius}
                                        fill="none"
                                        stroke="#F1F5F9"
                                        strokeWidth="12"
                                    />
                                    {activeCategories.map((c) => {
                                        const rawDash = (c.pct / 100) * circumference;
                                        const dash = Math.max(0, rawDash - sliceGap);
                                        const offset = -cumulativeOffset;
                                        cumulativeOffset += rawDash;
                                        const isHovered = hoveredCatKey === c.key;
                                        const isDimmed = hoveredCatKey !== null && !isHovered;
                                        return (
                                            <circle
                                                key={c.key}
                                                cx="60"
                                                cy="60"
                                                r={radius}
                                                fill="none"
                                                stroke={c.color}
                                                strokeWidth={isHovered ? 15 : 12}
                                                strokeDasharray={`${dash} ${circumference}`}
                                                strokeDashoffset={offset}
                                                strokeLinecap={activeCategories.length > 1 ? 'round' : 'butt'}
                                                onMouseEnter={() => setHoveredCatKey(c.key)}
                                                style={{
                                                    opacity: isDimmed ? 0.25 : 1,
                                                    transition: 'opacity 200ms ease, stroke-width 200ms ease',
                                                }}
                                                className="cursor-pointer"
                                            />
                                        );
                                    })}
                                </svg>

                                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
                                    {hoveredCategory ? (
                                        <>
                                            <span className="font-num text-xl font-bold leading-none text-slate-900">
                                                {Math.round(hoveredCategory.pct)}
                                                <span className="text-xs font-semibold text-slate-400">%</span>
                                            </span>
                                            <span className="mt-1 line-clamp-2 text-[8.5px] font-bold leading-tight tracking-wider text-slate-500 uppercase">
                                                {hoveredCategory.label}
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <span className="font-num text-xl font-bold leading-none text-slate-900">
                                                {activeCategories.length}
                                            </span>
                                            <span className="mt-0.5 text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                                                Kategori
                                            </span>
                                        </>
                                    )}
                                </div>

                                {hoveredCategory && (
                                    <div className="pointer-events-none absolute top-full left-1/2 z-30 mt-2 w-56 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/98 p-3 text-[11px] shadow-xl backdrop-blur-xs sm:top-1/2 sm:left-full sm:mt-0 sm:ml-2 sm:translate-x-0 sm:-translate-y-1/2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-slate-700">
                                                <span
                                                    className="h-2 w-2 shrink-0 rounded-[3px]"
                                                    style={{ backgroundColor: hoveredCategory.color }}
                                                />
                                                <span className="truncate">{hoveredCategory.label}</span>
                                            </span>
                                            <span className="font-num shrink-0 font-bold text-slate-900">
                                                {formatRp(hoveredCategory.amount)}
                                            </span>
                                        </div>
                                        <div className="mt-1 flex items-center justify-between text-slate-500">
                                            <span>Porsi</span>
                                            <span className="font-num font-semibold text-slate-700">
                                                {Math.round(hoveredCategory.pct)}%
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="w-full min-w-0 flex-1">
                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-xs font-medium text-slate-400">Rp</span>
                                    <span className="font-num truncate text-2xl font-bold tracking-tight text-slate-900">
                                        {formatNumberOnly(metrics.total_expenses)}
                                    </span>
                                </div>
                                <p className="mt-0.5 text-[10px] font-bold tracking-[0.1em] text-slate-400 uppercase">
                                    Total Keluar
                                </p>

                                <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5">
                                    <p className="text-[10.5px] font-medium text-slate-500">Rata-rata / minggu</p>
                                    <p className="font-num mt-0.5 text-xs font-bold text-slate-900">
                                        {formatCurrencyDecimal(overviewMeta.weekly_avg_expense)}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Monthly Highlight Strip */}
                        <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs">
                            <span className="font-semibold text-slate-700">Total keluar bulan ini</span>
                            <span className="font-num font-bold text-slate-900">
                                {formatRp(metrics.this_month_outflow)}
                            </span>
                        </div>

                        {/* Sorted Category List (synced hover with Donut) */}
                        <div className="mt-3 divide-y divide-slate-100">
                            {categoryRows.map((c) => {
                                const isActiveHover = hoveredCatKey === c.key;
                                return (
                                    <button
                                        key={c.key}
                                        type="button"
                                        onMouseEnter={() => c.amount > 0 && setHoveredCatKey(c.key)}
                                        onMouseLeave={() => setHoveredCatKey(null)}
                                        onClick={() => onOpenModule(c.targetTab)}
                                        className={cn(
                                            'group flex w-full items-center justify-between rounded-lg px-1 py-2.5 text-left text-xs transition hover:bg-slate-50/90',
                                            isActiveHover && 'bg-slate-50',
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                'inline-flex items-center gap-2.5 font-medium',
                                                c.amount > 0 ? 'text-slate-700' : 'text-slate-400',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'h-1.5 w-1.5 rounded-full transition-transform',
                                                    c.amount > 0 ? c.dotClass : 'bg-slate-300',
                                                    isActiveHover && 'scale-150',
                                                )}
                                            />
                                            {c.label}
                                        </span>
                                        <span className="inline-flex items-center gap-3">
                                            <span className="font-num text-[11px] text-slate-400">
                                                {c.amount > 0 ? formatPctId(c.pct) : '0%'}
                                            </span>
                                            <span
                                                className={cn(
                                                    'font-num min-w-[92px] text-right font-bold',
                                                    c.amount > 0 ? 'text-slate-900' : 'text-slate-400',
                                                )}
                                            >
                                                {formatRp(c.amount)}
                                            </span>
                                            <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
                        <button
                            type="button"
                            onClick={() => onOpenModule('purchases')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-[#12203B]"
                        >
                            Lihat Pengeluaran
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* ROW 3: Termin & Hutang (Left) + Aktivitas Terakhir Timeline (Right) */}
            {(() => {
                const unpaidPayablesList = debts.filter(
                    (d) => d.direction === 'payable' && d.remaining_amount > 0,
                );
                const overdueDebts = unpaidPayablesList.filter((d) => d.is_overdue);
                const soonDebts = unpaidPayablesList.filter(
                    (d) => !d.is_overdue && d.days_until_due !== null && d.days_until_due !== undefined && d.days_until_due <= 7,
                );
                const laterDebts = unpaidPayablesList.filter(
                    (d) => !d.is_overdue && (d.days_until_due === null || d.days_until_due === undefined || d.days_until_due > 7),
                );

                // Point 6: Classify each termin with overdue status
                const enrichedTerms = terms.map((t) => {
                    const isPaid = t.status === 'paid';
                    const isOverdue = Boolean(!isPaid && t.target_date && t.target_date.slice(0, 10) < effectiveToday);
                    const isPartial = t.status === 'partial';
                    const shortDate = formatShortDayMonth(t.target_date, t.target_date_formatted);

                    let state: 'paid' | 'overdue' | 'partial' | 'upcoming' = 'upcoming';
                    let barClass = 'bg-gradient-to-r from-sky-400 to-sky-300';
                    let dotClass = 'bg-sky-400';
                    let statusTextClass = 'text-slate-400';
                    let statusText = shortDate;
                    let badgeClass = 'bg-sky-50 text-sky-700';
                    let badgeLabel = 'Terjadwal';

                    if (isPaid) {
                        state = 'paid';
                        barClass = 'bg-gradient-to-r from-emerald-500 to-emerald-400';
                        dotClass = 'bg-emerald-500';
                        statusTextClass = 'text-emerald-600';
                        statusText = 'Lunas';
                        badgeClass = 'bg-emerald-50 text-emerald-700';
                        badgeLabel = 'Lunas';
                    } else if (isOverdue) {
                        state = 'overdue';
                        barClass = 'bg-gradient-to-r from-rose-500 to-rose-400';
                        dotClass = 'bg-rose-500';
                        statusTextClass = 'text-rose-500';
                        statusText = isPartial ? `Sebagian · ${shortDate}` : `Lewat ${shortDate}`;
                        badgeClass = 'bg-rose-50 text-rose-600';
                        badgeLabel = isPartial ? 'Sebagian · Terlambat' : 'Terlambat';
                    } else if (isPartial) {
                        state = 'partial';
                        barClass = 'bg-gradient-to-r from-amber-400 to-amber-300';
                        dotClass = 'bg-amber-400';
                        statusTextClass = 'text-amber-700';
                        statusText = `Sebagian · ${shortDate}`;
                        badgeClass = 'bg-amber-50 text-amber-800';
                        badgeLabel = 'Sebagian';
                    }

                    return {
                        ...t,
                        state,
                        isOverdue,
                        barClass,
                        dotClass,
                        statusTextClass,
                        statusText,
                        badgeClass,
                        badgeLabel,
                    };
                });

                const overdueTermsCount = enrichedTerms.filter((t) => t.isOverdue).length;
                const totalTermsAmount = Math.max(
                    1,
                    enrichedTerms.reduce((sum, t) => sum + t.amount, 0),
                );
                let termLeftAcc = 0;
                const termsWithPos = enrichedTerms.map((t) => {
                    const widthPct = (t.amount / totalTermsAmount) * 100;
                    const leftPct = Math.min(80, Math.max(14, termLeftAcc + widthPct / 2));
                    termLeftAcc += widthPct;
                    return { ...t, widthPct, leftPct };
                });
                const hoveredTerm = termsWithPos.find((t) => t.id === hoveredTermId) ?? null;

                const termLegend = [
                    { state: 'overdue', label: 'Terlambat', dotClass: 'bg-rose-500' },
                    { state: 'partial', label: 'Sebagian', dotClass: 'bg-amber-400' },
                    { state: 'paid', label: 'Lunas', dotClass: 'bg-emerald-500' },
                    { state: 'upcoming', label: 'Terjadwal', dotClass: 'bg-sky-400' },
                ].filter((l) => enrichedTerms.some((t) => t.state === l.state));

                const debtGroups = [
                    {
                        key: 'overdue',
                        label: 'Lewat Jatuh Tempo',
                        dotClass: 'bg-rose-500',
                        textClass: 'text-rose-600',
                        items: overdueDebts,
                        total: overdueDebts.reduce((s, d) => s + d.remaining_amount, 0),
                    },
                    {
                        key: 'soon',
                        label: 'Dalam 7 Hari',
                        dotClass: 'bg-amber-400',
                        textClass: 'text-amber-700',
                        items: soonDebts,
                        total: soonDebts.reduce((s, d) => s + d.remaining_amount, 0),
                    },
                    {
                        key: 'later',
                        label: 'Nanti',
                        dotClass: 'bg-slate-400',
                        textClass: 'text-slate-500',
                        items: laterDebts,
                        total: laterDebts.reduce((s, d) => s + d.remaining_amount, 0),
                    },
                ].filter((g) => g.items.length > 0);

                const tagMeta: Record<string, { label: string; dotClass: string }> = {
                    PAYROLL: { label: 'Gaji Dibayar', dotClass: 'bg-sky-500' },
                    PURCHASE: { label: 'Pembelian Material', dotClass: 'bg-sky-400' },
                    PAYMENT: { label: 'Pembayaran Klien', dotClass: 'bg-emerald-500' },
                    KASBON: { label: 'Kasbon Pekerja', dotClass: 'bg-amber-500' },
                    LHP: { label: 'Laporan Harian', dotClass: 'bg-violet-500' },
                    SUBKON: { label: 'Pembayaran Subkon', dotClass: 'bg-indigo-500' },
                    EQUIPMENT: { label: 'Sewa Alat', dotClass: 'bg-cyan-500' },
                };

                return (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {/* Left: Termin & Hutang */}
                        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2.5">
                                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                            <Receipt className="h-4 w-4" />
                                        </span>
                                        <h2 className="text-sm font-bold text-slate-900">Termin &amp; Hutang</h2>
                                    </div>
                                    {debtTermTab === 'terms' && overdueTermsCount > 0 ? (
                                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600 ring-1 ring-rose-200/70">
                                            {overdueTermsCount} terlambat
                                        </span>
                                    ) : (
                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                            {debtTermTab === 'debts'
                                                ? `${unpaidPayablesList.length} tagihan`
                                                : `${terms.length} termin`}
                                        </span>
                                    )}
                                </div>

                                {/* 2-Pill Toggle Switcher */}
                                <div className="mt-4 grid grid-cols-2 rounded-full bg-slate-100/90 p-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => setDebtTermTab('debts')}
                                        className={cn(
                                            'rounded-full py-1.5 font-semibold transition',
                                            debtTermTab === 'debts'
                                                ? 'bg-white text-slate-900 shadow-xs'
                                                : 'text-slate-500 hover:text-slate-800',
                                        )}
                                    >
                                        Hutang &amp; Jatuh Tempo
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDebtTermTab('terms')}
                                        className={cn(
                                            'rounded-full py-1.5 font-semibold transition',
                                            debtTermTab === 'terms'
                                                ? 'bg-white text-[#0B66B8] shadow-xs'
                                                : 'text-slate-500 hover:text-slate-800',
                                        )}
                                    >
                                        Jadwal Termin Klien
                                    </button>
                                </div>

                                {debtTermTab === 'debts' ? (
                                    <div className="mt-5">
                                        <div className="text-center">
                                            <div className="flex items-baseline justify-center gap-1.5">
                                                <span className="text-sm font-medium text-slate-400">Rp</span>
                                                <span className="font-num text-3xl font-bold tracking-tight text-slate-900">
                                                    {formatNumberOnly(metrics.unpaid_payables)}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                                                Harus Dibayar
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-400">
                                                {formatRp(metrics.due_soon_payables ?? 0)} jatuh tempo dalam 7 hari
                                            </p>
                                        </div>

                                        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                                            {debtGroups.length === 0 ? (
                                                <p className="py-5 text-center text-xs text-slate-400">
                                                    Tidak ada hutang berjalan. Semua tagihan lunas!
                                                </p>
                                            ) : (
                                                debtGroups.map((group) => (
                                                    <div key={group.key} className="space-y-1.5">
                                                        <div className="flex items-center justify-between text-[11px]">
                                                            <span className={cn('inline-flex items-center gap-1.5 font-semibold', group.textClass)}>
                                                                <span className={cn('h-1.5 w-1.5 rounded-full', group.dotClass)} />
                                                                {group.label}
                                                            </span>
                                                            <span className="font-num font-semibold text-slate-700">
                                                                {formatRp(group.total)}
                                                            </span>
                                                        </div>
                                                        {group.items.slice(0, 4).map((d) => {
                                                            const dueLabel =
                                                                d.days_until_due === null || d.days_until_due === undefined
                                                                    ? d.due_date_formatted || '-'
                                                                    : d.days_until_due < 0
                                                                      ? `Lewat ${Math.abs(d.days_until_due)} hari`
                                                                      : d.days_until_due === 0
                                                                        ? 'Hari ini'
                                                                        : `${d.days_until_due} hari lagi`;
                                                            return (
                                                                <div
                                                                    key={d.id}
                                                                    className="flex items-center justify-between py-1.5 text-xs"
                                                                >
                                                                    <span className="inline-flex min-w-0 items-center gap-2 font-medium text-slate-700">
                                                                        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', group.dotClass)} />
                                                                        <span className="truncate">{d.counterparty_name}</span>
                                                                    </span>
                                                                    <span className="ml-3 flex shrink-0 items-center gap-2.5">
                                                                        <span className="text-[11px] text-slate-400">
                                                                            {dueLabel}
                                                                        </span>
                                                                        <span className="font-num font-bold text-slate-900">
                                                                            {formatRp(d.remaining_amount)}
                                                                        </span>
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    /* Point 6: Holsite Jadwal Termin Klien with Interactive Segmented Bar */
                                    <div className="mt-5">
                                        <div className="text-center">
                                            <div className="flex items-baseline justify-center gap-1.5">
                                                <span className="text-sm font-medium text-slate-400">Rp</span>
                                                <span className="font-num text-3xl font-bold tracking-tight text-slate-900">
                                                    {formatNumberOnly(metrics.client_paid)}
                                                </span>
                                            </div>
                                            <p className="mt-1 text-[10px] font-bold tracking-[0.12em] text-slate-400 uppercase">
                                                Sudah Diterima
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-400">
                                                {Math.round(metrics.billing_percent)}% dari nilai kontrak{' '}
                                                {formatRp(metrics.contract_value)}
                                            </p>
                                        </div>

                                        {termsWithPos.length === 0 ? (
                                            <p className="mt-5 border-t border-slate-100 py-6 text-center text-xs text-slate-400">
                                                Belum ada jadwal termin klien.
                                            </p>
                                        ) : (
                                            <div className="mt-5 space-y-3">
                                                {/* Interactive Segmented Termin Bar */}
                                                <div
                                                    className="relative overflow-visible"
                                                    onMouseLeave={() => setHoveredTermId(null)}
                                                >
                                                    {hoveredTerm && (
                                                        <div
                                                            style={{ left: `${hoveredTerm.leftPct}%` }}
                                                            className="pointer-events-none absolute bottom-full z-30 mb-2.5 w-60 -translate-x-1/2 rounded-xl border border-slate-200/90 bg-white/98 p-3 text-[11px] shadow-xl backdrop-blur-xs"
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="truncate font-bold text-slate-900">
                                                                    {hoveredTerm.name}
                                                                </span>
                                                                <span
                                                                    className={cn(
                                                                        'shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold',
                                                                        hoveredTerm.badgeClass,
                                                                    )}
                                                                >
                                                                    {hoveredTerm.badgeLabel}
                                                                </span>
                                                            </div>
                                                            <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-slate-400">Nominal</span>
                                                                    <span className="font-num font-bold text-slate-900">
                                                                        {formatRp(hoveredTerm.amount)}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-slate-400">Diterima</span>
                                                                    <span className="font-num font-semibold text-emerald-700">
                                                                        {formatRp(hoveredTerm.paid_amount)}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-slate-400">Sisa</span>
                                                                    <span className="font-num font-semibold text-rose-600">
                                                                        {formatRp(hoveredTerm.remaining_amount)}
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-slate-400">Target</span>
                                                                    <span className="font-medium text-slate-600">
                                                                        {hoveredTerm.target_date_formatted || 'Belum diatur'}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="flex h-3 w-full gap-1 rounded-full bg-slate-100 p-0.5">
                                                        {termsWithPos.map((t) => {
                                                            const isHovered = hoveredTermId === t.id;
                                                            const isDimmed = hoveredTermId !== null && !isHovered;
                                                            return (
                                                                <button
                                                                    key={t.id}
                                                                    type="button"
                                                                    aria-label={`${t.name}: ${formatRp(t.amount)}`}
                                                                    onMouseEnter={() => setHoveredTermId(t.id)}
                                                                    style={{ width: `${Math.max(t.widthPct, 4)}%` }}
                                                                    className={cn(
                                                                        'h-full cursor-pointer rounded-full transition-all duration-200 ease-out outline-none',
                                                                        t.barClass,
                                                                        isHovered && 'scale-y-125 shadow-xs brightness-105',
                                                                        isDimmed && 'opacity-30',
                                                                    )}
                                                                />
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* Legend dots */}
                                                {termLegend.length > 0 && (
                                                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
                                                        {termLegend.map((l) => (
                                                            <span key={l.state} className="inline-flex items-center gap-1.5">
                                                                <span className={cn('h-1.5 w-1.5 rounded-full', l.dotClass)} />
                                                                {l.label}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {/* Termin list synced with bar hover */}
                                                <div className="divide-y divide-slate-100 border-t border-slate-100">
                                                    {termsWithPos.map((t) => {
                                                        const isHovered = hoveredTermId === t.id;
                                                        return (
                                                            <div
                                                                key={t.id}
                                                                onMouseEnter={() => setHoveredTermId(t.id)}
                                                                onMouseLeave={() => setHoveredTermId(null)}
                                                                className={cn(
                                                                    'flex items-center justify-between rounded-lg px-1 py-2.5 text-xs transition',
                                                                    isHovered && 'bg-slate-50/90',
                                                                )}
                                                            >
                                                                <span className="inline-flex min-w-0 items-center gap-2.5 font-medium text-slate-700">
                                                                    <span
                                                                        className={cn(
                                                                            'h-1.5 w-1.5 shrink-0 rounded-full transition-transform',
                                                                            t.dotClass,
                                                                            isHovered && 'scale-150',
                                                                        )}
                                                                    />
                                                                    <span className="truncate">{t.name}</span>
                                                                </span>
                                                                <span className="ml-3 flex shrink-0 items-center gap-3">
                                                                    <span className={cn('text-[11px] font-medium', t.statusTextClass)}>
                                                                        {t.statusText}
                                                                    </span>
                                                                    <span className="font-num font-bold text-slate-900">
                                                                        {formatRp(t.amount)}
                                                                    </span>
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => onOpenModule(debtTermTab === 'debts' ? 'debts' : 'payments')}
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-[#12203B]"
                                >
                                    {debtTermTab === 'debts' ? 'Lihat Hutang' : 'Lihat Tagihan'}
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>

                        {/* Right: Aktivitas Terakhir Vertical Timeline */}
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                            <div className="mb-4 flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <Activity className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">Aktivitas Terakhir</h2>
                            </div>

                            {activityFeed.length === 0 ? (
                                <p className="py-12 text-center text-xs text-slate-400">
                                    Belum ada aktivitas transaksi atau laporan pada proyek ini.
                                </p>
                            ) : (
                                <div className="relative space-y-1">
                                    {activityFeed.slice(0, 6).map((a, idx, arr) => {
                                        const meta = tagMeta[a.tag] ?? { label: a.tag, dotClass: 'bg-sky-500' };
                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => onOpenModule(a.tab)}
                                                className="group relative flex w-full items-start gap-3 rounded-xl px-1 py-2.5 text-left transition hover:bg-slate-50/80"
                                            >
                                                <div className="relative flex flex-col items-center pt-1">
                                                    <span className={cn('z-10 h-2.5 w-2.5 rounded-full ring-4 ring-white', meta.dotClass)} />
                                                    {idx < arr.length - 1 && (
                                                        <span className="absolute top-3.5 h-12 w-px bg-slate-200" />
                                                    )}
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                                        {a.tag}
                                                    </p>
                                                    <p className="mt-0.5 text-xs font-bold text-slate-900">
                                                        {meta.label}
                                                    </p>
                                                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                                        {a.title}
                                                        {a.amount > 0 ? ` · ${formatRp(a.amount)}` : ''}
                                                    </p>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-1 pt-0.5 text-[11px] text-slate-400">
                                                    <span>{a.short_date || a.date_formatted}</span>
                                                    <ChevronRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500" />
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
