import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Check,
    CheckCircle2,
    ChevronDown,
    Plus,
    Scale,
    Search,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import {
    DEBT_CATEGORY_LABELS,
    formatCompactRp,
    formatRp,
    PAYMENT_STATUS_META,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface DebtRow {
    id: number;
    ref_no: string;
    project_id: number | null;
    project_label: string;
    direction: 'payable' | 'receivable';
    category: string;
    source_type: string | null;
    counterparty_name: string;
    reference_number: string | null;
    transaction_date: string;
    due_date: string | null;
    due_date_formatted: string | null;
    is_overdue: boolean;
    total_amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    notes: string | null;
    payments: Array<{
        id: number;
        payment_date: string;
        amount: number;
        account_name: string | null;
        reference_number: string | null;
        notes: string | null;
    }>;
}

interface Props extends PageProps {
    todayIso: string;
    summary: {
        total_payable: number;
        total_receivable: number;
        net: number;
        due_soon_count: number;
        by_category: {
            supplier: number;
            subkon: number;
            sewa_alat: number;
            pinjaman: number;
        };
    };
    debts: DebtRow[];
    projects: Array<{ id: number; code: string; name: string }>;
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts: Array<{ id: number; code: string; name: string; account_type: string }>;
}

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const SELECT_CLASS =
    'h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';

export default function ConstructionDebtsIndex({
    todayIso,
    summary,
    debts,
    projects,
    suppliers,
    accounts,
}: Props) {
    const [tab, setTab] = useState<'payable' | 'receivable' | 'paid'>('payable');
    const [searchQuery, setSearchQuery] = useState('');
    const [createModal, setCreateModal] = useState(false);
    const [payDebt, setPayDebt] = useState<DebtRow | null>(null);

    const createForm = useForm({
        project_id: '',
        direction: 'payable' as 'payable' | 'receivable',
        category: 'supplier',
        supplier_id: '',
        counterparty_name: '',
        reference_number: '',
        transaction_date: todayIso,
        due_date: '',
        total_amount: 0,
        notes: '',
    });

    const payForm = useForm({
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        payment_date: todayIso,
        amount: 0,
        reference_number: '',
        notes: '',
    });

    const openPayModal = (d: DebtRow) => {
        setPayDebt(d);
        payForm.setData({
            account_id: accounts[0]?.id ? String(accounts[0].id) : '',
            payment_date: todayIso,
            amount: d.remaining_amount,
            reference_number: '',
            notes: '',
        });
    };

    const filteredDebts = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return debts.filter((d) => {
            if (tab === 'paid') {
                if (d.status !== 'paid') return false;
            } else {
                if (d.direction !== tab || d.status === 'paid') return false;
            }
            if (!q) return true;
            return (
                d.ref_no.toLowerCase().includes(q) ||
                d.counterparty_name.toLowerCase().includes(q) ||
                d.project_label.toLowerCase().includes(q)
            );
        });
    }, [debts, tab, searchQuery]);

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post(route('construction.debts.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setCreateModal(false);
                createForm.reset('counterparty_name', 'reference_number', 'total_amount', 'notes');
            },
        });
    };

    const submitPay = (e: React.FormEvent) => {
        e.preventDefault();
        if (!payDebt) return;
        payForm.post(route('construction.debts.pay', payDebt.id), {
            preserveScroll: true,
            onSuccess: () => setPayDebt(null),
        });
    };

    return (
        <ConstructionShell
            activeNav="debts"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari ref HUT/PIU, supplier, atau proyek..."
        >
            <Head title="Hutang & Piutang — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Unified Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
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
                                Hutang &amp; Piutang
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Hutang supplier, subkon, sewa alat, dan piutang seluruh proyek &amp; kantor.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setCreateModal(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Catat Hutang / Piutang
                    </button>
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                <Scale className="h-3.5 w-3.5" />
                            </span>
                            Total Hutang Berjalan
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_payable)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Kewajiban belum lunas</p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Piutang Lain-lain
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_receivable)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Tagihan akan diterima</p>
                    </div>

                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Scale className="h-3.5 w-3.5" />
                            </span>
                            Hutang Supplier Material
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.by_category.supplier)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                            Subkon: {formatCompactRp(summary.by_category.subkon)} · Alat: {formatCompactRp(summary.by_category.sewa_alat)}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <AlertTriangle className="h-3.5 w-3.5" />
                            </span>
                            Jatuh Tempo ≤ 7 Hari
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.due_soon_count} tagihan
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Segera jadwalkan pembayaran</p>
                    </div>
                </div>

                {/* Soft Pill Tabs */}
                <div>
                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                        {[
                            { key: 'payable', label: 'Hutang Berjalan' },
                            { key: 'receivable', label: 'Piutang Berjalan' },
                            { key: 'paid', label: 'Riwayat Lunas' },
                        ].map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key as typeof tab)}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    tab === t.key
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Main Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Scale className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'payable'
                                    ? 'Daftar Hutang Berjalan'
                                    : tab === 'receivable'
                                      ? 'Daftar Piutang Berjalan'
                                      : 'Riwayat Hutang & Piutang Lunas'}
                            </h2>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari ref, pihak, proyek..."
                                className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Ref</th>
                                    <th className="px-4 py-3">Proyek &amp; Sumber</th>
                                    <th className="px-4 py-3">Pemberi Hutang / Mitra</th>
                                    <th className="px-4 py-3">Jatuh Tempo</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Sisa / Total</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredDebts.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-16 text-center">
                                            <Scale className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                            <p className="text-sm font-bold text-slate-700">Tidak Ada Catatan</p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                Belum ada data hutang atau piutang pada tab ini.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredDebts.map((d) => {
                                        const sm = PAYMENT_STATUS_META[d.status] ?? PAYMENT_STATUS_META.unpaid;
                                        return (
                                            <tr key={d.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {d.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{d.project_label}</p>
                                                    <p className="text-[11px] text-slate-400">
                                                        {DEBT_CATEGORY_LABELS[d.category] ?? d.category}
                                                        {d.source_type === 'purchase' ? ' · Auto Pembelian' : ''}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{d.counterparty_name}</p>
                                                    {d.notes && (
                                                        <p className="max-w-[260px] truncate text-[11px] text-slate-500">
                                                            {d.notes}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <span
                                                        className={cn(
                                                            'font-num text-[11.5px] font-semibold',
                                                            d.is_overdue ? 'text-rose-600' : 'text-slate-600',
                                                        )}
                                                    >
                                                        {d.due_date_formatted || '—'}
                                                    </span>
                                                    {d.is_overdue && (
                                                        <p className="text-[10px] font-bold text-rose-600">
                                                            Lewat Jatuh Tempo
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            sm.badgeClass,
                                                        )}
                                                    >
                                                        {sm.label}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right">
                                                    <p className="font-bold text-slate-900">
                                                        {formatRp(d.remaining_amount)}
                                                    </p>
                                                    <p className="text-[10.5px] text-slate-400">
                                                        dari {formatRp(d.total_amount)}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        {d.remaining_amount > 0 ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => openPayModal(d)}
                                                                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-emerald-600 px-3 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                                                            >
                                                                <Wallet className="h-3 w-3" />
                                                                {d.direction === 'receivable' ? 'Terima' : 'Bayar'}
                                                            </button>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                                                <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                                                            </span>
                                                        )}
                                                        {d.source_type !== 'purchase' && d.payments.length === 0 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (confirm(`Hapus catatan ${d.ref_no}?`)) {
                                                                        router.delete(
                                                                            route('construction.debts.destroy', d.id),
                                                                            { preserveScroll: true },
                                                                        );
                                                                    }
                                                                }}
                                                                className="rounded-[8px] p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        )}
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

            {/* Modal Catat Hutang/Piutang (Holsite) */}
            {createModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={submitCreate}
                        className="flex max-h-[92vh] w-full max-w-[580px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Scale className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Catat Hutang / Piutang Baru
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Tambahkan tagihan supplier, subkon, sewa alat, atau piutang.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateModal(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Jenis *</label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.direction}
                                                onChange={(e) =>
                                                    createForm.setData('direction', e.target.value as 'payable' | 'receivable')
                                                }
                                                className={SELECT_CLASS}
                                            >
                                                <option value="payable">Hutang (Harus Dibayar)</option>
                                                <option value="receivable">Piutang (Akan Diterima)</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Kategori *</label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.category}
                                                onChange={(e) => createForm.setData('category', e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="supplier">Hutang Supplier</option>
                                                <option value="subkon">Hutang Subkon</option>
                                                <option value="sewa_alat">Hutang Sewa Alat</option>
                                                <option value="pinjaman">Cicilan / Pinjaman</option>
                                                <option value="lainnya">Lainnya</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Proyek Terkait</label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.project_id}
                                                onChange={(e) => createForm.setData('project_id', e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Kantor (Umum)</option>
                                                {projects.map((p) => (
                                                    <option key={p.id} value={p.id}>
                                                        {p.code} · {p.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Pilih Supplier (Opsional)</label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.supplier_id}
                                                onChange={(e) => {
                                                    const sid = e.target.value;
                                                    const found = suppliers.find((s) => String(s.id) === sid);
                                                    createForm.setData((prev) => ({
                                                        ...prev,
                                                        supplier_id: sid,
                                                        counterparty_name: found ? found.name : prev.counterparty_name,
                                                    }));
                                                }}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Ketik manual...</option>
                                                {suppliers.map((s) => (
                                                    <option key={s.id} value={s.id}>
                                                        {s.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Nama Pihak / Supplier *</label>
                                    <input
                                        type="text"
                                        required
                                        value={createForm.data.counterparty_name}
                                        onChange={(e) => createForm.setData('counterparty_name', e.target.value)}
                                        placeholder="Nama supplier / vendor / mitra..."
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Nominal *</label>
                                        <RupiahInput
                                            min={1}
                                            required
                                            value={createForm.data.total_amount}
                                            onValueChange={(val) => createForm.setData('total_amount', val)}
                                            className={cn(INPUT_CLASS, 'font-bold')}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Tgl Transaksi *</label>
                                        <ConstructionDatePicker
                                            required
                                            value={createForm.data.transaction_date}
                                            onChange={(val) => createForm.setData('transaction_date', val)}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Jatuh Tempo</label>
                                        <ConstructionDatePicker
                                            value={createForm.data.due_date}
                                            onChange={(val) => createForm.setData('due_date', val)}
                                            placeholder="Pilih tanggal..."
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Catatan</label>
                                    <input
                                        type="text"
                                        value={createForm.data.notes}
                                        onChange={(e) => createForm.setData('notes', e.target.value)}
                                        placeholder="Keterangan tambahan..."
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setCreateModal(false)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5 text-rose-500" />
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={createForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                Simpan Catatan
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal Bayar Hutang / Terima Piutang (Holsite) */}
            {payDebt && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={submitPay}
                        className="flex max-h-[90vh] w-full max-w-[460px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-emerald-600 shadow-2xs">
                                    <Wallet className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-[16px] font-bold text-slate-900">
                                        {payDebt.direction === 'receivable' ? 'Terima Pembayaran Piutang' : 'Bayar Cicilan / Pelunasan'}
                                    </h2>
                                    <p className="font-mono text-[11px] font-semibold text-slate-500">{payDebt.ref_no}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPayDebt(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="rounded-[8px] bg-slate-50 p-3 text-xs">
                                    <p className="font-semibold text-slate-900">{payDebt.counterparty_name}</p>
                                    <p className="mt-0.5 text-slate-500">
                                        Sisa Tagihan:{' '}
                                        <strong className="font-num text-rose-600">
                                            {formatRp(payDebt.remaining_amount)}
                                        </strong>
                                    </p>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Rekening / Kas *</label>
                                    <div className="relative">
                                        <select
                                            required
                                            value={payForm.data.account_id}
                                            onChange={(e) => payForm.setData('account_id', e.target.value)}
                                            className={SELECT_CLASS}
                                        >
                                            {accounts.map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.code} · {a.name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Nominal Bayar *</label>
                                        <RupiahInput
                                            min={1}
                                            max={payDebt.remaining_amount}
                                            required
                                            value={payForm.data.amount}
                                            onValueChange={(val) => payForm.setData('amount', val)}
                                            className={cn(INPUT_CLASS, 'font-bold')}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Tanggal Bayar *</label>
                                        <ConstructionDatePicker
                                            required
                                            value={payForm.data.payment_date}
                                            onChange={(val) => payForm.setData('payment_date', val)}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>No. Referensi / Catatan</label>
                                    <input
                                        type="text"
                                        value={payForm.data.notes}
                                        onChange={(e) => payForm.setData('notes', e.target.value)}
                                        placeholder="Transfer BNI / Lunas nota..."
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setPayDebt(null)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5 text-rose-500" />
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={payForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                {payForm.processing ? 'Memproses...' : 'Konfirmasi'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </ConstructionShell>
    );
}
