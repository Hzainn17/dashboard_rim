import * as React from 'react';
import { useMemo, useState } from 'react';
import {
    ArrowDownLeft,
    ArrowLeft,
    ArrowLeftRight,
    ArrowUpRight,
    Banknote,
    Calculator,
    ChevronLeft,
    ChevronRight,
    Database,
    Landmark,
    PieChart,
    Plus,
    Search,
    TrendingUp,
    Wallet,
    X,
} from 'lucide-react';
import {
    BankCardAccount,
    BankCardWallet,
} from '@/Components/construction/BankCardWallet';
import { formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectFinanceTransactionRow {
    id: number;
    ref_no: string;
    transaction_date?: string;
    transaction_date_formatted: string;
    type: 'income' | 'expense' | 'transfer' | 'allocation';
    category?: string;
    category_label: string;
    amount: number;
    description: string;
    account_id?: number;
    account_code?: string | null;
    account_name: string | null;
    account_type?: string | null;
    target_account_name: string | null;
    source_type: string | null;
}

export interface ProjectCashflowMonth {
    month_key: string;
    label: string;
    short_label?: string;
    inflow: number;
    outflow: number;
    receivable?: number;
    payable?: number;
    net: number;
    status: string;
}

interface ProjectFinanceTabProps {
    project: {
        id: number;
        project_code: string;
        name: string;
    };
    metrics: {
        virtual_balance: number;
        total_receivable: number;
        unpaid_payables: number;
        running_profit: number;
        total_inflow?: number;
        total_expenses?: number;
        this_month_inflow?: number;
        this_month_outflow?: number;
        petty_cash_balance?: number;
        petty_cash_topup_month?: number;
        petty_cash_outflow_month?: number;
    } | null;
    transactions: ProjectFinanceTransactionRow[];
    cashflow12m: ProjectCashflowMonth[];
    accounts: BankCardAccount[];
    categories: Record<string, string>;
    onBackToHub: () => void;
    onOpenTxModal: () => void;
    onOpenAddCardModal: () => void;
    onEditCard?: (account: BankCardAccount) => void;
    onOpenTopUpModal?: () => void;
    onOpenPettyExpenseModal?: () => void;
}

function niceAxisMax(maxVal: number): number {
    if (maxVal <= 0) {
        return 100_000_000;
    }
    const rough = maxVal * 1.18;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const normalized = rough / magnitude;
    if (normalized <= 1.5) {
        return 1.5 * magnitude;
    }
    if (normalized <= 2) {
        return 2 * magnitude;
    }
    if (normalized <= 3) {
        return 3 * magnitude;
    }
    if (normalized <= 5) {
        return 5 * magnitude;
    }
    if (normalized <= 7.5) {
        return 7.5 * magnitude;
    }
    return 10 * magnitude;
}

function formatAxisTick(val: number): string {
    if (val <= 0) {
        return '0';
    }
    if (val >= 1_000_000_000) {
        const b = val / 1_000_000_000;
        return `${Number.isInteger(b) ? b : b.toFixed(1)}M`;
    }
    if (val >= 1_000_000) {
        const m = val / 1_000_000;
        return `${Number.isInteger(m) ? m : m.toFixed(1)}Jt`;
    }
    if (val >= 1_000) {
        return `${Math.round(val / 1_000)}Rb`;
    }
    return String(Math.round(val));
}

function formatDonutCenter(val: number): { num: string; unit: string } {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    if (abs >= 1_000_000_000) {
        return { num: `${sign}${(abs / 1_000_000_000).toFixed(1)}`, unit: 'M' };
    }
    if (abs >= 1_000_000) {
        return { num: `${sign}${(abs / 1_000_000).toFixed(1)}`, unit: 'jt' };
    }
    if (abs >= 1_000) {
        return { num: `${sign}${Math.round(abs / 1_000)}`, unit: 'rb' };
    }
    return { num: `${sign}${Math.round(abs)}`, unit: '' };
}

function buildSmoothLinePath(
    pts: Array<{ x: number; y: number }>,
    topY: number,
    baseY: number,
): string {
    if (pts.length === 0) {
        return '';
    }
    if (pts.length === 1) {
        return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    }
    const clampY = (y: number) => Math.max(topY, Math.min(baseY, y));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const midX = (p0.x + p1.x) / 2;
        d += ` C ${midX.toFixed(1)} ${clampY(p0.y).toFixed(1)}, ${midX.toFixed(1)} ${clampY(p1.y).toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
}

export function ProjectFinanceTab({
    project,
    metrics,
    transactions,
    cashflow12m,
    accounts,
    categories,
    onBackToHub,
    onOpenTxModal,
    onOpenAddCardModal,
    onEditCard,
    onOpenTopUpModal,
    onOpenPettyExpenseModal,
}: ProjectFinanceTabProps) {
    const [subTab, setSubTab] = useState<'bank' | 'petty' | 'cashflow'>('bank');
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
    const [selectedPettyId, setSelectedPettyId] = useState<number | null>(null);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

    const bankAccounts = useMemo(
        () => accounts.filter((a) => a.account_type !== 'petty_cash'),
        [accounts],
    );

    const pettyCashAccounts = useMemo(
        () => accounts.filter((a) => a.account_type === 'petty_cash'),
        [accounts],
    );

    const selectedBankAccount = useMemo(
        () => bankAccounts.find((a) => a.id === selectedAccountId) ?? null,
        [bankAccounts, selectedAccountId],
    );

    const dateRangeSubtitle = useMemo(() => {
        if (cashflow12m.length === 0) {
            return 'Periode 12 bulan terakhir';
        }
        return `${cashflow12m[0].label} – ${cashflow12m[cashflow12m.length - 1].label}`;
    }, [cashflow12m]);

    const bankTx = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return transactions.filter((t) => {
            if (t.account_type === 'petty_cash') {
                return false;
            }
            if (selectedAccountId !== null && t.account_id !== selectedAccountId) {
                return false;
            }
            if (categoryFilter !== 'all' && t.category !== categoryFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                t.ref_no.toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q) ||
                (t.account_name || '').toLowerCase().includes(q) ||
                t.category_label.toLowerCase().includes(q)
            );
        });
    }, [transactions, selectedAccountId, categoryFilter, searchQuery]);

    const pettyTx = useMemo(() => {
        return transactions.filter((t) => {
            if (t.account_type !== 'petty_cash') {
                return false;
            }
            if (selectedPettyId !== null && t.account_id !== selectedPettyId) {
                return false;
            }
            return true;
        });
    }, [transactions, selectedPettyId]);

    const totalPages = Math.max(1, Math.ceil(bankTx.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const pagedBankTx = useMemo(() => {
        const start = (safePage - 1) * pageSize;
        return bankTx.slice(start, start + pageSize);
    }, [bankTx, safePage, pageSize]);

    const pageNumbers = useMemo(() => {
        const items: number[] = [];
        const start = Math.max(1, safePage - 2);
        const end = Math.min(totalPages, start + 4);
        for (let p = start; p <= end; p++) {
            items.push(p);
        }
        return items;
    }, [safePage, totalPages]);

    const handleSelectBankAccount = (id: number | null) => {
        setSelectedAccountId(id);
        setPage(1);
    };

    // Cashflow 12-month aggregates
    const total12mInflow = useMemo(
        () => cashflow12m.reduce((sum, m) => sum + m.inflow, 0),
        [cashflow12m],
    );
    const total12mOutflow = useMemo(
        () => cashflow12m.reduce((sum, m) => sum + m.outflow, 0),
        [cashflow12m],
    );
    const net12m = total12mInflow - total12mOutflow;
    const compInflow = total12mInflow > 0 ? total12mInflow : (metrics?.total_inflow ?? 0);
    const compOutflow = total12mOutflow > 0 ? total12mOutflow : (metrics?.total_expenses ?? 0);
    const compReceivable = metrics?.total_receivable ?? 0;
    const compPayable = metrics?.unpaid_payables ?? 0;
    const compTotal = compInflow + compReceivable + compOutflow + compPayable;

    const monthInflow = metrics?.this_month_inflow ?? 0;
    const monthOutflow = metrics?.this_month_outflow ?? 0;
    const monthNet = monthInflow - monthOutflow;

    // SVG Area chart geometry
    const chartW = 760;
    const chartH = 264;
    const padL = 52;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = chartW - padL - padR;
    const plotH = chartH - padT - padB;
    const baseY = padT + plotH;

    const maxSeriesVal = Math.max(
        0,
        ...cashflow12m.flatMap((m) => [m.inflow, m.outflow]),
    );
    const axisMax = niceAxisMax(maxSeriesVal);
    const yTicks = [0, axisMax / 3, (axisMax * 2) / 3, axisMax];

    const chartPoints = useMemo(() => {
        const count = Math.max(1, cashflow12m.length);
        return cashflow12m.map((m, idx) => {
            const x = count === 1 ? padL + plotW / 2 : padL + (idx / (count - 1)) * plotW;
            const yIn = baseY - (m.inflow / axisMax) * plotH;
            const yOut = baseY - (m.outflow / axisMax) * plotH;
            return { ...m, x, yIn, yOut };
        });
    }, [cashflow12m, axisMax, baseY, padL, plotH, plotW]);

    const inflowLinePath = buildSmoothLinePath(
        chartPoints.map((p) => ({ x: p.x, y: p.yIn })),
        padT,
        baseY,
    );
    const outflowLinePath = buildSmoothLinePath(
        chartPoints.map((p) => ({ x: p.x, y: p.yOut })),
        padT,
        baseY,
    );
    const inflowAreaPath =
        chartPoints.length > 0
            ? `${inflowLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
            : '';
    const outflowAreaPath =
        chartPoints.length > 0
            ? `${outflowLinePath} L ${chartPoints[chartPoints.length - 1].x.toFixed(1)} ${baseY.toFixed(1)} L ${chartPoints[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
            : '';

    const donutSegments = useMemo(() => {
        const raw = [
            { label: 'Pemasukan (Aktual)', value: compInflow, color: '#10B981' },
            { label: 'Piutang (Terhutang)', value: compReceivable, color: '#38BDF8' },
            { label: 'Pengeluaran (Aktual)', value: compOutflow, color: '#F43F5E' },
            { label: 'Hutang (Tagihan)', value: compPayable, color: '#F59E0B' },
        ];
        const radius = 56;
        const circumference = 2 * Math.PI * radius;
        let offset = 0;
        const arcs = raw.map((seg) => {
            const pct = compTotal > 0 ? seg.value / compTotal : 0;
            const dash = pct * circumference;
            const currentOffset = -offset;
            offset += dash;
            return { ...seg, dash, offset: currentOffset };
        });
        return { radius, circumference, arcs };
    }, [compInflow, compReceivable, compOutflow, compPayable, compTotal]);

    const donutCenter = formatDonutCenter(net12m);
    const hoveredPoint = hoveredMonthIdx !== null ? chartPoints[hoveredMonthIdx] ?? null : null;

    return (
        <div className="space-y-5">
            {/* Header */}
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
                        Keuangan Proyek
                    </h1>
                    <p className="text-xs text-slate-500">
                        Biaya, pemasukan, cashflow, dan estimasi keuntungan proyek.
                    </p>
                </div>
            </div>

            {/* DYNAMIC TOP KPI ROW (Switches per active subTab) */}
            {subTab === 'bank' && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-tr from-white via-white to-sky-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100/80 text-sky-600">
                                    <Wallet className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Total Saldo Proyek</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Real-time
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(metrics?.virtual_balance ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Dana tersedia di rekening bank proyek
                        </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-tr from-white via-white to-emerald-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600">
                                    <Banknote className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Piutang Proyek</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Piutang
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(metrics?.total_receivable ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Sisa tagihan klien + piutang lain (pinjaman ke kantor, kasbon, mutasi stok)
                        </p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-tr from-white via-white to-amber-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100/80 text-amber-600">
                                    <Landmark className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Hutang Proyek</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Hutang
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(metrics?.unpaid_payables ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Supplier, subkon, sewa &amp; pinjaman belum dibayar
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-tr from-white via-white to-rose-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100/80 text-rose-500">
                                    <TrendingUp className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Arus Kas Bersih</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Net
                            </span>
                        </div>
                        <p
                            className={cn(
                                'font-num mt-2.5 text-xl font-bold tracking-tight',
                                (metrics?.running_profit ?? 0) < 0 ? 'text-rose-700' : 'text-slate-900',
                            )}
                        >
                            {formatRp(metrics?.running_profit ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Pemasukan − Pengeluaran (tanpa perpindahan internal)
                        </p>
                    </div>
                </div>
            )}

            {subTab === 'petty' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-tr from-white via-white to-sky-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100/80 text-sky-600">
                                    <Wallet className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Saldo Kas Lapangan</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Real-time
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(metrics?.petty_cash_balance ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Dana kas lapangan proyek
                        </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-tr from-white via-white to-emerald-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600">
                                    <ArrowDownLeft className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Top-up Bulan Ini</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Pemasukan
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(metrics?.petty_cash_topup_month ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Total top-up bulan ini
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-tr from-white via-white to-rose-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100/80 text-rose-500">
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Pengeluaran Bulan Ini</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Pengeluaran
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(metrics?.petty_cash_outflow_month ?? 0)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Total pengeluaran bulan ini
                        </p>
                    </div>
                </div>
            )}

            {subTab === 'cashflow' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-tr from-white via-white to-emerald-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600">
                                    <ArrowDownLeft className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Total Inflow (Bulan Ini)</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Real-time
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(monthInflow)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Pemasukan proyek bulan berjalan
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-tr from-white via-white to-rose-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100/80 text-rose-500">
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Total Outflow (Bulan Ini)</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Real-time
                            </span>
                        </div>
                        <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                            {formatRp(monthOutflow)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Pengeluaran proyek bulan berjalan
                        </p>
                    </div>

                    <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-tr from-white via-white to-sky-50/80 p-4 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100/80 text-sky-600">
                                    <TrendingUp className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Net Cashflow</p>
                            </div>
                            <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                Real-time
                            </span>
                        </div>
                        <p
                            className={cn(
                                'font-num mt-2.5 text-xl font-bold tracking-tight',
                                monthNet < 0 ? 'text-rose-700' : 'text-slate-900',
                            )}
                        >
                            {formatRp(monthNet)}
                        </p>
                        <p className="mt-1 truncate text-[10.5px] text-slate-400">
                            Selisih arus kas bulan berjalan
                        </p>
                    </div>
                </div>
            )}

            {/* SUB-TAB BAR + CONTEXTUAL ACTIONS */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-slate-100/90 p-1">
                    {[
                        { key: 'bank', label: 'Mutasi Bank' },
                        { key: 'petty', label: 'Kas Lapangan' },
                        { key: 'cashflow', label: 'Cashflow' },
                    ].map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            onClick={() => {
                                setSubTab(t.key as typeof subTab);
                                setPage(1);
                            }}
                            className={cn(
                                'rounded-full border px-4 py-1.5 text-xs font-semibold transition',
                                subTab === t.key
                                    ? 'border-[#0B66B8] bg-white text-[#0B66B8] shadow-2xs ring-1 ring-[#0B66B8]/30'
                                    : 'border-transparent text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                {subTab === 'bank' && (
                    <button
                        type="button"
                        onClick={onOpenTxModal}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0B66B8] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09569C]"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Tambah Mutasi
                    </button>
                )}

                {subTab === 'petty' && (
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onOpenTopUpModal ?? onOpenTxModal}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
                        >
                            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                            Top Up
                        </button>
                        <button
                            type="button"
                            onClick={onOpenPettyExpenseModal ?? onOpenTxModal}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0B66B8] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#09569C]"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Catat Pengeluaran
                        </button>
                    </div>
                )}

                {subTab === 'cashflow' && (
                    <p className="text-[11px] font-medium text-slate-500">
                        Data hanya untuk proyek: <strong className="text-slate-700">{project.name}</strong>
                    </p>
                )}
            </div>

            {/* TAB 1: MUTASI BANK */}
            {subTab === 'bank' && (
                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_268px]">
                    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                    <ArrowLeftRight className="h-4 w-4" />
                                </span>
                                <div className="min-w-0">
                                    <h2 className="text-sm font-bold text-slate-900">Riwayat Mutasi Perusahaan</h2>
                                    <p className="text-[11px] text-slate-400">
                                        {dateRangeSubtitle}
                                        {selectedBankAccount && (
                                            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">
                                                {selectedBankAccount.name}
                                                <button
                                                    type="button"
                                                    onClick={() => handleSelectBankAccount(null)}
                                                    className="hover:text-sky-950"
                                                >
                                                    <X className="h-2.5 w-2.5" />
                                                </button>
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative flex items-center">
                                    <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setPage(1);
                                        }}
                                        placeholder="Cari transaksi, ket..."
                                        className="h-8 w-44 rounded-lg border border-slate-200 bg-slate-50/70 pr-2.5 pl-8 text-[11px] outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                    />
                                </div>
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => {
                                        setCategoryFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-[11px] font-medium text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
                                >
                                    <option value="all">Semua Kategori</option>
                                    {Object.entries(categories).map(([key, label]) => (
                                        <option key={key} value={key}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={selectedAccountId === null ? '' : String(selectedAccountId)}
                                    onChange={(e) =>
                                        handleSelectBankAccount(e.target.value ? Number(e.target.value) : null)
                                    }
                                    className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-[11px] font-medium text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
                                >
                                    <option value="">Semua Rekening</option>
                                    {bankAccounts.map((acc) => (
                                        <option key={acc.id} value={String(acc.id)}>
                                            {acc.code} · {acc.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                    <tr>
                                        <th className="px-4 py-2.5">Tanggal</th>
                                        <th className="px-3 py-2.5">ID / Referensi</th>
                                        <th className="px-3 py-2.5">Proyek / Alokasi</th>
                                        <th className="px-3 py-2.5">Rekening</th>
                                        <th className="px-3 py-2.5">Keterangan</th>
                                        <th className="px-3 py-2.5 text-center">Arus</th>
                                        <th className="px-3 py-2.5">Kategori</th>
                                        <th className="px-4 py-2.5 text-right">Nominal</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {pagedBankTx.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-400">
                                                Belum ada mutasi bank untuk proyek ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        pagedBankTx.map((t) => (
                                            <tr key={t.id} className="transition hover:bg-slate-50/70">
                                                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                                                    {t.transaction_date_formatted}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <span className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#12203B]">
                                                        {t.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap">
                                                    <span className="inline-flex rounded-md bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-700">
                                                        {project.project_code}
                                                    </span>
                                                </td>
                                                <td className="px-3 py-3 text-[11px] text-slate-600">
                                                    <p className="max-w-[140px] truncate font-medium text-slate-700">
                                                        {t.account_name || '-'}
                                                    </p>
                                                    {t.target_account_name && (
                                                        <p className="max-w-[140px] truncate text-[10px] text-sky-700">
                                                            → {t.target_account_name}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <p className="max-w-[230px] truncate text-[11.5px] font-medium text-slate-800">
                                                        {t.description}
                                                    </p>
                                                </td>
                                                <td className="px-3 py-3 text-center whitespace-nowrap">
                                                    {t.type === 'income' ? (
                                                        <span className="text-[10.5px] font-extrabold text-emerald-600">
                                                            DB
                                                        </span>
                                                    ) : t.type === 'expense' ? (
                                                        <span className="text-[10.5px] font-extrabold text-rose-600">
                                                            CR
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10.5px] font-extrabold text-sky-600">
                                                            TRF
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-3 whitespace-nowrap text-[11px] text-slate-500">
                                                    {t.category_label}
                                                </td>
                                                <td
                                                    className={cn(
                                                        'font-num px-4 py-3 text-right whitespace-nowrap text-[11.5px] font-bold',
                                                        t.type === 'income'
                                                            ? 'text-emerald-700'
                                                            : t.type === 'expense'
                                                              ? 'text-rose-700'
                                                              : 'text-slate-800',
                                                    )}
                                                >
                                                    {t.type === 'income' ? '↑ ' : t.type === 'expense' ? '↓ ' : ''}
                                                    {formatRp(t.amount)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {bankTx.length > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
                                <div className="flex items-center gap-2.5">
                                    <select
                                        value={pageSize}
                                        onChange={(e) => {
                                            setPageSize(Number(e.target.value));
                                            setPage(1);
                                        }}
                                        aria-label="Jumlah baris per halaman"
                                        className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700 outline-none"
                                    >
                                        <option value={10}>10</option>
                                        <option value={25}>25</option>
                                        <option value={50}>50</option>
                                    </select>
                                    <span>
                                        Menampilkan <strong className="text-slate-800">{pagedBankTx.length}</strong> dari{' '}
                                        <strong className="text-slate-800">{bankTx.length}</strong> data
                                    </span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        disabled={safePage <= 1}
                                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                    </button>
                                    {pageNumbers.map((num) => (
                                        <button
                                            key={num}
                                            type="button"
                                            onClick={() => setPage(num)}
                                            className={cn(
                                                'inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-2 text-[11px] font-bold transition',
                                                num === safePage
                                                    ? 'bg-[#0B66B8] text-white shadow-2xs'
                                                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                                            )}
                                        >
                                            {num}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        disabled={safePage >= totalPages}
                                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                                    >
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <aside className="space-y-4 xl:sticky xl:top-20">
                        <BankCardWallet
                            accounts={bankAccounts}
                            selectedAccountId={selectedAccountId}
                            onSelectAccount={handleSelectBankAccount}
                            onAddCard={onOpenAddCardModal}
                            onEditCard={onEditCard}
                        />
                        {selectedBankAccount && (
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                <p className="mb-2 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                    Alokasi · {selectedBankAccount.code}
                                </p>
                                <div className="space-y-1.5 text-[11px]">
                                    {selectedBankAccount.allocations.length === 0 ? (
                                        <p className="text-slate-400">Belum ada alokasi.</p>
                                    ) : (
                                        selectedBankAccount.allocations.map((al) => (
                                            <div
                                                key={al.key}
                                                className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5"
                                            >
                                                <span className="truncate font-medium text-slate-700">{al.code}</span>
                                                <span
                                                    className={cn(
                                                        'font-num font-bold',
                                                        al.balance < 0 ? 'text-rose-600' : 'text-slate-900',
                                                    )}
                                                >
                                                    {formatCompactRp(al.balance)}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </aside>
                </div>
            )}

            {/* TAB 2: KAS LAPANGAN */}
            {subTab === 'petty' && (
                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_268px]">
                    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                    <Wallet className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">Mutasi Kas Lapangan</h2>
                                    <p className="text-[11px] text-slate-400">{dateRangeSubtitle}</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={selectedPettyId === null ? '' : String(selectedPettyId)}
                                    onChange={(e) =>
                                        setSelectedPettyId(e.target.value ? Number(e.target.value) : null)
                                    }
                                    className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-[11px] font-medium text-slate-700 outline-none focus:border-amber-400 focus:bg-white"
                                >
                                    <option value="">Semua Kas</option>
                                    {pettyCashAccounts.map((acc) => (
                                        <option key={acc.id} value={String(acc.id)}>
                                            {acc.code} · {acc.name}
                                        </option>
                                    ))}
                                </select>
                                <span className="inline-flex h-8 max-w-[210px] items-center truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-medium text-slate-600">
                                    {project.name}
                                </span>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                    <tr>
                                        <th className="px-4 py-2.5">Tanggal</th>
                                        <th className="px-3 py-2.5">Keterangan</th>
                                        <th className="px-3 py-2.5">Sumber Kas</th>
                                        <th className="px-3 py-2.5 text-center">Arus</th>
                                        <th className="px-4 py-2.5 text-right">Nominal</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {pettyTx.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-6 py-20 text-center">
                                                <div className="flex flex-col items-center justify-center">
                                                    <Database className="h-9 w-9 text-slate-300" />
                                                    <p className="mt-3 text-sm font-semibold text-slate-700">
                                                        Tidak ada mutasi kas lapangan di periode ini
                                                    </p>
                                                    <p className="mt-1 text-[11.5px] text-slate-400">
                                                        Mutasi bank dapat dilihat pada tab Mutasi Bank.
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        pettyTx.map((t) => (
                                            <tr key={t.id} className="transition hover:bg-slate-50/70">
                                                <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                                                    {t.transaction_date_formatted}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <p className="text-[11.5px] font-medium text-slate-800">
                                                        {t.description}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400">{t.ref_no}</p>
                                                </td>
                                                <td className="px-3 py-3 text-[11px] text-slate-600">
                                                    {t.account_name || '-'}
                                                </td>
                                                <td className="px-3 py-3 text-center whitespace-nowrap">
                                                    {t.type === 'income' ? (
                                                        <span className="text-[10.5px] font-extrabold text-emerald-600">
                                                            DB
                                                        </span>
                                                    ) : t.type === 'expense' ? (
                                                        <span className="text-[10.5px] font-extrabold text-rose-600">
                                                            CR
                                                        </span>
                                                    ) : (
                                                        <span className="text-[10.5px] font-extrabold text-sky-600">
                                                            TRF
                                                        </span>
                                                    )}
                                                </td>
                                                <td
                                                    className={cn(
                                                        'font-num px-4 py-3 text-right whitespace-nowrap text-[11.5px] font-bold',
                                                        t.type === 'income'
                                                            ? 'text-emerald-700'
                                                            : t.type === 'expense'
                                                              ? 'text-rose-700'
                                                              : 'text-slate-800',
                                                    )}
                                                >
                                                    {t.type === 'income' ? '↑ ' : t.type === 'expense' ? '↓ ' : ''}
                                                    {formatRp(t.amount)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <aside className="xl:sticky xl:top-20">
                        <BankCardWallet
                            accounts={pettyCashAccounts}
                            selectedAccountId={selectedPettyId}
                            onSelectAccount={setSelectedPettyId}
                            onEditCard={onEditCard}
                            title="Kas Lapangan"
                            showAddCard={false}
                            showHint={false}
                            emptyMessage="Belum ada akun kas lapangan."
                        />
                    </aside>
                </div>
            )}

            {/* TAB 3: CASHFLOW 12 BULAN */}
            {subTab === 'cashflow' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                        {/* Left: Smooth SVG Area Chart */}
                        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-8">
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <TrendingUp className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">Arus Kas Proyek</h2>
                                    <p className="text-[11px] text-slate-400">12 bulan terakhir</p>
                                </div>
                            </div>

                            <div className="relative mt-4 w-full overflow-x-auto">
                                {cashflow12m.length === 0 ? (
                                    <div className="flex h-[240px] items-center justify-center text-xs text-slate-400">
                                        Belum ada data arus kas 12 bulan terakhir.
                                    </div>
                                ) : (
                                    <svg
                                        viewBox={`0 0 ${chartW} ${chartH}`}
                                        className="h-[264px] w-full min-w-[540px]"
                                        onMouseLeave={() => setHoveredMonthIdx(null)}
                                    >
                                        <defs>
                                            <linearGradient id="rimInflowGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                                                <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                                            </linearGradient>
                                            <linearGradient id="rimOutflowGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.24" />
                                                <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.02" />
                                            </linearGradient>
                                        </defs>

                                        {/* Dashed horizontal gridlines & Y labels */}
                                        {yTicks.map((tick, idx) => {
                                            const y = baseY - (tick / axisMax) * plotH;
                                            return (
                                                <g key={idx}>
                                                    <line
                                                        x1={padL}
                                                        x2={chartW - padR}
                                                        y1={y}
                                                        y2={y}
                                                        stroke={idx === 0 ? '#CBD5E1' : '#E2E8F0'}
                                                        strokeDasharray={idx === 0 ? undefined : '4 4'}
                                                        strokeWidth="1"
                                                    />
                                                    <text
                                                        x={padL - 8}
                                                        y={y + 3.5}
                                                        textAnchor="end"
                                                        className="fill-slate-400 text-[10px] font-medium"
                                                    >
                                                        {formatAxisTick(tick)}
                                                    </text>
                                                </g>
                                            );
                                        })}

                                        {/* Areas */}
                                        <path d={inflowAreaPath} fill="url(#rimInflowGrad)" />
                                        <path d={outflowAreaPath} fill="url(#rimOutflowGrad)" />

                                        {/* Lines */}
                                        <path
                                            d={inflowLinePath}
                                            fill="none"
                                            stroke="#10B981"
                                            strokeWidth="2.4"
                                            strokeLinecap="round"
                                        />
                                        <path
                                            d={outflowLinePath}
                                            fill="none"
                                            stroke="#F43F5E"
                                            strokeWidth="2.2"
                                            strokeLinecap="round"
                                        />

                                        {/* Hover Guide & Dots */}
                                        {hoveredPoint && (
                                            <g>
                                                <line
                                                    x1={hoveredPoint.x}
                                                    x2={hoveredPoint.x}
                                                    y1={padT}
                                                    y2={baseY}
                                                    stroke="#94A3B8"
                                                    strokeDasharray="3 3"
                                                    strokeWidth="1"
                                                />
                                                <circle
                                                    cx={hoveredPoint.x}
                                                    cy={hoveredPoint.yIn}
                                                    r="4.5"
                                                    fill="#10B981"
                                                    stroke="#FFFFFF"
                                                    strokeWidth="2"
                                                />
                                                <circle
                                                    cx={hoveredPoint.x}
                                                    cy={hoveredPoint.yOut}
                                                    r="4.5"
                                                    fill="#F43F5E"
                                                    stroke="#FFFFFF"
                                                    strokeWidth="2"
                                                />
                                            </g>
                                        )}

                                        {/* X-axis Labels + invisible hover columns */}
                                        {chartPoints.map((pt, idx) => (
                                            <g key={pt.month_key}>
                                                <text
                                                    x={pt.x}
                                                    y={chartH - 10}
                                                    textAnchor="middle"
                                                    className={cn(
                                                        'text-[10px] font-medium transition',
                                                        hoveredMonthIdx === idx ? 'fill-slate-900 font-bold' : 'fill-slate-400',
                                                    )}
                                                >
                                                    {pt.label}
                                                </text>
                                                <rect
                                                    x={pt.x - plotW / Math.max(1, chartPoints.length) / 2}
                                                    y={padT}
                                                    width={plotW / Math.max(1, chartPoints.length)}
                                                    height={plotH + padB}
                                                    fill="transparent"
                                                    className="cursor-crosshair"
                                                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                                                />
                                            </g>
                                        ))}
                                    </svg>
                                )}

                                {hoveredPoint && (
                                    <div
                                        style={{
                                            left: `${Math.min(76, Math.max(6, (hoveredPoint.x / chartW) * 100))}%`,
                                        }}
                                        className="pointer-events-none absolute top-2 z-10 w-48 -translate-x-1/2 rounded-xl border border-slate-200 bg-white/95 p-3 text-[11px] shadow-lg backdrop-blur-xs"
                                    >
                                        <p className="mb-1.5 font-bold text-slate-900">{hoveredPoint.label}</p>
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between">
                                                <span className="inline-flex items-center gap-1.5 text-slate-600">
                                                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                                    Pemasukan
                                                </span>
                                                <span className="font-num font-bold text-emerald-700">
                                                    {formatRp(hoveredPoint.inflow)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="inline-flex items-center gap-1.5 text-slate-600">
                                                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                                                    Pengeluaran
                                                </span>
                                                <span className="font-num font-bold text-rose-700">
                                                    {formatRp(hoveredPoint.outflow)}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex items-center justify-between border-t border-slate-100 pt-1">
                                                <span className="font-medium text-slate-500">Net</span>
                                                <span
                                                    className={cn(
                                                        'font-num font-bold',
                                                        hoveredPoint.net >= 0 ? 'text-emerald-700' : 'text-rose-700',
                                                    )}
                                                >
                                                    {formatRp(hoveredPoint.net)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="mt-2 flex items-center justify-center gap-6 text-[11.5px] font-medium text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                    Pemasukan
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                                    Pengeluaran
                                </span>
                            </div>
                        </div>

                        {/* Right: Komposisi Arus Kas Donut */}
                        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-4">
                            <div className="flex items-center gap-2.5">
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                    <PieChart className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">Komposisi Arus Kas</h2>
                                    <p className="text-[11px] text-slate-400">12 bulan terakhir</p>
                                </div>
                            </div>

                            <div className="my-5 flex items-center justify-center">
                                <div className="relative h-[156px] w-[156px]">
                                    <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                                        <circle
                                            cx="70"
                                            cy="70"
                                            r={donutSegments.radius}
                                            fill="none"
                                            stroke="#F1F5F9"
                                            strokeWidth="16"
                                        />
                                        {donutSegments.arcs.map((seg) =>
                                            seg.dash > 0 ? (
                                                <circle
                                                    key={seg.label}
                                                    cx="70"
                                                    cy="70"
                                                    r={donutSegments.radius}
                                                    fill="none"
                                                    stroke={seg.color}
                                                    strokeWidth="16"
                                                    strokeDasharray={`${seg.dash} ${donutSegments.circumference}`}
                                                    strokeDashoffset={seg.offset}
                                                    strokeLinecap="butt"
                                                />
                                            ) : null,
                                        )}
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                        <div className="flex items-baseline justify-center gap-0.5">
                                            <span
                                                className={cn(
                                                    'font-num text-2xl font-bold tracking-tight',
                                                    net12m < 0 ? 'text-rose-600' : 'text-slate-900',
                                                )}
                                            >
                                                {donutCenter.num}
                                            </span>
                                            {donutCenter.unit && (
                                                <span className="text-xs font-semibold text-slate-400">
                                                    {donutCenter.unit}
                                                </span>
                                            )}
                                        </div>
                                        <span className="mt-0.5 text-[9.5px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                                            Summary
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2.5 text-xs">
                                {donutSegments.arcs.map((seg) => (
                                    <div key={seg.label} className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-2 text-slate-600">
                                            <span
                                                className="h-2 w-2 shrink-0 rounded-full"
                                                style={{ backgroundColor: seg.color }}
                                            />
                                            {seg.label}
                                        </span>
                                        <span className="font-num font-bold text-slate-900">
                                            {formatRp(seg.value)}
                                        </span>
                                    </div>
                                ))}

                                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                                    <span className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                        Arus Kas Bersih (12 Bulan)
                                    </span>
                                    <span
                                        className={cn(
                                            'font-num text-xs font-bold',
                                            net12m < 0 ? 'text-rose-600' : 'text-emerald-600',
                                        )}
                                    >
                                        {formatRp(net12m)}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Row 3: Rincian Numerik 7-Column Table */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-5 py-4">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <Calculator className="h-4 w-4" />
                            </span>
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Rincian Numerik</h2>
                                <p className="text-[11px] text-slate-400">Mata uang: IDR</p>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Bulan</th>
                                        <th className="px-4 py-3 text-right">Pemasukan</th>
                                        <th className="px-4 py-3 text-right">Piutang</th>
                                        <th className="px-4 py-3 text-right">Pengeluaran</th>
                                        <th className="px-4 py-3 text-right">Hutang</th>
                                        <th className="px-4 py-3 text-center">Status</th>
                                        <th className="px-5 py-3 text-right">Selisih (Net)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {cashflow12m.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-10 text-center text-slate-400">
                                                Belum ada data cashflow proyek.
                                            </td>
                                        </tr>
                                    ) : (
                                        cashflow12m.map((c) => (
                                            <tr key={c.month_key} className="transition hover:bg-slate-50/70">
                                                <td className="px-5 py-3 font-medium text-slate-700">{c.label}</td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(c.inflow)}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(c.receivable ?? 0)}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(c.outflow)}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(c.payable ?? 0)}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold',
                                                            c.net >= 0
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-rose-50 text-rose-700',
                                                        )}
                                                    >
                                                        <span
                                                            className={cn(
                                                                'h-1.5 w-1.5 rounded-full',
                                                                c.net >= 0 ? 'bg-emerald-500' : 'bg-rose-500',
                                                            )}
                                                        />
                                                        {c.status}
                                                    </span>
                                                </td>
                                                <td
                                                    className={cn(
                                                        'font-num px-5 py-3 text-right font-bold',
                                                        c.net >= 0 ? 'text-emerald-700' : 'text-rose-700',
                                                    )}
                                                >
                                                    {formatRp(c.net)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
