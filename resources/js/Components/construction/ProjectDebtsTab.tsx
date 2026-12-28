import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    CalendarClock,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileSpreadsheet,
    Handshake,
    Info,
    Landmark,
    Plus,
    Receipt,
    Scale,
    Search,
    Trash2,
    TrendingDown,
    TrendingUp,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { DEBT_CATEGORY_LABELS, formatRp, PAYMENT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectDebtRow {
    id: number;
    ref_no: string;
    direction: 'payable' | 'receivable';
    category: string;
    source_type: string | null;
    counterparty_name: string;
    reference_number?: string | null;
    transaction_date?: string;
    due_date?: string | null;
    due_date_formatted: string | null;
    days_until_due?: number | null;
    is_overdue: boolean;
    total_amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    notes: string | null;
    payments?: Array<{
        id: number;
        payment_date: string;
        amount: number;
        account_name: string | null;
        reference_number: string | null;
    }>;
}

interface ProjectDebtsTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    clientReceivable: number;
    debts: ProjectDebtRow[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    onBackToHub: () => void;
    onOpenPayDebt: (debt: ProjectDebtRow) => void;
}

const SOURCE_LABELS: Record<string, string> = {
    purchase: 'Pembelian',
    subcontract: 'Termin Subkon',
    subcontract_term: 'Termin Subkon',
    equipment_rental: 'Sewa Alat',
    manual: 'Manual',
};

export function ProjectDebtsTab({
    projectId,
    projectName,
    todayIso,
    clientReceivable,
    debts,
    suppliers,
    onBackToHub,
    onOpenPayDebt,
}: ProjectDebtsTabProps) {
    const [subTab, setSubTab] = useState<'payable' | 'receivable' | 'history'>('payable');
    const [categoryFilter, setCategoryFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [search, setSearch] = useState('');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [detailDebt, setDetailDebt] = useState<ProjectDebtRow | null>(null);
    const [createModal, setCreateModal] = useState(false);

    const createForm = useForm({
        project_id: String(projectId),
        direction: 'payable' as 'payable' | 'receivable',
        category: 'supplier' as 'supplier' | 'subkon' | 'sewa_alat' | 'pinjaman' | 'lainnya',
        supplier_id: '',
        counterparty_name: '',
        reference_number: '',
        transaction_date: todayIso,
        due_date: '',
        total_amount: 0,
        notes: '',
    });

    const summary = useMemo(() => {
        const openPayables = debts.filter((d) => d.direction === 'payable' && d.remaining_amount > 0);
        const openReceivables = debts.filter((d) => d.direction === 'receivable' && d.remaining_amount > 0);
        const totalPayables = openPayables.reduce((s, d) => s + d.remaining_amount, 0);
        const otherReceivables = openReceivables.reduce((s, d) => s + d.remaining_amount, 0);
        const totalReceivables = clientReceivable + otherReceivables;
        const dueSoonCount = openPayables.filter(
            (d) => d.is_overdue || (d.days_until_due !== null && d.days_until_due !== undefined && d.days_until_due <= 7),
        ).length;

        const sewaAlat = openPayables
            .filter((d) => d.category === 'sewa_alat')
            .reduce((s, d) => s + d.remaining_amount, 0);
        const subkon = openPayables
            .filter((d) => d.category === 'subkon')
            .reduce((s, d) => s + d.remaining_amount, 0);
        const supplier = openPayables
            .filter((d) => d.category === 'supplier')
            .reduce((s, d) => s + d.remaining_amount, 0);
        const pinjaman = openPayables
            .filter((d) => d.category === 'pinjaman' || d.category === 'lainnya')
            .reduce((s, d) => s + d.remaining_amount, 0);

        return {
            payableCount: openPayables.length,
            receivableCount: openReceivables.length + (clientReceivable > 0 ? 1 : 0),
            totalPayables,
            totalReceivables,
            netDiff: totalReceivables - totalPayables,
            dueSoonCount,
            sewaAlat,
            subkon,
            supplier,
            pinjaman,
        };
    }, [debts, clientReceivable]);

    const filteredRows = useMemo(() => {
        const q = search.trim().toLowerCase();
        return debts.filter((d) => {
            if (subTab === 'payable' && d.direction !== 'payable') {
                return false;
            }
            if (subTab === 'receivable' && d.direction !== 'receivable') {
                return false;
            }
            if (subTab === 'history' && d.paid_amount <= 0) {
                return false;
            }
            if (categoryFilter !== 'all') {
                if (categoryFilter === 'pinjaman') {
                    if (d.category !== 'pinjaman' && d.category !== 'lainnya') {
                        return false;
                    }
                } else if (d.category !== categoryFilter) {
                    return false;
                }
            }
            if (statusFilter !== 'all' && d.status !== statusFilter) {
                return false;
            }
            if (q) {
                const hay = `${d.ref_no} ${d.counterparty_name} ${d.notes ?? ''} ${d.reference_number ?? ''}`.toLowerCase();
                if (!hay.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    }, [debts, subTab, categoryFilter, statusFilter, search]);

    const totalPages = Math.max(1, Math.ceil(filteredRows.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedRows = filteredRows.slice((currentPage - 1) * perPage, currentPage * perPage);

    const toggleCategory = (cat: string) => {
        setSubTab('payable');
        setPage(1);
        setCategoryFilter((prev) => (prev === cat ? 'all' : cat));
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post(route('construction.debts.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setCreateModal(false);
                createForm.reset('supplier_id', 'counterparty_name', 'reference_number', 'due_date', 'total_amount', 'notes');
            },
        });
    };

    const cardTitle =
        subTab === 'payable'
            ? 'Daftar Kewajiban Hutang'
            : subTab === 'receivable'
              ? 'Daftar Piutang Proyek'
              : 'Riwayat Pelunasan & Cicilan';

    return (
        <div className="space-y-5">
            {/* Holsite Clean Top Header */}
            <div className="flex items-start gap-3">
                <button
                    type="button"
                    onClick={onBackToHub}
                    aria-label="Kembali ke Menu Proyek"
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Hutang &amp; Piutang
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Hutang supplier, tagihan klien, dan kasbon pekerja.
                    </p>
                </div>
            </div>

            {/* Row 1: 4 Gradient KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Receipt className="h-3.5 w-3.5" />
                            </span>
                            Total Hutang
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            <TrendingDown className="h-2.5 w-2.5" />
                            {summary.payableCount}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(summary.totalPayables)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Total kewajiban yang belum dibayar</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Total Piutang
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            {summary.receivableCount}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(summary.totalReceivables)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Total tagihan yang belum diterima</p>
                </div>

                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Scale className="h-3.5 w-3.5" />
                            </span>
                            Selisih
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            <Info className="h-2.5 w-2.5" />
                            Net
                        </span>
                    </div>
                    <p className={cn('font-num mt-3 text-[22px] font-bold tracking-tight', summary.netDiff < 0 ? 'text-rose-700' : 'text-slate-900')}>
                        {formatRp(summary.netDiff)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Selisih piutang terhadap hutang</p>
                </div>

                <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                <CalendarClock className="h-3.5 w-3.5" />
                            </span>
                            Jatuh Tempo
                        </div>
                        <span
                            className={cn(
                                'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                summary.dueSoonCount === 0
                                    ? 'border-emerald-200/80 bg-white/85 text-emerald-700'
                                    : 'border-rose-300 bg-white/85 text-rose-700',
                            )}
                        >
                            {summary.dueSoonCount === 0 ? 'Aman' : 'Perhatian'}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {summary.dueSoonCount}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Transaksi jatuh tempo dalam 7 hari</p>
                </div>
            </div>

            {/* Row 2: 4 Compact Category Mini Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    { key: 'sewa_alat', label: 'HUTANG SEWA ALAT', amount: summary.sewaAlat, sub: 'Belum dibayar', subClass: 'text-rose-500', icon: Wrench, iconClass: 'text-amber-600' },
                    { key: 'subkon', label: 'HUTANG SUBKONTRAKTOR', amount: summary.subkon, sub: 'Belum dibayar', subClass: 'text-rose-500', icon: Handshake, iconClass: 'text-rose-500' },
                    { key: 'supplier', label: 'HUTANG SUPPLIER', amount: summary.supplier, sub: 'Belum dibayar', subClass: 'text-rose-500', icon: FileSpreadsheet, iconClass: 'text-orange-500' },
                    { key: 'pinjaman', label: 'CICILAN/PINJAMAN', amount: summary.pinjaman, sub: 'Sisa cicilan aktif', subClass: 'text-sky-600', icon: Landmark, iconClass: 'text-sky-600' },
                ].map((c) => {
                    const Icon = c.icon;
                    const active = categoryFilter === c.key;
                    return (
                        <button
                            key={c.key}
                            type="button"
                            onClick={() => toggleCategory(c.key)}
                            className={cn(
                                'rounded-2xl border bg-white px-4 py-3.5 text-left shadow-xs transition hover:border-blue-300',
                                active ? 'border-blue-400 ring-2 ring-blue-100' : 'border-slate-200/80',
                            )}
                        >
                            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                <Icon className={cn('h-3.5 w-3.5', c.iconClass)} />
                                {c.label}
                            </div>
                            <p className="font-num mt-1.5 text-sm font-bold text-slate-900">
                                {formatRp(c.amount)}
                            </p>
                            <p className={cn('mt-0.5 text-[10.5px] font-medium', c.subClass)}>{c.sub}</p>
                        </button>
                    );
                })}
            </div>

            {/* Sub-Tabs & + Catat Hutang */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    {(
                        [
                            { id: 'payable' as const, label: 'Hutang' },
                            { id: 'receivable' as const, label: 'Piutang' },
                            { id: 'history' as const, label: 'Riwayat' },
                        ]
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setSubTab(t.id);
                                setPage(1);
                            }}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                subTab === t.id
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={() => {
                        createForm.setData('direction', subTab === 'receivable' ? 'receivable' : 'payable');
                        setCreateModal(true);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Catat Hutang
                </button>
            </div>

            {/* Main Table Card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                            <Receipt className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">{cardTitle}</h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {projectName}
                        </span>
                        {categoryFilter !== 'all' && (
                            <button
                                type="button"
                                onClick={() => setCategoryFilter('all')}
                                className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-blue-700 hover:bg-blue-100"
                            >
                                {DEBT_CATEGORY_LABELS[categoryFilter] ?? categoryFilter}
                                <X className="h-3 w-3" />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                            aria-label="Filter status hutang"
                            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                        >
                            <option value="all">Semua</option>
                            <option value="unpaid">Unpaid</option>
                            <option value="partial">Partial</option>
                            <option value="paid">Paid</option>
                        </select>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari mitra, dokumen..."
                                className="h-9 w-56 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">No. Sistem / Ref</th>
                                <th className="px-4 py-3">Sumber</th>
                                <th className="px-4 py-3">Pemberi Hutang</th>
                                <th className="px-4 py-3">Keterangan</th>
                                <th className="px-4 py-3">Jatuh Tempo</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Sisa Hutang</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {subTab === 'receivable' && clientReceivable > 0 && (
                                <tr className="bg-emerald-50/30">
                                    <td className="px-5 py-3">
                                        <span className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                                            TERMIN-KLIEN
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                                            Termin Klien
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 font-semibold text-slate-900">Klien Proyek</td>
                                    <td className="px-4 py-3 text-slate-600">Sisa tagihan termin kontrak proyek</td>
                                    <td className="px-4 py-3 text-slate-500">—</td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-700">
                                            Partial
                                        </span>
                                    </td>
                                    <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                        {formatRp(clientReceivable)}
                                    </td>
                                    <td className="px-5 py-3 text-right text-[11px] text-slate-400">Via Pembayaran</td>
                                </tr>
                            )}
                            {pagedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                                        Tidak ada data hutang/piutang sesuai filter.
                                    </td>
                                </tr>
                            ) : (
                                pagedRows.map((d) => {
                                    const sm = PAYMENT_STATUS_META[d.status] ?? PAYMENT_STATUS_META.unpaid;
                                    const sourceLabel = d.source_type
                                        ? SOURCE_LABELS[d.source_type] ?? d.source_type
                                        : DEBT_CATEGORY_LABELS[d.category] ?? 'Manual';
                                    const canDelete =
                                        (!d.source_type || d.source_type === 'manual') && d.paid_amount === 0;
                                    return (
                                        <tr key={d.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                    {d.ref_no}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                    {sourceLabel}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-900">
                                                {d.counterparty_name}
                                            </td>
                                            <td className="max-w-[240px] truncate px-4 py-3 text-slate-600">
                                                {d.notes || DEBT_CATEGORY_LABELS[d.category] || '—'}
                                            </td>
                                            <td
                                                className={cn(
                                                    'font-num px-4 py-3 text-[11.5px]',
                                                    d.is_overdue ? 'font-bold text-rose-600' : 'text-slate-700',
                                                )}
                                            >
                                                <span className="inline-flex items-center gap-1">
                                                    {d.is_overdue && <AlertTriangle className="h-3 w-3" />}
                                                    {d.due_date_formatted || '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        sm.badgeClass,
                                                    )}
                                                >
                                                    {sm.label}
                                                </span>
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                {formatRp(subTab === 'history' ? d.paid_amount : d.remaining_amount)}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetailDebt(d)}
                                                        title="Lihat Detail"
                                                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </button>
                                                    {d.remaining_amount > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenPayDebt(d)}
                                                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                                                        >
                                                            Bayar
                                                        </button>
                                                    )}
                                                    {canDelete && (
                                                        <button
                                                            type="button"
                                                            title="Hapus"
                                                            onClick={() => {
                                                                if (confirm(`Hapus catatan ${d.ref_no}?`)) {
                                                                    router.delete(route('construction.debts.destroy', d.id), {
                                                                        preserveScroll: true,
                                                                    });
                                                                }
                                                            }}
                                                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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

                {/* Pagination Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                    <div className="flex items-center gap-2.5">
                        <select
                            value={perPage}
                            onChange={(e) => {
                                setPerPage(Number(e.target.value));
                                setPage(1);
                            }}
                            aria-label="Baris per halaman"
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700"
                        >
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                        </select>
                        <span>
                            Menampilkan {pagedRows.length} dari {filteredRows.length} data
                        </span>
                    </div>
                    <div className="inline-flex items-center gap-1">
                        <button
                            type="button"
                            disabled={currentPage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[#1D4ED8] px-2 text-xs font-bold text-white">
                            {currentPage}
                        </span>
                        <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                        >
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Modal: Detail Hutang & Riwayat Cicilan */}
            {detailDebt && (
                <div
                    onClick={() => setDetailDebt(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <p className="font-mono text-[11px] font-bold text-blue-700">{detailDebt.ref_no}</p>
                                <h3 className="text-sm font-bold text-slate-900">{detailDebt.counterparty_name}</h3>
                            </div>
                            <button type="button" onClick={() => setDetailDebt(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="space-y-4 p-5 text-xs">
                            <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-slate-50 p-3">
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Total</p>
                                    <p className="font-num mt-0.5 font-bold text-slate-900">{formatRp(detailDebt.total_amount)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Dibayar</p>
                                    <p className="font-num mt-0.5 font-bold text-emerald-700">{formatRp(detailDebt.paid_amount)}</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Sisa</p>
                                    <p className="font-num mt-0.5 font-bold text-rose-600">{formatRp(detailDebt.remaining_amount)}</p>
                                </div>
                            </div>
                            {detailDebt.notes && (
                                <p className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 text-slate-600">
                                    {detailDebt.notes}
                                </p>
                            )}
                            <div>
                                <p className="mb-2 text-[11px] font-bold text-slate-700 uppercase">Riwayat Pembayaran</p>
                                {(detailDebt.payments ?? []).length === 0 ? (
                                    <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-slate-400">
                                        Belum ada riwayat cicilan.
                                    </p>
                                ) : (
                                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                                        {(detailDebt.payments ?? []).map((p) => (
                                            <div key={p.id} className="flex items-center justify-between px-3 py-2.5">
                                                <div>
                                                    <p className="font-semibold text-slate-800">{p.payment_date}</p>
                                                    <p className="text-[10.5px] text-slate-500">{p.account_name || 'Rekening'}</p>
                                                </div>
                                                <span className="font-num font-bold text-emerald-700">{formatRp(p.amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
                            <button type="button" onClick={() => setDetailDebt(null)} className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-600">
                                Tutup
                            </button>
                            {detailDebt.remaining_amount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const target = detailDebt;
                                        setDetailDebt(null);
                                        onOpenPayDebt(target);
                                    }}
                                    className="rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                    Bayar Sekarang
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: + Catat Hutang Baru */}
            {createModal && (
                <div
                    onClick={() => setCreateModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Catat Hutang / Piutang Baru</h3>
                            <button type="button" onClick={() => setCreateModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitCreate} className="space-y-3.5 p-5 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-semibold text-slate-700">Jenis *</label>
                                    <select
                                        value={createForm.data.direction}
                                        onChange={(e) => createForm.setData('direction', e.target.value as 'payable' | 'receivable')}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                                    >
                                        <option value="payable">Hutang (Kewajiban)</option>
                                        <option value="receivable">Piutang (Tagihan)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="font-semibold text-slate-700">Kategori *</label>
                                    <select
                                        value={createForm.data.category}
                                        onChange={(e) => createForm.setData('category', e.target.value as 'supplier' | 'subkon' | 'sewa_alat' | 'pinjaman' | 'lainnya')}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="supplier">Hutang Supplier</option>
                                        <option value="subkon">Hutang Subkontraktor</option>
                                        <option value="sewa_alat">Hutang Sewa Alat</option>
                                        <option value="pinjaman">Cicilan / Pinjaman</option>
                                        <option value="lainnya">Lainnya</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="font-semibold text-slate-700">Pemberi Hutang / Mitra *</label>
                                <input
                                    type="text"
                                    required
                                    list="debt-suppliers-list"
                                    value={createForm.data.counterparty_name}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        const match = suppliers.find((s) => s.name === val);
                                        createForm.setData((prev) => ({
                                            ...prev,
                                            counterparty_name: val,
                                            supplier_id: match ? String(match.id) : '',
                                        }));
                                    }}
                                    placeholder="Nama supplier / vendor / pihak..."
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                                <datalist id="debt-suppliers-list">
                                    {suppliers.map((s) => (
                                        <option key={s.id} value={s.name} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-semibold text-slate-700">Tanggal Transaksi *</label>
                                    <input
                                        type="date"
                                        required
                                        value={createForm.data.transaction_date}
                                        onChange={(e) => createForm.setData('transaction_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="font-semibold text-slate-700">Jatuh Tempo</label>
                                    <input
                                        type="date"
                                        value={createForm.data.due_date}
                                        onChange={(e) => createForm.setData('due_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="font-semibold text-slate-700">Nominal Total (Rp) *</label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={createForm.data.total_amount || ''}
                                        onChange={(e) => createForm.setData('total_amount', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="font-semibold text-slate-700">No. Referensi</label>
                                    <input
                                        type="text"
                                        value={createForm.data.reference_number}
                                        onChange={(e) => createForm.setData('reference_number', e.target.value)}
                                        placeholder="Opsional..."
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="font-semibold text-slate-700">Keterangan</label>
                                <textarea
                                    rows={2}
                                    value={createForm.data.notes}
                                    onChange={(e) => createForm.setData('notes', e.target.value)}
                                    placeholder="Catatan kewajiban..."
                                    className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setCreateModal(false)} className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
                                    Batal
                                </button>
                                <button type="submit" disabled={createForm.processing} className="rounded-full bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]">
                                    Simpan Catatan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
