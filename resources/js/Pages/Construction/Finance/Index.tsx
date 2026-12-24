import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeft,
    ArrowLeftRight,
    ArrowUpRight,
    BarChart3,
    Landmark,
    Layers,
    Plus,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface AccountWithAllocations {
    id: number;
    code: string;
    name: string;
    account_type: 'bank' | 'petty_cash';
    bank_name: string | null;
    account_number: string | null;
    balance: number;
    allocations: Array<{
        key: string;
        code: string;
        label: string;
        project_id: number | null;
        balance: number;
    }>;
}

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
    account_code: string | null;
    account_name: string | null;
    target_account_name: string | null;
    project_label: string;
    target_project_label: string | null;
    source_type: string | null;
}

interface Props extends PageProps {
    todayIso: string;
    summary: {
        total_cash: number;
        bank_cash: number;
        petty_cash: number;
        company_virtual_balance: number;
    };
    accounts: AccountWithAllocations[];
    transactions: TransactionRow[];
    cashflow12m: Array<{
        month_key: string;
        label: string;
        inflow: number;
        outflow: number;
        net: number;
        status: string;
    }>;
    categories: Record<string, string>;
    projects: Array<{ id: number; code: string; name: string }>;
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
    const [tab, setTab] = useState<'balances' | 'ledger' | 'cashflow'>('balances');
    const [searchQuery, setSearchQuery] = useState('');
    const [modalOpen, setModalOpen] = useState(false);

    const txForm = useForm({
        type: 'expense' as 'income' | 'expense' | 'transfer' | 'allocation',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        target_account_id: accounts[1]?.id ? String(accounts[1].id) : accounts[0]?.id ? String(accounts[0].id) : '',
        project_id: '',
        target_project_id: '',
        transaction_date: todayIso,
        category: 'operasional',
        amount: 0,
        description: '',
        receipt: null as File | null,
    });

