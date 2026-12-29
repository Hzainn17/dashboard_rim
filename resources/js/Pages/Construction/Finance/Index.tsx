import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeft,
    ArrowLeftRight,
    ArrowUpRight,
    BarChart3,
    Calculator,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    GitMerge,
    Landmark,
    Layers,
    Pencil,
    PieChart,
    Plus,
    Search,
    Trash2,
    TrendingUp,
    Wallet,
    X,
} from 'lucide-react';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { AccountCardModal } from '@/Components/construction/AccountCardModal';
import {
    BankCardAccount,
    BankCardWallet,
    getBankCardTheme,
} from '@/Components/construction/BankCardWallet';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface TransactionRow {
    id: number;
    ref_no: string;
    transaction_date: string;
    transaction_date_formatted: string;
    type: 'income' | 'expense' | 'transfer' | 'allocation';
    category: string;
    category_label: string;
    amount: number;
    description: string;
    receipt_url: string | null;
    account_id: number;
    account_code: string | null;
    account_name: string | null;
    account_type: 'bank' | 'petty_cash' | null;
    target_account_name: string | null;
    project_id: number | null;
    project_code: string;
    project_label: string;
    target_project_label: string | null;
    source_type: string | null;
}

interface CashflowMonth {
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

interface Props extends PageProps {
    todayIso: string;
    summary: {
        total_cash: number;
        bank_cash: number;
        petty_cash: number;
        company_virtual_balance: number;
        pending_receivables: number;
        unpaid_payables: number;
        net_cash_position: number;
        cashflow_sparkline: CashflowMonth[];
    };
    accounts: BankCardAccount[];
    transactions: TransactionRow[];
    cashflow12m: CashflowMonth[];
    categories: Record<string, string>;
    projects: Array<{ id: number; code: string; name: string }>;
}

const PAGE_SIZE = 12;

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

function MiniSparkline({ values, stroke }: { values: number[]; stroke: string }) {
    const series = values.length >= 2 ? values : [0, 0, 0, 0];
    const min = Math.min(...series);
    const max = Math.max(...series);
    const range = max - min || 1;
    const width = 68;
    const height = 26;
    const points = series
        .map((val, idx) => {
            const x = (idx / (series.length - 1)) * width;
            const y = height - 3 - ((val - min) / range) * (height - 6);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ');

    return (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="shrink-0 overflow-visible">
            <polyline
                fill="none"
                stroke={stroke}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
            />
        </svg>
    );
}

export default function ConstructionFinanceIndex({
    todayIso,
    summary,
    accounts,
    transactions,
    cashflow12m,
    categories,
    projects,
}: Props) {
    const [tab, setTab] = useState<'ledger' | 'petty' | 'cashflow' | 'balances'>('ledger');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
    const [projectFilter, setProjectFilter] = useState<string>('all');
    const [page, setPage] = useState(1);
    const [txModalOpen, setTxModalOpen] = useState(false);
    const [cardModalOpen, setCardModalOpen] = useState(false);
    const [editingCard, setEditingCard] = useState<BankCardAccount | null>(null);
    const [cardDefaultType, setCardDefaultType] = useState<'bank' | 'petty_cash'>('bank');
    const [mergeSource, setMergeSource] = useState<BankCardAccount | null>(null);
    const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

    const mergeForm = useForm({
        target_account_id: '',
        include_opening_balance: false,
    });

    const txForm = useForm({
        type: 'expense' as 'income' | 'expense' | 'transfer' | 'allocation',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        target_account_id: accounts[1]?.id
            ? String(accounts[1].id)
            : accounts[0]?.id
              ? String(accounts[0].id)
              : '',
        project_id: '',
        target_project_id: '',
        transaction_date: todayIso,
        category: 'operasional',
        amount: 0,
        description: '',
        receipt: null as File | null,
    });

    const selectedAccount = useMemo(
        () => accounts.find((a) => a.id === selectedAccountId) ?? null,
        [accounts, selectedAccountId],
    );

    const bankAccounts = useMemo(
        () => accounts.filter((a) => a.account_type !== 'petty_cash'),
        [accounts],
    );

    const pettyCashAccounts = useMemo(
        () => accounts.filter((a) => a.account_type === 'petty_cash'),
        [accounts],
    );

    const openMergeModal = (acc: BankCardAccount) => {
        const firstOther = accounts.find((a) => a.id !== acc.id);
        setMergeSource(acc);
        mergeForm.setData({
            target_account_id: firstOther ? String(firstOther.id) : '',
            include_opening_balance: false,
        });
    };

    const submitMerge = (e: React.FormEvent) => {
        e.preventDefault();
        if (!mergeSource || !mergeForm.data.target_account_id) {
            return;
        }
        mergeForm.post(route('construction.accounts.merge', mergeSource.id), {
            preserveScroll: true,
            onSuccess: () => {
                setMergeSource(null);
                mergeForm.reset();
            },
        });
    };

    const renderBalanceCard = (acc: BankCardAccount, idx: number) => {
        const theme = getBankCardTheme(
            acc.bank_name,
            acc.name,
            acc.account_type,
            idx,
            acc.card_color,
        );
        const cardTitle = acc.bank_name || theme.label;

        return (
            <div
                key={acc.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition hover:border-slate-300 hover:shadow-md"
            >
                {/* Top Gradient Card Banner (Holsite 1:1) */}
                <div
                    className={cn(
                        'relative h-[148px] overflow-hidden rounded-2xl bg-gradient-to-br p-4 text-white shadow-sm',
                        theme.gradient,
                    )}
                >
                    <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full border border-white/15" />
                    <div className="pointer-events-none absolute -bottom-16 -right-4 h-44 w-44 rounded-full border border-white/10" />
                    <div
                        className={cn(
                            'pointer-events-none absolute -right-6 -bottom-8 h-28 w-28 rounded-full blur-2xl',
                            theme.orb,
                        )}
                    />

                    <div className="relative z-10 flex h-full flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <p className="truncate text-[11px] font-extrabold tracking-[0.08em] text-white uppercase">
                                    {cardTitle}
                                </p>
                                <p className="font-mono text-[10px] font-medium text-white/75">
                                    {acc.code}
                                </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                    type="button"
                                    title="Edit Rekening"
                                    aria-label="Edit Rekening"
                                    onClick={() => {
                                        setEditingCard(acc);
                                        setCardModalOpen(true);
                                    }}
                                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/30"
                                >
                                    <Pencil className="h-3.5 w-3.5" />
                                </button>
                                {accounts.length > 1 && (
                                    <button
                                        type="button"
                                        title="Gabungkan ke Rekening Lain"
                                        aria-label="Gabungkan Rekening"
                                        onClick={() => openMergeModal(acc)}
                                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/30"
                                    >
                                        <GitMerge className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        <div>
                            <p className="text-[10px] text-white/75">Saldo saat ini</p>
                            <p className="font-num mt-0.5 truncate text-[21px] font-bold tracking-tight text-white">
                                {formatRp(acc.balance)}
                            </p>
                        </div>

                        <div className="flex items-end justify-between gap-2">
                            <p className="truncate text-[11.5px] font-semibold text-white/95">
                                {acc.name}
                            </p>
                            {acc.account_number && (
                                <p className="font-mono shrink-0 text-[10px] text-white/70">
                                    {acc.account_number}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Bottom Ring-Fencing Breakdown */}
                <div className="flex-1 pt-3.5">
                    {acc.allocations.length === 0 ? (
                        <div className="flex min-h-[82px] flex-col items-center justify-center text-center">
                            <Wallet className="h-5 w-5 text-slate-300" />
                            <p className="mt-1.5 text-xs font-semibold text-slate-600">
                                Belum ada saldo
                            </p>
                            <p className="text-[10.5px] text-slate-400">
                                Rekening ini masih kosong.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            {acc.allocations.map((al) => (
                                <div
                                    key={al.key}
                                    className="flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 px-3 py-2 text-xs"
                                >
                                    <div className="flex min-w-0 items-center gap-2">
                                        <span
                                            className={cn(
                                                'shrink-0 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold',
                                                al.project_id === null
                                                    ? 'bg-slate-200/80 text-slate-700'
                                                    : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70',
                                            )}
                                        >
                                            {al.code}
                                        </span>
                                        <span className="truncate font-medium text-slate-600">
                                            {al.label}
                                        </span>
                                    </div>
                                    <span
                                        className={cn(
                                            'font-num shrink-0 font-bold',
                                            al.balance < 0 ? 'text-rose-600' : 'text-slate-900',
                                        )}
                                    >
                                        {formatRp(al.balance)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const filteredTransactions = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return transactions.filter((t) => {
            if (tab === 'petty' && t.account_type !== 'petty_cash') {
                return false;
            }
            if (selectedAccountId !== null && t.account_id !== selectedAccountId) {
                return false;
            }
            if (projectFilter !== 'all') {
                if (projectFilter === 'company' && t.project_id !== null) {
                    return false;
                }
                if (projectFilter !== 'company' && String(t.project_id) !== projectFilter) {
                    return false;
                }
            }
            if (!q) {
                return true;
            }
            return (
                t.ref_no.toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q) ||
                t.project_label.toLowerCase().includes(q) ||
                (t.account_name || '').toLowerCase().includes(q) ||
                t.category_label.toLowerCase().includes(q)
            );
        });
    }, [transactions, tab, selectedAccountId, projectFilter, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const pagedTransactions = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE;
        return filteredTransactions.slice(start, start + PAGE_SIZE);
    }, [filteredTransactions, safePage]);

    const handleSelectAccount = (accountId: number | null) => {
        setSelectedAccountId(accountId);
        setPage(1);
    };

    const submitTx = (e: React.FormEvent) => {
        e.preventDefault();
        txForm.post(route('construction.transactions.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setTxModalOpen(false);
                txForm.reset('amount', 'description', 'receipt');
            },
        });
    };

    const inflowSpark = summary.cashflow_sparkline.map((c) => c.inflow);
    const outflowSpark = summary.cashflow_sparkline.map((c) => c.outflow);
    const netSpark = summary.cashflow_sparkline.map((c) => c.net);

    const renderTransactionsTable = (title: string) => (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            {/* Table Toolbar */}
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                    <h2 className="text-sm font-bold text-slate-900">{title}</h2>
                    <p className="text-[11px] text-slate-500">
                        Menampilkan{' '}
                        <span className="font-semibold text-slate-700">{pagedTransactions.length}</span> dari{' '}
                        <span className="font-semibold text-slate-700">{filteredTransactions.length}</span> transaksi
                        {selectedAccount && (
                            <span className="ml-1.5 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-700">
                                {selectedAccount.name}
                                <button
                                    type="button"
                                    onClick={() => handleSelectAccount(null)}
                                    className="hover:text-sky-950"
                                >
                                    <X className="h-2.5 w-2.5" />
                                </button>
                            </span>
                        )}
                    </p>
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
                            placeholder="Cari keterangan / ref..."
                            className="h-8 w-44 rounded-lg border border-slate-200 bg-slate-50/70 pr-2.5 pl-8 text-[11px] text-slate-700 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                        />
                    </div>
                    <div className="relative">
                        <select
                            value={projectFilter}
                            onChange={(e) => {
                                setProjectFilter(e.target.value);
                                setPage(1);
                            }}
                            className="h-8 appearance-none rounded-[8px] border border-slate-200 bg-slate-50/70 pl-2.5 pr-7 text-[11px] font-medium text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
                        >
                            <option value="all">Semua Proyek</option>
                            <option value="company">CMPNY · Kantor</option>
                            {projects.map((p) => (
                                <option key={p.id} value={String(p.id)}>
                                    {p.code} · {p.name}
                                </option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                    </div>
                    <select
                        value={selectedAccountId === null ? '' : String(selectedAccountId)}
                        onChange={(e) =>
                            handleSelectAccount(e.target.value ? Number(e.target.value) : null)
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-[11px] font-medium text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
                    >
                        <option value="">Semua Rekening</option>
                        {accounts.map((a) => (
                            <option key={a.id} value={String(a.id)}>
                                {a.code} · {a.name}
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
                            <th className="px-3 py-2.5">No. Referensi</th>
                            <th className="px-3 py-2.5">Proyek / Alokasi</th>
                            <th className="px-3 py-2.5">Rekening</th>
                            <th className="px-3 py-2.5">Keterangan</th>
                            <th className="px-3 py-2.5 text-center">Arus</th>
                            <th className="px-3 py-2.5">Kategori</th>
                            <th className="px-4 py-2.5 text-right">Nominal</th>
                            <th className="px-3 py-2.5 text-right">Aksi</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {pagedTransactions.length === 0 ? (
                            <tr>
                                <td colSpan={9} className="px-4 py-12 text-center text-xs text-slate-400">
                                    Belum ada mutasi yang sesuai dengan filter.
                                </td>
                            </tr>
                        ) : (
                            pagedTransactions.map((t) => (
                                <tr key={t.id} className="transition hover:bg-slate-50/80">
                                    <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500">
                                        {t.transaction_date_formatted}
                                    </td>
                                    <td className="px-3 py-3 whitespace-nowrap">
                                        <span className="font-mono text-[10.5px] font-bold text-[#12203B]">
                                            {t.ref_no}
                                        </span>
                                    </td>
                                    <td className="px-3 py-3 whitespace-nowrap">
                                        <span
                                            className={cn(
                                                'inline-flex rounded-md px-2 py-0.5 font-mono text-[10px] font-bold',
                                                t.project_id === null
                                                    ? 'bg-slate-100 text-slate-700'
                                                    : 'bg-sky-50 text-sky-700',
                                            )}
                                        >
                                            {t.project_code}
                                        </span>
                                        {t.target_project_label && (
                                            <p className="mt-0.5 text-[10px] text-amber-700">
                                                → {t.target_project_label}
                                            </p>
                                        )}
                                    </td>
                                    <td className="px-3 py-3 text-[11px] text-slate-600">
                                        <p className="max-w-[130px] truncate font-medium text-slate-700">
                                            {t.account_name}
                                        </p>
                                        {t.target_account_name && (
                                            <p className="max-w-[130px] truncate text-[10px] text-sky-700">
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
                                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                                <ArrowDownLeft className="h-3 w-3" /> DB
                                            </span>
                                        ) : t.type === 'expense' ? (
                                            <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                <ArrowUpRight className="h-3 w-3" /> CR
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                                <ArrowLeftRight className="h-3 w-3" />{' '}
                                                {t.type === 'allocation' ? 'ALOK' : 'TRF'}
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
                                        {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                                        {formatRp(t.amount)}
                                    </td>
                                    <td className="px-3 py-3 text-right whitespace-nowrap">
                                        {!t.source_type ? (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (confirm(`Hapus mutasi ${t.ref_no}?`)) {
                                                        router.delete(
                                                            route('construction.transactions.destroy', t.id),
                                                            { preserveScroll: true },
                                                        );
                                                    }
                                                }}
                                                className="text-slate-400 transition hover:text-rose-600"
                                                title="Hapus mutasi"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        ) : (
                                            <span className="text-[10px] font-medium text-slate-400">Auto</span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination Footer */}
            {filteredTransactions.length > 0 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[11px] text-slate-500">
                    <span>
                        Halaman <strong className="text-slate-800">{safePage}</strong> dari{' '}
                        <strong className="text-slate-800">{totalPages}</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            disabled={safePage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#12203B] px-2 font-bold text-white">
                            {safePage}
                        </span>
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
    );

    // Cashflow 12-month aggregates & interactive chart geometry (parity with ProjectFinanceTab)
    const total12mInflow = useMemo(
        () => cashflow12m.reduce((sum, m) => sum + m.inflow, 0),
        [cashflow12m],
    );
    const total12mOutflow = useMemo(
        () => cashflow12m.reduce((sum, m) => sum + m.outflow, 0),
        [cashflow12m],
    );
    const net12m = total12mInflow - total12mOutflow;
    const latestMonth = cashflow12m.length > 0 ? cashflow12m[cashflow12m.length - 1] : null;
    const monthInflow = latestMonth?.inflow ?? 0;
    const monthOutflow = latestMonth?.outflow ?? 0;
    const monthNet = monthInflow - monthOutflow;

    const compInflow = total12mInflow;
    const compOutflow = total12mOutflow;
    const compReceivable = summary.pending_receivables;
    const compPayable = summary.unpaid_payables;
    const compTotal = compInflow + compReceivable + compOutflow + compPayable;

    const chartW = 760;
    const chartH = 264;
    const padL = 52;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const plotW = chartW - padL - padR;
    const plotH = chartH - padT - padB;
    const baseY = padT + plotH;

    const maxSeriesVal = Math.max(0, ...cashflow12m.flatMap((m) => [m.inflow, m.outflow]));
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
        <ConstructionShell activeNav="finance">
            <Head title="Kas & Rekening — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Header */}
                <div className="flex items-start gap-3">
                    <Link
                        href={route('construction.office.index')}
                        aria-label="Kembali ke Perusahaan / Kantor"
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                            Kas &amp; Rekening
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            Kelola saldo, mutasi, dan cashflow operasional.
                        </p>
                    </div>
                </div>

                {/* Dynamic Top KPI Row (Switches to 3-card monthly KPI when on Cashflow tab) */}
                {tab === 'cashflow' ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-tr from-white via-white to-emerald-50/80 p-4 shadow-xs">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600">
                                        <ArrowDownLeft className="h-3.5 w-3.5" />
                                    </span>
                                    <p className="text-xs font-semibold text-slate-600">
                                        Total Inflow (Bulan Ini)
                                    </p>
                                </div>
                                <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                    Real-time
                                </span>
                            </div>
                            <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                                {formatRp(monthInflow)}
                            </p>
                            <p className="mt-1 truncate text-[10.5px] text-slate-400">
                                Pemasukan perusahaan bulan berjalan
                            </p>
                        </div>

                        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-tr from-white via-white to-rose-50/80 p-4 shadow-xs">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100/80 text-rose-500">
                                        <ArrowUpRight className="h-3.5 w-3.5" />
                                    </span>
                                    <p className="text-xs font-semibold text-slate-600">
                                        Total Outflow (Bulan Ini)
                                    </p>
                                </div>
                                <span className="rounded-md bg-white/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                    Real-time
                                </span>
                            </div>
                            <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                                {formatRp(monthOutflow)}
                            </p>
                            <p className="mt-1 truncate text-[10.5px] text-slate-400">
                                Pengeluaran perusahaan bulan berjalan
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
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-tr from-white via-white to-amber-50/80 p-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-slate-600">Saldo Kantor</p>
                                <span className="rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                    Perusahaan
                                </span>
                            </div>
                            <p className="font-num mt-2 text-xl font-bold text-slate-900">
                                {formatRp(summary.company_virtual_balance)}
                            </p>
                            <p className="mt-1 text-[10.5px] text-slate-400">
                                Alokasi virtual CMPNY di luar proyek
                            </p>
                        </div>

                        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-tr from-white via-white to-sky-50/80 p-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-slate-600">Saldo Rekening Bank</p>
                                <span className="rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                    Real-time
                                </span>
                            </div>
                            <div className="mt-2 flex items-end justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="font-num truncate text-xl font-bold text-slate-900">
                                        {formatRp(summary.bank_cash)}
                                    </p>
                                    <p className="mt-1 text-[10.5px] text-slate-400">
                                        Total kas + bank: {formatCompactRp(summary.total_cash)}
                                    </p>
                                </div>
                                <MiniSparkline values={inflowSpark} stroke="#0EA5E9" />
                            </div>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-tr from-white via-white to-emerald-50/80 p-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-slate-600">Piutang Tertunda</p>
                                <span className="rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                    Belum Cair
                                </span>
                            </div>
                            <div className="mt-2 flex items-end justify-between gap-2">
                                <div className="min-w-0">
                                    <p className="font-num truncate text-xl font-bold text-slate-900">
                                        {formatRp(summary.pending_receivables)}
                                    </p>
                                    <p className="mt-1 text-[10.5px] text-slate-400">
                                        Termin klien &amp; piutang usaha
                                    </p>
                                </div>
                                <MiniSparkline values={outflowSpark} stroke="#10B981" />
                            </div>
                        </div>

                        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-tr from-white via-white to-rose-50/80 p-4 shadow-xs">
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold text-slate-600">Posisi Kas Bersih</p>
                                <span className="rounded-md bg-white/85 px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                                    Proyeksi
                                </span>
                            </div>
                            <div className="mt-2 flex items-end justify-between gap-2">
                                <div className="min-w-0">
                                    <p
                                        className={cn(
                                            'font-num truncate text-xl font-bold',
                                            summary.net_cash_position < 0
                                                ? 'text-rose-700'
                                                : 'text-emerald-700',
                                        )}
                                    >
                                        {formatRp(summary.net_cash_position)}
                                    </p>
                                    <p className="mt-1 text-[10.5px] text-slate-400">
                                        Hutang: {formatCompactRp(summary.unpaid_payables)}
                                    </p>
                                </div>
                                <MiniSparkline
                                    values={netSpark}
                                    stroke={summary.net_cash_position < 0 ? '#E11D48' : '#10B981'}
                                />
                            </div>
                        </div>
                    </div>
                )}

                {/* Unified Holsite Soft Pill Tab Bar + Action Button */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-slate-100/90 p-1">
                        {[
                            { key: 'ledger', label: 'Mutasi Bank', icon: Landmark },
                            { key: 'petty', label: 'Kas Kecil', icon: Wallet },
                            { key: 'cashflow', label: 'Cashflow', icon: BarChart3 },
                            { key: 'balances', label: 'Rincian Saldo', icon: Layers },
                        ].map((t) => {
                            const Icon = t.icon;
                            const active = tab === t.key;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => {
                                        setTab(t.key as typeof tab);
                                        setPage(1);
                                    }}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition',
                                        active
                                            ? 'border-[#0B66B8] bg-white text-[#0B66B8] shadow-2xs ring-1 ring-[#0B66B8]/30'
                                            : 'border-transparent text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>

                    {tab === 'cashflow' ? (
                        <p className="text-[11px] font-medium text-slate-500">
                            Cakupan: <strong className="text-slate-700">Seluruh Perusahaan &amp; Proyek</strong>
                        </p>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setTxModalOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Tambah Mutasi
                        </button>
                    )}
                </div>

                {/* TAB 1: MUTASI BANK + ANIMATED STACKED BANK CARD WALLET */}
                {tab === 'ledger' && (
                    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_272px]">
                        <div className="min-w-0">
                            {renderTransactionsTable('Riwayat Mutasi Perusahaan')}
                        </div>

                        <aside className="space-y-4 xl:sticky xl:top-20">
                            <BankCardWallet
                                accounts={accounts}
                                selectedAccountId={selectedAccountId}
                                onSelectAccount={handleSelectAccount}
                                onAddCard={() => {
                                    setEditingCard(null);
                                    setCardDefaultType('bank');
                                    setCardModalOpen(true);
                                }}
                                onEditCard={(acc) => {
                                    setEditingCard(acc);
                                    setCardModalOpen(true);
                                }}
                            />

                            {selectedAccount && (
                                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                    <div className="mb-2 flex items-center justify-between">
                                        <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                            Ring-Fencing · {selectedAccount.code}
                                        </p>
                                    </div>
                                    <div className="space-y-1.5">
                                        {selectedAccount.allocations.length === 0 ? (
                                            <p className="text-[11px] text-slate-400">Belum ada alokasi.</p>
                                        ) : (
                                            selectedAccount.allocations.map((al) => (
                                                <div
                                                    key={al.key}
                                                    className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                                                >
                                                    <span className="truncate font-medium text-slate-700">
                                                        {al.code}
                                                    </span>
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

                {/* TAB 2: KAS KECIL */}
                {tab === 'petty' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {pettyCashAccounts.length === 0 ? (
                                <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                                    Belum ada akun kas kecil terdaftar.{' '}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingCard(null);
                                            setCardDefaultType('petty_cash');
                                            setCardModalOpen(true);
                                        }}
                                        className="font-semibold text-sky-700 hover:underline"
                                    >
                                        Tambah Kas Kecil
                                    </button>
                                </div>
                            ) : (
                                pettyCashAccounts.map((acc) => (
                                    <div
                                        key={acc.id}
                                        className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-xs"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                                                {acc.code}
                                            </span>
                                            <span className="text-[11px] font-medium text-slate-500">Kas Kecil</span>
                                        </div>
                                        <p className="mt-2 text-sm font-bold text-slate-900">{acc.name}</p>
                                        <p className="font-num mt-1 text-xl font-bold text-amber-700">
                                            {formatRp(acc.balance)}
                                        </p>
                                    </div>
                                ))
                            )}
                        </div>
                        {renderTransactionsTable('Riwayat Mutasi Kas Kecil')}
                    </div>
                )}

                {/* TAB 3: CASHFLOW 12 BLN (ProjectFinanceTab 1:1 Parity) */}
                {tab === 'cashflow' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                            {/* Left: Smooth SVG Area Chart */}
                            <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-8">
                                <div className="flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                        <TrendingUp className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Arus Kas Perusahaan
                                        </h2>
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
                                                <linearGradient id="rimCoInflowGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.28" />
                                                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                                                </linearGradient>
                                                <linearGradient id="rimCoOutflowGrad" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.24" />
                                                    <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.02" />
                                                </linearGradient>
                                            </defs>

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

                                            <path d={inflowAreaPath} fill="url(#rimCoInflowGrad)" />
                                            <path d={outflowAreaPath} fill="url(#rimCoOutflowGrad)" />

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

                                            {chartPoints.map((pt, idx) => (
                                                <g key={pt.month_key}>
                                                    <text
                                                        x={pt.x}
                                                        y={chartH - 10}
                                                        textAnchor="middle"
                                                        className={cn(
                                                            'text-[10px] font-medium transition',
                                                            hoveredMonthIdx === idx
                                                                ? 'fill-slate-900 font-bold'
                                                                : 'fill-slate-400',
                                                        )}
                                                    >
                                                        {pt.short_label || pt.label}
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
                                                left: `${Math.min(76, Math.max(12, (hoveredPoint.x / chartW) * 100))}%`,
                                            }}
                                            className="pointer-events-none absolute top-2 z-10 w-52 -translate-x-1/2 rounded-xl border border-slate-200 bg-white/95 p-3 text-[11px] shadow-lg backdrop-blur-xs"
                                        >
                                            <p className="mb-1.5 font-bold text-slate-900">
                                                {hoveredPoint.label}
                                            </p>
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5 text-slate-600">
                                                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                                        Pemasukan
                                                    </span>
                                                    <span className="font-num font-bold text-emerald-700">
                                                        {formatRp(hoveredPoint.inflow)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center justify-between gap-2">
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
                                                            hoveredPoint.net >= 0
                                                                ? 'text-emerald-700'
                                                                : 'text-rose-700',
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
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Komposisi Arus Kas
                                        </h2>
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

                        {/* Row 2: Rincian Numerik 7-Column Table */}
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
                                                    Belum ada data cashflow perusahaan.
                                                </td>
                                            </tr>
                                        ) : (
                                            cashflow12m.map((c) => (
                                                <tr key={c.month_key} className="transition hover:bg-slate-50/70">
                                                    <td className="px-5 py-3 font-medium text-slate-700">
                                                        {c.label}
                                                    </td>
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

                {/* TAB 4: RINCIAN SALDO (HOLSITE 1:1 CARD GRID + RING-FENCING) */}
                {tab === 'balances' && (
                    <div className="space-y-6">
                        <section className="space-y-3">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-[#0B66B8]">
                                    <Landmark className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">Rekening Bank</h2>
                                    <p className="text-[11px] text-slate-400">
                                        {bankAccounts.length} rekening
                                    </p>
                                </div>
                            </div>
                            {bankAccounts.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-400">
                                    Belum ada rekening bank terdaftar.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                                    {bankAccounts.map((acc, idx) => renderBalanceCard(acc, idx))}
                                </div>
                            )}
                        </section>

                        {pettyCashAccounts.length > 0 && (
                            <section className="space-y-3">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                        <Wallet className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900">Kas Lapangan / Kecil</h2>
                                        <p className="text-[11px] text-slate-400">
                                            {pettyCashAccounts.length} akun
                                        </p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                                    {pettyCashAccounts.map((acc, idx) => renderBalanceCard(acc, idx))}
                                </div>
                            </section>
                        )}
                    </div>
                )}
            </div>

            {/* Modal Tambah Mutasi / Transfer / Alokasi */}
            {txModalOpen && (
                <div
                    onClick={() => setTxModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                Catat Mutasi Kas/Bank, Top-Up, atau Alokasi Dana
                            </h2>
                            <button
                                type="button"
                                onClick={() => setTxModalOpen(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitTx} className="space-y-3.5 p-5">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tipe Mutasi *</label>
                                    <select
                                        value={txForm.data.type}
                                        onChange={(e) =>
                                            txForm.setData(
                                                'type',
                                                e.target.value as 'income' | 'expense' | 'transfer' | 'allocation',
                                            )
                                        }
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                                    >
                                        <option value="expense">Keluar (Expense)</option>
                                        <option value="income">Masuk (Income)</option>
                                        <option value="transfer">Transfer / Top-Up Kas Lapangan</option>
                                        <option value="allocation">Alokasi Virtual (Kantor ↔ Proyek)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal *</label>
                                    <ConstructionDatePicker
                                        required
                                        value={txForm.data.transaction_date}
                                        onChange={(val) => txForm.setData('transaction_date', val)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        {txForm.data.type === 'transfer' ? 'Rekening Sumber *' : 'Rekening / Kas *'}
                                    </label>
                                    <select
                                        required
                                        value={txForm.data.account_id}
                                        onChange={(e) => txForm.setData('account_id', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        {accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.code} · {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {txForm.data.type === 'transfer' ? (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">
                                            Rekening / Kas Tujuan *
                                        </label>
                                        <select
                                            required
                                            value={txForm.data.target_account_id}
                                            onChange={(e) => txForm.setData('target_account_id', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                        >
                                            {accounts.map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.code} · {a.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Kategori *</label>
                                        <select
                                            value={txForm.data.category}
                                            onChange={(e) => txForm.setData('category', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                        >
                                            {Object.entries(categories).map(([k, label]) => (
                                                <option key={k} value={k}>
                                                    {label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        {txForm.data.type === 'allocation' ? 'Dari Alokasi' : 'Proyek Terkait'}
                                    </label>
                                    <select
                                        value={txForm.data.project_id}
                                        onChange={(e) => txForm.setData('project_id', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="">CMPNY · Kantor</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.code} · {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {(txForm.data.type === 'allocation' || txForm.data.type === 'transfer') && (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">
                                            Ke Alokasi Proyek
                                        </label>
                                        <select
                                            value={txForm.data.target_project_id}
                                            onChange={(e) => txForm.setData('target_project_id', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                        >
                                            <option value="">CMPNY · Kantor</option>
                                            {projects.map((p) => (
                                                <option key={p.id} value={p.id}>
                                                    {p.code} · {p.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nominal *</label>
                                <RupiahInput
                                    min={1}
                                    required
                                    value={txForm.data.amount}
                                    onValueChange={(val) => txForm.setData('amount', val)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Keterangan *</label>
                                <input
                                    type="text"
                                    required
                                    value={txForm.data.description}
                                    onChange={(e) => txForm.setData('description', e.target.value)}
                                    placeholder="Misal: Top-up kas mandor minggu ke-2 / BBM operasional"
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>

                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setTxModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={txForm.processing}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    <Wallet className="h-3.5 w-3.5" />
                                    {txForm.processing ? 'Menyimpan...' : 'Simpan Mutasi'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Gabungkan Rekening Duplikat */}
            {mergeSource && (
                <div
                    onClick={() => setMergeSource(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div className="flex items-center gap-2">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-[#0B66B8]">
                                    <GitMerge className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">Gabungkan Rekening</h2>
                                    <p className="text-[11px] text-slate-400">
                                        Satukan mutasi rekening duplikat tanpa hapus riwayat.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMergeSource(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitMerge} className="space-y-4 p-5">
                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                                Rekening asal <strong>{mergeSource.code} · {mergeSource.name}</strong> (saldo{' '}
                                <strong className="font-num">{formatRp(mergeSource.balance)}</strong>) akan
                                dihapus setelah seluruh mutasinya dipindahkan ke rekening tujuan.
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Rekening Tujuan *
                                </label>
                                <select
                                    required
                                    value={mergeForm.data.target_account_id}
                                    onChange={(e) => mergeForm.setData('target_account_id', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#0B66B8]"
                                >
                                    {accounts
                                        .filter((a) => a.id !== mergeSource.id)
                                        .map((a) => (
                                            <option key={a.id} value={String(a.id)}>
                                                {a.code} · {a.name} ({a.bank_name || (a.account_type === 'petty_cash' ? 'Kas' : 'Bank')}) — {formatRp(a.balance)}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <label className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                                <input
                                    type="checkbox"
                                    checked={mergeForm.data.include_opening_balance}
                                    onChange={(e) =>
                                        mergeForm.setData('include_opening_balance', e.target.checked)
                                    }
                                    className="mt-0.5 rounded border-slate-300 text-[#0B66B8]"
                                />
                                <span>
                                    Tambahkan juga Saldo Awal ({formatRp(mergeSource.opening_balance ?? 0)}) ke
                                    rekening tujuan. <em>Biarkan tidak dicentang jika saldo awal duplikat.</em>
                                </span>
                            </label>

                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setMergeSource(null)}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={mergeForm.processing || !mergeForm.data.target_account_id}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B66B8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#09569C] disabled:opacity-50"
                                >
                                    <GitMerge className="h-3.5 w-3.5" />
                                    {mergeForm.processing ? 'Menggabungkan...' : 'Gabungkan Sekarang'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Tambah / Edit Rekening (Holsite 1:1) */}
            <AccountCardModal
                open={cardModalOpen}
                account={editingCard}
                defaultAccountType={cardDefaultType}
                onClose={() => {
                    setCardModalOpen(false);
                    setEditingCard(null);
                }}
            />
        </ConstructionShell>
    );
}
