import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    Plus,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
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
            headerActions={
                <button
                    type="button"
                    onClick={() => setCreateModal(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14]"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Catat Hutang / Piutang
                </button>
            }
        >
            <Head title="Hutang & Piutang — RIM Konstruksi" />

            <div className="space-y-5">
                <div>
                    <Link
                        href={route('construction.office.index')}
                        className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-3 w-3" />
                        Perusahaan / Kantor
                    </Link>
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">
                        Hutang &amp; Piutang Konstruksi
                    </h1>
                    <p className="text-xs text-slate-500">
                        Hutang dari pembelian material kredit otomatis tercatat di sini dan langsung mengurangi <strong>Est. Margin Proyek</strong>.
                    </p>
                </div>

                {/* 4 Top KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Hutang Berjalan</p>
                        <p className="font-num mt-1.5 text-xl font-bold text-rose-600">
                            {formatCompactRp(summary.total_payable)}
                        </p>
                        <p className="font-num mt-0.5 text-[10.5px] text-slate-400">
                            {formatRp(summary.total_payable)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Piutang Lain-lain</p>
                        <p className="font-num mt-1.5 text-xl font-bold text-emerald-700">
                            {formatCompactRp(summary.total_receivable)}
                        </p>
                        <p className="font-num mt-0.5 text-[10.5px] text-slate-400">
                            {formatRp(summary.total_receivable)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Hutang Supplier Material</p>
                        <p className="font-num mt-1.5 text-xl font-bold text-slate-900">
                            {formatCompactRp(summary.by_category.supplier)}
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-slate-400">
                            Subkon: {formatCompactRp(summary.by_category.subkon)} · Alat:{' '}
                            {formatCompactRp(summary.by_category.sewa_alat)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
                        <p className="flex items-center gap-1 text-xs font-semibold text-amber-800">
                            <AlertTriangle className="h-3.5 w-3.5" /> Jatuh Tempo ≤ 7 Hari
                        </p>
                        <p className="font-num mt-1.5 text-xl font-bold text-amber-900">
                            {summary.due_soon_count} tagihan
                        </p>
                        <p className="mt-0.5 text-[10.5px] text-amber-700">Segera jadwalkan pembayaran</p>
                    </div>
                </div>

                {/* Filter Tabs */}
                <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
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
                                'rounded-full px-4 py-1.5 font-semibold transition',
                                tab === t.key ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                <tr>
                                    <th className="px-4 py-3">Ref</th>
                                    <th className="px-4 py-3">Proyek &amp; Sumber</th>
                                    <th className="px-4 py-3">Pemberi Hutang / Mitra</th>
                                    <th className="px-4 py-3">Jatuh Tempo</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Sisa / Total</th>
                                    <th className="px-4 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredDebts.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                                            Tidak ada catatan pada tab ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredDebts.map((d) => {
                                        const sm = PAYMENT_STATUS_META[d.status] ?? PAYMENT_STATUS_META.unpaid;
                                        return (
                                            <tr key={d.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-bold text-[#12203B]">
                                                    {d.ref_no}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-900">{d.project_label}</p>
                                                    <p className="text-[10.5px] text-slate-400">
                                                        {DEBT_CATEGORY_LABELS[d.category] ?? d.category}
                                                        {d.source_type === 'purchase' ? ' · Auto Pembelian' : ''}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-900">{d.counterparty_name}</p>
                                                    {d.notes && (
                                                        <p className="max-w-[260px] truncate text-[10.5px] text-slate-500">
                                                            {d.notes}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span
                                                        className={cn(
                                                            'font-num text-[11px] font-semibold',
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
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                            sm.badgeClass,
                                                        )}
                                                    >
                                                        {sm.label}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3 text-right">
                                                    <p className="font-bold text-slate-900">
                                                        {formatRp(d.remaining_amount)}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400">
                                                        dari {formatRp(d.total_amount)}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-2">
                                                        {d.remaining_amount > 0 ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => openPayModal(d)}
                                                                className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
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
                                                                className="text-slate-400 hover:text-rose-600"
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

            {/* Modal Catat Hutang/Piutang */}
            {createModal && (
                <div
                    onClick={() => setCreateModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">Catat Hutang / Piutang Baru</h2>
                            <button
                                type="button"
                                onClick={() => setCreateModal(false)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitCreate} className="space-y-3.5 p-5">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Jenis *</label>
                                    <select
                                        value={createForm.data.direction}
                                        onChange={(e) =>
                                            createForm.setData('direction', e.target.value as 'payable' | 'receivable')
                                        }
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                                    >
                                        <option value="payable">Hutang (Harus Dibayar)</option>
                                        <option value="receivable">Piutang (Akan Diterima)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Kategori *</label>
                                    <select
                                        value={createForm.data.category}
                                        onChange={(e) => createForm.setData('category', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="supplier">Hutang Supplier</option>
                                        <option value="subkon">Hutang Subkon</option>
                                        <option value="sewa_alat">Hutang Sewa Alat</option>
                                        <option value="pinjaman">Cicilan / Pinjaman</option>
                                        <option value="lainnya">Lainnya</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Proyek Terkait</label>
                                    <select
                                        value={createForm.data.project_id}
                                        onChange={(e) => createForm.setData('project_id', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="">Kantor (Umum)</option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.code} · {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Pilih Supplier (Opsional)</label>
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
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="">Ketik manual...</option>
                                        {suppliers.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Pihak / Supplier *</label>
                                <input
                                    type="text"
                                    required
                                    value={createForm.data.counterparty_name}
                                    onChange={(e) => createForm.setData('counterparty_name', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal (Rp) *</label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={createForm.data.total_amount}
                                        onChange={(e) =>
                                            createForm.setData('total_amount', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tgl Transaksi *</label>
                                    <input
                                        type="date"
                                        required
                                        value={createForm.data.transaction_date}
                                        onChange={(e) => createForm.setData('transaction_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Jatuh Tempo</label>
                                    <input
                                        type="date"
                                        value={createForm.data.due_date}
                                        onChange={(e) => createForm.setData('due_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2 text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Catatan</label>
                                <input
                                    type="text"
                                    value={createForm.data.notes}
                                    onChange={(e) => createForm.setData('notes', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setCreateModal(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    Simpan Catatan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Bayar Hutang / Terima Piutang */}
            {payDebt && (
                <div
                    onClick={() => setPayDebt(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <p className="font-mono text-[11px] font-bold text-[#12203B]">{payDebt.ref_no}</p>
                                <h2 className="text-sm font-bold text-slate-900">
                                    {payDebt.direction === 'receivable' ? 'Terima Pembayaran Piutang' : 'Bayar Cicilan / Pelunasan Hutang'}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPayDebt(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitPay} className="space-y-3.5 p-5">
                            <div className="rounded-xl bg-slate-50 p-3 text-xs">
                                <p className="font-semibold text-slate-900">{payDebt.counterparty_name}</p>
                                <p className="mt-0.5 text-slate-500">
                                    Sisa Tagihan:{' '}
                                    <strong className="font-num text-rose-600">
                                        {formatRp(payDebt.remaining_amount)}
                                    </strong>
                                </p>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Rekening / Kas *</label>
                                <select
                                    required
                                    value={payForm.data.account_id}
                                    onChange={(e) => payForm.setData('account_id', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                >
                                    {accounts.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.code} · {a.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal Bayar *</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={payDebt.remaining_amount}
                                        required
                                        value={payForm.data.amount}
                                        onChange={(e) => payForm.setData('amount', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal Bayar *</label>
                                    <input
                                        type="date"
                                        required
                                        value={payForm.data.payment_date}
                                        onChange={(e) => payForm.setData('payment_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">No. Referensi / Catatan</label>
                                <input
                                    type="text"
                                    value={payForm.data.notes}
                                    onChange={(e) => payForm.setData('notes', e.target.value)}
                                    placeholder="Transfer BNI / Lunas nota..."
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setPayDebt(null)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={payForm.processing}
                                    className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                    {payForm.processing ? 'Memproses...' : 'Konfirmasi Pembayaran'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ConstructionShell>
    );
}