    const filteredTx = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return transactions;
        return transactions.filter(
            (t) =>
                t.ref_no.toLowerCase().includes(q) ||
                t.description.toLowerCase().includes(q) ||
                t.project_label.toLowerCase().includes(q) ||
                (t.account_name || '').toLowerCase().includes(q),
        );
    }, [transactions, searchQuery]);

    const submitTx = (e: React.FormEvent) => {
        e.preventDefault();
        txForm.post(route('construction.transactions.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                txForm.reset('amount', 'description', 'receipt');
            },
        });
    };

    return (
        <ConstructionShell
            activeNav="finance"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari referensi BK/PRC/KWT, keterangan, atau proyek..."
            headerActions={
                <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14]"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Mutasi / Alokasi
                </button>
            }
        >
            <Head title="Kas & Keuangan — RIM Konstruksi" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <Link
                            href={route('construction.office.index')}
                            className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-3 w-3" />
                            Perusahaan / Kantor
                        </Link>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Kas, Bank &amp; Virtual Ring-Fencing
                        </h1>
                        <p className="text-xs text-slate-500">
                            Pisahkan dana Kantor (`CMPNY`) dan dana masing-masing Proyek secara virtual di dalam rekening bank yang sama.
                        </p>
                    </div>
                    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                        {[
                            { key: 'balances', label: 'Rincian Saldo', icon: Layers },
                            { key: 'ledger', label: `Mutasi (${transactions.length})`, icon: Landmark },
                            { key: 'cashflow', label: 'Cashflow 12 Bln', icon: BarChart3 },
                        ].map((t) => {
                            const Icon = t.icon;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setTab(t.key as typeof tab)}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition',
                                        tab === t.key
                                            ? 'bg-[#12203B] text-white'
                                            : 'text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* 4 Top Cash KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#0F1D36] to-[#1B3158] p-4 text-white shadow-sm">
                        <p className="text-xs font-semibold text-slate-300">Total Kas &amp; Bank</p>
                        <p className="font-num mt-1.5 text-xl font-bold">{formatCompactRp(summary.total_cash)}</p>
                        <p className="font-num mt-0.5 text-[10.5px] text-slate-300">{formatRp(summary.total_cash)}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Saldo Rekening Bank</p>
                        <p className="font-num mt-1.5 text-xl font-bold text-slate-900">{formatCompactRp(summary.bank_cash)}</p>
                        <p className="font-num mt-0.5 text-[10.5px] text-slate-400">{formatRp(summary.bank_cash)}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Saldo Kas Lapangan</p>
                        <p className="font-num mt-1.5 text-xl font-bold text-slate-900">{formatCompactRp(summary.petty_cash)}</p>
                        <p className="font-num mt-0.5 text-[10.5px] text-slate-400">{formatRp(summary.petty_cash)}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Alokasi Virtual Kantor (CMPNY)</p>
                        <p className="font-num mt-1.5 text-xl font-bold text-slate-900">
                            {formatCompactRp(summary.company_virtual_balance)}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">Dana kantor di luar dana proyek</p>
                    </div>
                </div>

                {/* TAB 1: VIRTUAL RING-FENCING BALANCES */}
                {tab === 'balances' && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {accounts.map((acc) => (
                            <div
                                key={acc.id}
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <span className="rounded bg-[#12203B] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                                {acc.code}
                                            </span>
                                            <span className="text-[11px] font-semibold text-slate-500">
                                                {acc.account_type === 'petty_cash'
                                                    ? 'Kas Lapangan'
                                                    : acc.bank_name || 'Bank'}
                                            </span>
                                        </div>
                                        <h3 className="mt-1.5 text-sm font-bold text-slate-900">{acc.name}</h3>
                                        {acc.account_number && (
                                            <p className="font-mono text-[11px] text-slate-400">
                                                No. Rek: {acc.account_number}
                                            </p>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-semibold text-slate-400 uppercase">
                                            Saldo Fisik
                                        </p>
                                        <p className="font-num text-lg font-bold text-slate-900">
                                            {formatRp(acc.balance)}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-3.5 space-y-2">
                                    <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                        Pecahan Virtual (Ring-Fencing)
                                    </p>
                                    {acc.allocations.length === 0 ? (
                                        <p className="text-xs text-slate-400">Saldo Rp 0 (belum ada alokasi aktif).</p>
                                    ) : (
                                        acc.allocations.map((al) => (
                                            <div
                                                key={al.key}
                                                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                                            >
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className={cn(
                                                            'rounded px-1.5 py-0.5 font-mono text-[10px] font-bold',
                                                            al.project_id === null
                                                                ? 'bg-slate-200 text-slate-700'
                                                                : 'bg-amber-100 text-amber-900',
                                                        )}
                                                    >
                                                        {al.code}
                                                    </span>
                                                    <span className="font-medium text-slate-700">{al.label}</span>
                                                </div>
                                                <span
                                                    className={cn(
                                                        'font-num font-bold',
                                                        al.balance < 0 ? 'text-rose-600' : 'text-slate-900',
                                                    )}
                                                >
                                                    {formatRp(al.balance)}
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* TAB 2: LEDGER */}
                {tab === 'ledger' && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Proyek / Alokasi</th>
                                        <th className="px-4 py-3">Rekening</th>
                                        <th className="px-4 py-3">Keterangan</th>
                                        <th className="px-4 py-3">Arus</th>
                                        <th className="px-4 py-3 text-right">Nominal</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredTx.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                                                Belum ada mutasi kas/bank.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredTx.map((t) => (
                                            <tr key={t.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                                    {t.transaction_date_formatted}
                                                </td>
                                                <td className="px-4 py-3 font-mono font-bold text-[#12203B]">
                                                    {t.ref_no}
                                                </td>
                                                <td className="px-4 py-3 text-slate-700">
                                                    <p className="font-medium">{t.project_label}</p>
                                                    {t.target_project_label && (
                                                        <p className="text-[10.5px] text-amber-700">
                                                            → {t.target_project_label}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">
                                                    {t.account_name}
                                                    {t.target_account_name && (
                                                        <p className="text-[10.5px] text-sky-700">
                                                            → {t.target_account_name}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-medium text-slate-900">{t.description}</p>
                                                    <p className="text-[10.5px] text-slate-400">{t.category_label}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {t.type === 'income' ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                                            <ArrowDownLeft className="h-3 w-3" /> DB
                                                        </span>
                                                    ) : t.type === 'expense' ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                            <ArrowUpRight className="h-3 w-3" /> CR
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                                            <ArrowLeftRight className="h-3 w-3" />{' '}
                                                            {t.type === 'allocation' ? 'ALOKASI' : 'TRF'}
                                                        </span>
                                                    )}
                                                </td>
                                                <td
                                                    className={cn(
                                                        'font-num px-4 py-3 text-right font-bold',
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
                                                <td className="px-4 py-3 text-right">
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
                                                            className="text-slate-400 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    ) : (
                                                        <span className="text-[10px] text-slate-400">Auto</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 3: CASHFLOW TABLE */}
                {tab === 'cashflow' && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
                                {cashflow12m.map((c) => (
                                    <tr key={c.month_key}>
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
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Modal Tambah Mutasi / Transfer / Alokasi */}
            {modalOpen && (
                <div
                    onClick={() => setModalOpen(false)}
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
                                onClick={() => setModalOpen(false)}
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
                                    <input
                                        type="date"
                                        required
                                        value={txForm.data.transaction_date}
                                        onChange={(e) => txForm.setData('transaction_date', e.target.value)}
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
                                        <label className="text-xs font-semibold text-slate-700">Rekening / Kas Tujuan *</label>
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
                                        <label className="text-xs font-semibold text-slate-700">Ke Alokasi Proyek</label>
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
                                <label className="text-xs font-semibold text-slate-700">Nominal (Rp) *</label>
                                <input
                                    type="number"
                                    min={1}
                                    required
                                    value={txForm.data.amount}
                                    onChange={(e) => txForm.setData('amount', Number(e.target.value || 0))}
                                    className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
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
                                    onClick={() => setModalOpen(false)}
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
        </ConstructionShell>
    );
}
