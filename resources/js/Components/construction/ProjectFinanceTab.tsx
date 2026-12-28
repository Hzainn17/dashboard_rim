import * as React from 'react';
import { useMemo, useState } from 'react';
import {
    ArrowDownLeft,
    ArrowLeft,
    ArrowLeftRight,
    ArrowUpRight,
    Banknote,
    ChevronLeft,
    ChevronRight,
    Landmark,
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
    inflow: number;
    outflow: number;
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
    } | null;
    transactions: ProjectFinanceTransactionRow[];
    cashflow12m: ProjectCashflowMonth[];
    accounts: BankCardAccount[];
    categories: Record<string, string>;
    onBackToHub: () => void;
    onOpenTxModal: () => void;
    onOpenAddCardModal: () => void;
}

const PAGE_SIZE = 12;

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
}: ProjectFinanceTabProps) {
    const [subTab, setSubTab] = useState<'bank' | 'petty' | 'cashflow'>('bank');
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [selectedAccountId, setSelectedAccountId] = useState<number | null>(null);
    const [page, setPage] = useState(1);

    const selectedAccount = useMemo(
        () => accounts.find((a) => a.id === selectedAccountId) ?? null,
        [accounts, selectedAccountId],
    );

    const pettyCashAccounts = useMemo(
        () => accounts.filter((a) => a.account_type === 'petty_cash'),
        [accounts],
    );

    const filteredTx = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return transactions.filter((t) => {
            if (subTab === 'petty' && t.account_type !== 'petty_cash') {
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
    }, [transactions, subTab, selectedAccountId, categoryFilter, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredTx.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const pagedTx = useMemo(() => {
        const start = (safePage - 1) * PAGE_SIZE;
        return filteredTx.slice(start, start + PAGE_SIZE);
    }, [filteredTx, safePage]);

    const handleSelectAccount = (id: number | null) => {
        setSelectedAccountId(id);
        setPage(1);
    };

    const renderLedgerCard = (title: string) => (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <ArrowLeftRight className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
                        <p className="text-[11px] text-slate-400">
                            Menampilkan {pagedTx.length} dari {filteredTx.length} transaksi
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
                            handleSelectAccount(e.target.value ? Number(e.target.value) : null)
                        }
                        className="h-8 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 text-[11px] font-medium text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
                    >
                        <option value="">Semua Rekening</option>
                        {accounts.map((acc) => (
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
                        {pagedTx.length === 0 ? (
                            <tr>
                                <td colSpan={8} className="px-4 py-12 text-center text-xs text-slate-400">
                                    Belum ada mutasi keuangan untuk proyek ini.
                                </td>
                            </tr>
                        ) : (
                            pagedTx.map((t) => (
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
                                            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                                <ArrowDownLeft className="h-3 w-3" /> DB
                                            </span>
                                        ) : t.type === 'expense' ? (
                                            <span className="inline-flex items-center gap-0.5 rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                <ArrowUpRight className="h-3 w-3" /> CR
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-0.5 rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                                <ArrowLeftRight className="h-3 w-3" /> TRF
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

            {filteredTx.length > 0 && (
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

            {/* 4 Holsite Gradient-Tinted KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-tr from-white via-white to-sky-50/80 p-4 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100/80 text-sky-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            <p className="text-xs font-semibold text-slate-600">Total Saldo Proyek</p>
                        </div>
                        <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                        {formatRp(metrics?.virtual_balance ?? 0)}
                    </p>
                    <p className="mt-1 text-[10.5px] text-slate-400">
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
                        <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
                            Piutang
                        </span>
                    </div>
                    <p className="font-num mt-2.5 text-xl font-bold tracking-tight text-slate-900">
                        {formatRp(metrics?.total_receivable ?? 0)}
                    </p>
                    <p className="mt-1 truncate text-[10.5px] text-slate-400">
                        Sisa tagihan klien + piutang lain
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
                        <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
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
                        <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200/70">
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
                        Pemasukan − Pengeluaran (tanpa transfer internal)
                    </p>
                </div>
            </div>

            {/* Sub-Tabs + CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                <div className="flex flex-wrap gap-2">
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
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                subTab === t.key
                                    ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={onOpenTxModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0B66B8] to-[#0284C7] px-4 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Mutasi
                </button>
            </div>

            {/* TAB 1: MUTASI BANK + ANIMATED STACKED BANK CARD WALLET */}
            {subTab === 'bank' && (
                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_272px]">
                    <div className="min-w-0">
                        {renderLedgerCard('Riwayat Mutasi Perusahaan')}
                    </div>

                    <aside className="space-y-4 xl:sticky xl:top-20">
                        <BankCardWallet
                            accounts={accounts}
                            selectedAccountId={selectedAccountId}
                            onSelectAccount={handleSelectAccount}
                            onAddCard={onOpenAddCardModal}
                        />
                        {selectedAccount && (
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                <p className="mb-2 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                    Alokasi · {selectedAccount.code}
                                </p>
                                <div className="space-y-1.5 text-[11px]">
                                    {selectedAccount.allocations.length === 0 ? (
                                        <p className="text-slate-400">Belum ada alokasi.</p>
                                    ) : (
                                        selectedAccount.allocations.map((al) => (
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
                <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {pettyCashAccounts.length === 0 ? (
                            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                                Belum ada akun kas lapangan terdaftar.{' '}
                                <button
                                    type="button"
                                    onClick={onOpenAddCardModal}
                                    className="font-semibold text-sky-700 hover:underline"
                                >
                                    Tambah Kas Lapangan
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
                                        <span className="text-[11px] font-medium text-slate-500">Kas Lapangan</span>
                                    </div>
                                    <p className="mt-2 text-sm font-bold text-slate-900">{acc.name}</p>
                                    <p className="font-num mt-1 text-xl font-bold text-amber-700">
                                        {formatRp(acc.balance)}
                                    </p>
                                </div>
                            ))
                        )}
                    </div>
                    {renderLedgerCard('Riwayat Mutasi Kas Lapangan')}
                </div>
            )}

            {/* TAB 3: CASHFLOW 12 BULAN */}
            {subTab === 'cashflow' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">Bulan</th>
                                <th className="px-4 py-3 text-right">Pemasukan</th>
                                <th className="px-4 py-3 text-right">Pengeluaran</th>
                                <th className="px-4 py-3 text-center">Status</th>
                                <th className="px-5 py-3 text-right">Selisih (Net)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {cashflow12m.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                        Belum ada data cashflow proyek.
                                    </td>
                                </tr>
                            ) : (
                                cashflow12m.map((c) => (
                                    <tr key={c.month_key} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-3 font-semibold text-slate-900">{c.label}</td>
                                        <td className="font-num px-4 py-3 text-right text-emerald-700">
                                            {formatRp(c.inflow)}
                                        </td>
                                        <td className="font-num px-4 py-3 text-right text-rose-700">
                                            {formatRp(c.outflow)}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <span
                                                className={cn(
                                                    'rounded-full px-2.5 py-0.5 text-[10px] font-bold',
                                                    c.net >= 0
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-rose-50 text-rose-700',
                                                )}
                                            >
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
            )}
        </div>
    );
}
