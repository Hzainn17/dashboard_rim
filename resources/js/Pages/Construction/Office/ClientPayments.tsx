import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Calendar,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Eye,
    FileEdit,
    Info,
    MoreHorizontal,
    Plus,
    Printer,
    Search,
    Trash2,
    TrendingUp,
    Wallet,
    X,
} from 'lucide-react';
import {
    ClientPaymentDetailModal,
    EditClientPaymentModal,
    PaymentAccountOption,
    PaymentProjectOption,
    ProjectClientPaymentRow,
    ReceiptExportModal,
    RecordClientPaymentModal,
} from '@/Components/construction/ClientPaymentModals';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface OfficePaymentRow extends ProjectClientPaymentRow {
    project_id: number;
    project_code: string;
    project_name: string;
    client_name: string;
    client_phone: string | null;
    receipt_url: string;
}

interface Props extends PageProps {
    todayIso: string;
    summary: {
        total_contract_value: number;
        total_client_paid: number;
        total_client_receivable: number;
        overdue_total: number;
        payments_count: number;
    };
    accounts: PaymentAccountOption[];
    projects: PaymentProjectOption[];
    payments: OfficePaymentRow[];
}

interface FloatingMenuState {
    id: number;
    top: number;
    left: number;
}

function formatShortDate(iso: string): string {
    if (!iso) {
        return '';
    }
    const parts = iso.split('-');
    if (parts.length !== 3) {
        return iso;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function OfficeClientPayments({
    todayIso,
    summary,
    accounts,
    projects,
    payments,
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [projectFilter, setProjectFilter] = useState('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [draftFrom, setDraftFrom] = useState('');
    const [draftTo, setDraftTo] = useState('');
    const [datePopoverOpen, setDatePopoverOpen] = useState(false);
    const [pageSize, setPageSize] = useState(10);
    const [page, setPage] = useState(1);

    // Modals state
    const [recordModalOpen, setRecordModalOpen] = useState(false);
    const [detailPayment, setDetailPayment] = useState<OfficePaymentRow | null>(null);
    const [editPayment, setEditPayment] = useState<OfficePaymentRow | null>(null);
    const [receiptPayment, setReceiptPayment] = useState<OfficePaymentRow | null>(null);

    // Floating dropdown menu state (never clipped by overflow-x-auto)
    const [openMenu, setOpenMenu] = useState<FloatingMenuState | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const datePopoverRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!openMenu) {
            return;
        }
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenu(null);
            }
        };
        const handleScrollOrResize = () => setOpenMenu(null);
        document.addEventListener('mousedown', handleClickOutside);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [openMenu]);

    useEffect(() => {
        if (!datePopoverOpen) {
            return;
        }
        const handleClickOutside = (e: MouseEvent) => {
            if (datePopoverRef.current && !datePopoverRef.current.contains(e.target as Node)) {
                setDatePopoverOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [datePopoverOpen]);

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return payments.filter((p) => {
            if (projectFilter !== 'all' && String(p.project_id) !== projectFilter) {
                return false;
            }
            if (dateFrom && p.payment_date < dateFrom) {
                return false;
            }
            if (dateTo && p.payment_date > dateTo) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                p.ref_no.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                p.project_name.toLowerCase().includes(q) ||
                p.term_name.toLowerCase().includes(q) ||
                (p.payment_method || '').toLowerCase().includes(q) ||
                (p.account_name || '').toLowerCase().includes(q) ||
                (p.notes || '').toLowerCase().includes(q) ||
                (p.reference_number || '').toLowerCase().includes(q)
            );
        });
    }, [payments, projectFilter, dateFrom, dateTo, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const paginatedPayments = useMemo(
        () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
        [filtered, safePage, pageSize],
    );

    const activeMenuPayment = useMemo(
        () => (openMenu ? payments.find((p) => p.id === openMenu.id) ?? null : null),
        [openMenu, payments],
    );

    const editProjectTerms = useMemo(() => {
        if (!editPayment) {
            return [];
        }
        return projects.find((pr) => pr.id === editPayment.project_id)?.terms ?? [];
    }, [editPayment, projects]);

    const editProjectCode = useMemo(() => {
        if (!editPayment) {
            return '';
        }
        return editPayment.project_code;
    }, [editPayment]);

    const editProjectName = useMemo(() => {
        if (!editPayment) {
            return '';
        }
        return editPayment.project_name;
    }, [editPayment]);

    const toggleRowMenu = (id: number, trigger: HTMLButtonElement) => {
        if (openMenu && openMenu.id === id) {
            setOpenMenu(null);
            return;
        }
        const rect = trigger.getBoundingClientRect();
        const menuWidth = 186;
        const menuHeight = 140;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < menuHeight + 12 ? Math.max(12, rect.top - menuHeight - 6) : rect.bottom + 6;
        const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
        setOpenMenu({ id, top, left });
    };

    const handleDeletePayment = (payment: OfficePaymentRow) => {
        setOpenMenu(null);
        if (
            confirm(
                `Hapus penerimaan ${payment.ref_no} (${formatRp(payment.amount)})? Mutasi bank terkait juga akan dibatalkan.`,
            )
        ) {
            router.delete(route('construction.projects.payments.destroy', [payment.project_id, payment.id]), {
                preserveScroll: true,
            });
        }
    };

    const dateRangeLabel =
        dateFrom && dateTo
            ? `${formatShortDate(dateFrom)} – ${formatShortDate(dateTo)}`
            : dateFrom
              ? `Dari ${formatShortDate(dateFrom)}`
              : dateTo
                ? `Sampai ${formatShortDate(dateTo)}`
                : 'Pilih rentang...';

    const hasDateRange = Boolean(dateFrom || dateTo);

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={(val) => {
                setSearchQuery(val);
                setPage(1);
            }}
            searchPlaceholder="Cari referensi, proyek, atau catatan..."
        >
            <Head title="Pembayaran — Perusahaan / Kantor" />

            <div className="space-y-5">
                {/* Holsite 1:1 Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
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
                                Pembayaran
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Pusat kendali penerimaan termin dan manajemen pelunasan piutang proyek.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setRecordModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Catat Pembayaran
                    </button>
                </div>

                {/* 4 Gradient-Tinted KPI Cards (Holsite Ref 1) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                    <Wallet className="h-3.5 w-3.5" />
                                </span>
                                Total Kontrak
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                <Info className="h-2.5 w-2.5 text-sky-600" />
                                Accrual
                            </span>
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_contract_value)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                            Akumulasi nilai proyek belum Selesai
                        </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                    <Wallet className="h-3.5 w-3.5" />
                                </span>
                                Sudah Diterima
                            </div>
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                <TrendingUp className="h-2.5 w-2.5" />
                                Bruto
                            </span>
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_client_paid)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                            Nilai BRUTO pembayaran klien
                        </p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                    <Clock className="h-3.5 w-3.5" />
                                </span>
                                Piutang Termin
                            </div>
                            <span className="rounded-full border border-amber-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                Outstanding
                            </span>
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_client_receivable)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                            Total tagihan termin yang belum lunas
                        </p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                    <AlertCircle className="h-3.5 w-3.5" />
                                </span>
                                Jatuh Tempo
                            </div>
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-rose-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                                Urgent
                            </span>
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.overdue_total)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                            Termin melewati batas bayar
                        </p>
                    </div>
                </div>

                {/* Jurnal Penerimaan Kas Klien Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <Wallet className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                Jurnal Penerimaan Kas Klien
                            </h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {/* Project Filter */}
                            <div className="relative">
                                <select
                                    value={projectFilter}
                                    onChange={(e) => {
                                        setProjectFilter(e.target.value);
                                        setPage(1);
                                    }}
                                    aria-label="Filter proyek"
                                    className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Proyek</option>
                                    {projects.map((pr) => (
                                        <option key={pr.id} value={String(pr.id)}>
                                            {pr.code} · {pr.name}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>

                            {/* Date Range Filter Popover */}
                            <div ref={datePopoverRef} className="relative">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDraftFrom(dateFrom);
                                        setDraftTo(dateTo);
                                        setDatePopoverOpen((o) => !o);
                                    }}
                                    className={cn(
                                        'inline-flex h-9 items-center gap-2 rounded-[8px] border px-3 text-xs font-medium transition',
                                        hasDateRange
                                            ? 'border-blue-200 bg-blue-50/60 text-blue-700'
                                            : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 hover:bg-white hover:text-slate-700',
                                    )}
                                >
                                    <span className="truncate">{dateRangeLabel}</span>
                                    <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                </button>

                                {datePopoverOpen && (
                                    <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                                        <div className="mb-3 flex items-center justify-between">
                                            <p className="text-xs font-bold text-slate-900">Rentang Tanggal</p>
                                            <button
                                                type="button"
                                                onClick={() => setDatePopoverOpen(false)}
                                                className="rounded-md p-0.5 text-slate-400 hover:text-slate-700"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        <div className="space-y-3">
                                            <div>
                                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                                    Dari
                                                </label>
                                                <ConstructionDatePicker
                                                    value={draftFrom}
                                                    onChange={setDraftFrom}
                                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-blue-400 focus:bg-white focus:outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                                                    Sampai
                                                </label>
                                                <ConstructionDatePicker
                                                    value={draftTo}
                                                    onChange={setDraftTo}
                                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 focus:border-blue-400 focus:bg-white focus:outline-none"
                                                />
                                            </div>
                                        </div>
                                        <div className="mt-4 flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setDateFrom('');
                                                    setDateTo('');
                                                    setDraftFrom('');
                                                    setDraftTo('');
                                                    setPage(1);
                                                    setDatePopoverOpen(false);
                                                }}
                                                className="h-8 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                            >
                                                Reset
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setDateFrom(draftFrom);
                                                    setDateTo(draftTo);
                                                    setPage(1);
                                                    setDatePopoverOpen(false);
                                                }}
                                                className="h-8 rounded-[8px] bg-[#0F4CB8] px-3.5 text-xs font-semibold text-white hover:bg-[#0D419F]"
                                            >
                                                Terapkan
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Search Input */}
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setPage(1);
                                    }}
                                    placeholder="Cari referensi, catatan..."
                                    className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Tanggal</th>
                                    <th className="px-4 py-3">ID / Ref</th>
                                    <th className="px-4 py-3">Proyek</th>
                                    <th className="px-4 py-3">Metode</th>
                                    <th className="px-4 py-3">Catatan</th>
                                    <th className="px-4 py-3 text-right">Total Nominal</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {paginatedPayments.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-16 text-center">
                                            <Wallet className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                            <p className="text-sm font-bold text-slate-700">
                                                Belum Ada Pembayaran
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                Belum ada transaksi pembayaran klien yang sesuai filter.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedPayments.map((p) => (
                                        <tr key={p.id} className="transition hover:bg-slate-50/60">
                                            <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                                                {p.payment_date_slash || p.payment_date_formatted}
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                    {p.ref_no}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                <Link
                                                    href={route('construction.projects.show', p.project_id)}
                                                    title={p.project_name}
                                                    className="inline-block rounded-md border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                                                >
                                                    {p.project_code}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-700">
                                                {p.payment_method || p.account_name}
                                            </td>
                                            <td className="max-w-[260px] truncate px-4 py-3.5 text-slate-500">
                                                {p.notes || '-'}
                                            </td>
                                            <td className="font-num whitespace-nowrap px-4 py-3.5 text-right font-bold text-slate-900">
                                                {formatRp(p.amount)}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        title="Lihat Detail Pembayaran"
                                                        aria-label={`Detail pembayaran ${p.ref_no}`}
                                                        onClick={() => setDetailPayment(p)}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Menu aksi ${p.ref_no}`}
                                                        onClick={(e) => toggleRowMenu(p.id, e.currentTarget)}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer (Holsite Ref 1) */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <select
                                    aria-label="Jumlah baris per halaman"
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setPage(1);
                                    }}
                                    className="h-8 appearance-none rounded-[8px] border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                                >
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                            </div>
                            <span>
                                Menampilkan{' '}
                                <strong className="text-slate-700">{paginatedPayments.length}</strong> dari{' '}
                                <strong className="text-slate-700">{filtered.length}</strong> data
                            </span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                disabled={safePage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                aria-label="Halaman sebelumnya"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                            >
                                <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-[8px] bg-[#0F4CB8] px-2.5 text-xs font-bold text-white shadow-2xs">
                                {safePage}
                            </span>
                            <button
                                type="button"
                                disabled={safePage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                aria-label="Halaman berikutnya"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                            >
                                <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Floating Action Dropdown Menu (Holsite Ref 5) */}
            {openMenu && activeMenuPayment && (
                <div
                    ref={menuRef}
                    style={{ top: openMenu.top, left: openMenu.left }}
                    className="fixed z-40 w-[186px] rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl"
                >
                    <button
                        type="button"
                        onClick={() => {
                            setReceiptPayment(activeMenuPayment);
                            setOpenMenu(null);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <Printer className="h-4 w-4 text-slate-500" />
                        Cetak Kwitansi
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setEditPayment(activeMenuPayment);
                            setOpenMenu(null);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                        <FileEdit className="h-4 w-4 text-slate-500" />
                        Edit Pembayaran
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                        type="button"
                        onClick={() => handleDeletePayment(activeMenuPayment)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                    >
                        <Trash2 className="h-4 w-4" />
                        Hapus Pembayaran
                    </button>
                </div>
            )}

            {/* Modal: Catat Pembayaran Klien (Holsite Ref 2) */}
            <RecordClientPaymentModal
                open={recordModalOpen}
                todayIso={todayIso}
                projectOptions={projects}
                accounts={accounts}
                onClose={() => setRecordModalOpen(false)}
            />

            {/* Modal: Detail Pembayaran Klien (Holsite Ref 3 & 4) */}
            <ClientPaymentDetailModal
                payment={detailPayment}
                projectId={detailPayment?.project_id ?? 0}
                projectName={detailPayment?.project_name ?? '-'}
                clientName={detailPayment?.client_name ?? 'Klien'}
                onClose={() => setDetailPayment(null)}
                onEdit={(cp) => {
                    const match = payments.find((p) => p.id === cp.id) ?? detailPayment;
                    setDetailPayment(null);
                    setEditPayment(match);
                }}
                onPrintReceipt={(cp) => {
                    const match = payments.find((p) => p.id === cp.id) ?? detailPayment;
                    setDetailPayment(null);
                    setReceiptPayment(match);
                }}
            />

            {/* Modal: Edit Pembayaran Klien (Holsite Ref 6) */}
            <EditClientPaymentModal
                payment={editPayment}
                projectId={editPayment?.project_id ?? 0}
                projectCode={editProjectCode}
                projectName={editProjectName}
                terms={editProjectTerms}
                accounts={accounts}
                onClose={() => setEditPayment(null)}
            />

            {/* Modal: Ekspor Kwitansi Live PDF Preview (Holsite Ref 7) */}
            <ReceiptExportModal
                payment={receiptPayment}
                projectId={receiptPayment?.project_id ?? 0}
                projectName={receiptPayment?.project_name ?? '-'}
                clientName={receiptPayment?.client_name ?? 'Klien'}
                clientPhone={receiptPayment?.client_phone}
                onClose={() => setReceiptPayment(null)}
            />
        </ConstructionShell>
    );
}
