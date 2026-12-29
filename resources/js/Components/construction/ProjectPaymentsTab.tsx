import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    CalendarCheck,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    CreditCard,
    Eye,
    FileEdit,
    Info,
    MoreHorizontal,
    Plus,
    Printer,
    Receipt,
    Settings2,
    ShieldCheck,
    Trash2,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import {
    ClientPaymentDetailModal,
    EditClientPaymentModal,
    PaymentAccountOption,
    ProjectClientPaymentRow,
    ProjectPaymentTermRow,
    ReceiptExportModal,
    RecordClientPaymentModal,
} from '@/Components/construction/ClientPaymentModals';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

export type { ProjectPaymentTermRow, ProjectClientPaymentRow, PaymentAccountOption };

interface ProjectPaymentsTabProps {
    projectId: number;
    projectCode: string;
    projectName: string;
    clientName: string;
    todayIso: string;
    accounts: PaymentAccountOption[];
    metrics: {
        contract_value: number;
        client_receivable: number;
        client_paid: number;
        unscheduled_contract_diff: number;
        over_scheduled_diff?: number;
        retention_percent: number;
        retention_amount: number;
    };
    terms: ProjectPaymentTermRow[];
    clientPayments: ProjectClientPaymentRow[];
    onBackToHub: () => void;
    onOpenManageTerms: () => void;
}

/** Compact "$←" quick-receive icon matching Holsite Termin row action. */
function QuickReceiveIcon({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M12 8v8" />
            <path d="M14.2 10.2c-.3-.8-1.1-1.3-2.2-1.3-1.4 0-2.3.7-2.3 1.7 0 1 .7 1.5 2.3 1.8 1.6.3 2.3.8 2.3 1.9 0 1-.9 1.7-2.3 1.7-1.2 0-2-.5-2.3-1.3" />
            <path d="M21 3l-5.5 5.5" />
            <path d="M15.5 4.5v4h4" />
        </svg>
    );
}

interface FloatingMenuState {
    kind: 'term' | 'payment';
    id: number;
    top: number;
    left: number;
}

export function ProjectPaymentsTab({
    projectId,
    projectCode,
    projectName,
    clientName,
    todayIso,
    accounts,
    metrics,
    terms,
    clientPayments,
    onBackToHub,
    onOpenManageTerms,
}: ProjectPaymentsTabProps) {
    const [subTab, setSubTab] = useState<'termin' | 'riwayat'>('termin');
    const [pageSize, setPageSize] = useState(10);
    const [page, setPage] = useState(1);

    // Modals state
    const [recordModalOpen, setRecordModalOpen] = useState(false);
    const [recordInitialTerm, setRecordInitialTerm] = useState<ProjectPaymentTermRow | null>(null);
    const [detailPayment, setDetailPayment] = useState<ProjectClientPaymentRow | null>(null);
    const [editPayment, setEditPayment] = useState<ProjectClientPaymentRow | null>(null);
    const [receiptPayment, setReceiptPayment] = useState<ProjectClientPaymentRow | null>(null);

    // Floating dropdown menu state (never clipped by overflow-x-auto)
    const [openMenu, setOpenMenu] = useState<FloatingMenuState | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);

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

    const overScheduledDiff = metrics.over_scheduled_diff ?? 0;
    const isScheduleBalanced = metrics.unscheduled_contract_diff === 0 && overScheduledDiff === 0;
    const totalScheduledTerms = terms.reduce((sum, t) => sum + t.amount, 0);

    // Pagination for Riwayat
    const totalPages = Math.max(1, Math.ceil(clientPayments.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const paginatedPayments = clientPayments.slice((safePage - 1) * pageSize, safePage * pageSize);

    const openRecordModal = (term?: ProjectPaymentTermRow) => {
        setRecordInitialTerm(term ?? null);
        setRecordModalOpen(true);
    };

    const toggleRowMenu = (kind: 'term' | 'payment', id: number, trigger: HTMLButtonElement) => {
        if (openMenu && openMenu.kind === kind && openMenu.id === id) {
            setOpenMenu(null);
            return;
        }
        const rect = trigger.getBoundingClientRect();
        const menuWidth = 176;
        const menuHeight = kind === 'term' ? 96 : 168;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < menuHeight + 12 ? Math.max(12, rect.top - menuHeight - 6) : rect.bottom + 6;
        const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
        setOpenMenu({ kind, id, top, left });
    };

    const getStatusBadge = (status: string) => {
        if (status === 'paid') {
            return (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Paid
                </span>
            );
        }
        if (status === 'partial') {
            return (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    <AlertCircle className="h-3 w-3" />
                    Partial
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200/80 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-600">
                <AlertCircle className="h-3 w-3" />
                Unpaid
            </span>
        );
    };

    const getActionStatusPill = (status: string) => {
        if (status === 'paid') {
            return (
                <span className="inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    Lunas
                </span>
            );
        }
        if (status === 'partial') {
            return (
                <span className="inline-flex items-center rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                    Sebagian
                </span>
            );
        }
        return (
            <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Draf
            </span>
        );
    };

    const handleDeleteTerm = (term: ProjectPaymentTermRow) => {
        setOpenMenu(null);
        if ((term.payments_count ?? 0) > 0) {
            alert(
                `Termin "${term.name}" sudah memiliki ${term.payments_count} riwayat pembayaran. Pindahkan pembayarannya terlebih dahulu melalui menu Edit Pembayaran di tab Riwayat.`,
            );
            return;
        }
        if (confirm(`Hapus termin "${term.name}" (${formatRp(term.amount)})?`)) {
            router.delete(route('construction.projects.terms.destroy', [projectId, term.id]), {
                preserveScroll: true,
            });
        }
    };

    const handleDeletePayment = (cp: ProjectClientPaymentRow) => {
        setOpenMenu(null);
        if (confirm(`Hapus penerimaan ${cp.ref_no} (${formatRp(cp.amount)})? Mutasi bank juga akan dibatalkan.`)) {
            router.delete(route('construction.projects.payments.destroy', [projectId, cp.id]), {
                preserveScroll: true,
            });
        }
    };

    const activeTermMenu =
        openMenu?.kind === 'term' ? terms.find((t) => t.id === openMenu.id) ?? null : null;
    const activePaymentMenu =
        openMenu?.kind === 'payment' ? clientPayments.find((p) => p.id === openMenu.id) ?? null : null;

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
                        Pembayaran Klien
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Termin, tagihan, dan pembayaran klien.
                    </p>
                </div>
            </div>

            {/* 4 Gradient-Tinted KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <CreditCard className="h-3.5 w-3.5" />
                            </span>
                            Sisa Piutang
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                            <Info className="h-2.5 w-2.5" />
                            Net
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(metrics.client_receivable)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Sisa tagihan bruto ke klien</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Dana Diterima
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            Bruto
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(metrics.client_paid)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Nilai BRUTO pembayaran klien</p>
                </div>

                <div
                    className={cn(
                        'rounded-2xl border bg-gradient-to-b via-white to-white p-5 shadow-xs',
                        overScheduledDiff > 0
                            ? 'border-rose-200/80 from-rose-50/90'
                            : 'border-amber-200/70 from-amber-50/90',
                    )}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span
                                className={cn(
                                    'flex h-6 w-6 items-center justify-center rounded-lg',
                                    overScheduledDiff > 0
                                        ? 'bg-rose-100 text-rose-600'
                                        : 'bg-amber-100 text-amber-600',
                                )}
                            >
                                <Clock className="h-3.5 w-3.5" />
                            </span>
                            Belum Terjadwal
                        </div>
                        <span
                            className={cn(
                                'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                overScheduledDiff > 0
                                    ? 'border-rose-200 bg-white/90 text-rose-600'
                                    : isScheduleBalanced
                                      ? 'border-emerald-200/80 bg-white/85 text-emerald-700'
                                      : 'border-amber-300 bg-white/85 text-amber-700',
                            )}
                        >
                            {overScheduledDiff > 0 ? 'Kelebihan' : isScheduleBalanced ? 'Sesuai' : 'Selisih'}
                        </span>
                    </div>
                    <p
                        className={cn(
                            'font-num mt-3 text-[22px] font-bold tracking-tight',
                            overScheduledDiff > 0 ? 'text-rose-600' : 'text-slate-900',
                        )}
                    >
                        {overScheduledDiff > 0
                            ? `+${formatRp(overScheduledDiff)}`
                            : formatRp(metrics.unscheduled_contract_diff)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {overScheduledDiff > 0
                            ? `Melebihi kontrak ${formatRp(overScheduledDiff)}`
                            : 'Selisih Piutang vs Skema Bayar'}
                    </p>
                </div>

                <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-b from-violet-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                                <ShieldCheck className="h-3.5 w-3.5" />
                            </span>
                            Total Retensi
                        </div>
                        <span className="rounded-full border border-violet-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                            Holding
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(metrics.retention_amount)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {metrics.retention_percent.toFixed(2)}% dari Nilai Kontrak
                    </p>
                </div>
            </div>

            {/* Sub-Tabs & Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    <button
                        type="button"
                        onClick={() => setSubTab('termin')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            subTab === 'termin'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Termin
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setSubTab('riwayat');
                            setPage(1);
                        }}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            subTab === 'riwayat'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Riwayat
                        {clientPayments.length > 0 && (
                            <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                                {clientPayments.length}
                            </span>
                        )}
                    </button>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onOpenManageTerms}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                    >
                        <Settings2 className="h-3.5 w-3.5" />
                        Kelola Termin
                    </button>
                    <button
                        type="button"
                        disabled={terms.length === 0}
                        onClick={() => openRecordModal()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-45"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Input Pembayaran
                    </button>
                </div>
            </div>

            {overScheduledDiff > 0 && subTab === 'termin' && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-800">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    <p>
                        Total jadwal termin (<strong>{formatRp(totalScheduledTerms)}</strong>) melebihi nilai kontrak dikurangi retensi sebesar{' '}
                        <strong>{formatRp(overScheduledDiff)}</strong>. Periksa apakah ada termin dobel, lalu rapikan melalui{' '}
                        <button
                            type="button"
                            onClick={onOpenManageTerms}
                            className="font-bold underline hover:text-rose-950"
                        >
                            Kelola Termin
                        </button>{' '}
                        atau pindahkan pembayaran via menu <strong>Edit Pembayaran</strong> di tab Riwayat.
                    </p>
                </div>
            )}

            {subTab === 'termin' ? (
                /* Manajemen Termin & Retensi Card */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-5 py-4">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                            <CalendarCheck className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">
                            Manajemen Termin &amp; Retensi
                        </h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {projectName}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Nama Termin</th>
                                    <th className="px-4 py-3 text-right">Nominal Penagihan</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3">Target Tanggal</th>
                                    <th className="px-4 py-3">Keterangan</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {terms.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                            Belum ada jadwal termin. Klik <strong className="text-slate-600">Kelola Termin</strong> untuk membuat jadwal DP &amp; Termin.
                                        </td>
                                    </tr>
                                ) : (
                                    terms.map((t) => (
                                        <tr key={t.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5 font-semibold text-slate-900">
                                                {t.name}
                                                {t.percentage > 0 && (
                                                    <span className="ml-1.5 text-[10.5px] font-normal text-slate-400">
                                                        ({t.percentage}%)
                                                    </span>
                                                )}
                                            </td>
                                            <td className="font-num px-4 py-3.5 text-right">
                                                <p className="font-bold text-slate-900">{formatRp(t.amount)}</p>
                                                {t.remaining_amount > 0 && t.paid_amount > 0 && (
                                                    <p className="mt-0.5 text-[10.5px] font-medium text-amber-700">
                                                        Sisa {formatRp(t.remaining_amount)}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5">{getStatusBadge(t.status)}</td>
                                            <td className="font-num px-4 py-3.5 text-slate-600">
                                                {t.target_date_formatted || '—'}
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-500">
                                                {t.notes || '-'}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center justify-end gap-2">
                                                    {getActionStatusPill(t.status)}
                                                    <button
                                                        type="button"
                                                        disabled={t.remaining_amount <= 0}
                                                        title={
                                                            t.remaining_amount > 0
                                                                ? 'Catat Penerimaan Dana'
                                                                : 'Termin sudah lunas'
                                                        }
                                                        aria-label={`Catat penerimaan ${t.name}`}
                                                        onClick={() => openRecordModal(t)}
                                                        className={cn(
                                                            'inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-slate-500 transition',
                                                            t.remaining_amount > 0
                                                                ? 'hover:border-slate-200 hover:bg-slate-100 hover:text-blue-600'
                                                                : 'cursor-not-allowed opacity-35',
                                                        )}
                                                    >
                                                        <QuickReceiveIcon className="h-[18px] w-[18px]" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Menu aksi ${t.name}`}
                                                        onClick={(e) => toggleRowMenu('term', t.id, e.currentTarget)}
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

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-5 py-3.5 text-xs">
                        <span className="text-slate-500">
                            Total Terjadwal:{' '}
                            <strong
                                className={cn(
                                    'font-num font-bold',
                                    overScheduledDiff > 0 ? 'text-rose-600' : 'text-slate-700',
                                )}
                            >
                                {formatRp(totalScheduledTerms)}
                            </strong>
                        </span>
                        <div className="flex items-center gap-2">
                            <span className="text-slate-500">Total Nilai Kontrak:</span>
                            <span className="font-num text-sm font-bold text-slate-900">
                                {formatRp(metrics.contract_value)}
                            </span>
                        </div>
                    </div>
                </div>
            ) : (
                /* Jurnal Penerimaan Klien (Holsite 1:1 Riwayat) */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-5 py-4">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <Wallet className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">
                            Jurnal Penerimaan Klien
                        </h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {projectName}
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Tanggal</th>
                                    <th className="px-4 py-3">ID / Ref</th>
                                    <th className="px-4 py-3">Metode</th>
                                    <th className="px-4 py-3">Catatan</th>
                                    <th className="px-4 py-3 text-right">Total Nominal</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {paginatedPayments.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                            Belum ada penerimaan dana dari klien.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedPayments.map((cp) => (
                                        <tr key={cp.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5 text-slate-700">
                                                {cp.payment_date_slash || cp.payment_date_formatted}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700">
                                                    {cp.ref_no}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-700">
                                                {cp.payment_method || cp.account_name}
                                            </td>
                                            <td className="max-w-[260px] truncate px-4 py-3.5 text-slate-500">
                                                {cp.notes || '-'}
                                            </td>
                                            <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                {formatRp(cp.amount)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        title="Lihat Detail Pembayaran"
                                                        aria-label={`Detail pembayaran ${cp.ref_no}`}
                                                        onClick={() => setDetailPayment(cp)}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label={`Menu aksi ${cp.ref_no}`}
                                                        onClick={(e) => toggleRowMenu('payment', cp.id, e.currentTarget)}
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

                    {/* Footer: Page-size selector + count + pagination */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                        <div className="flex items-center gap-3">
                            <select
                                aria-label="Jumlah baris per halaman"
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setPage(1);
                                }}
                                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                            </select>
                            <span>
                                Menampilkan <strong className="text-slate-700">{paginatedPayments.length}</strong> dari{' '}
                                <strong className="text-slate-700">{clientPayments.length}</strong> data
                            </span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                disabled={safePage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                aria-label="Halaman sebelumnya"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                            >
                                <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-[#0F4CB8] px-2.5 text-xs font-bold text-white shadow-2xs">
                                {safePage}
                            </span>
                            <button
                                type="button"
                                disabled={safePage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                aria-label="Halaman berikutnya"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                            >
                                <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Action Dropdown Menu (unclipped outside overflow-x-auto) */}
            {openMenu && (activeTermMenu || activePaymentMenu) && (
                <div
                    ref={menuRef}
                    style={{ top: openMenu.top, left: openMenu.left }}
                    className="fixed z-40 w-44 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl"
                >
                    {activeTermMenu && (
                        <>
                            <a
                                href={route('construction.projects.terms.invoice', [
                                    projectId,
                                    activeTermMenu.id,
                                ])}
                                onClick={() => setOpenMenu(null)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                <Receipt className="h-4 w-4 text-slate-500" />
                                Cetak Invoice
                            </a>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                                type="button"
                                onClick={() => handleDeleteTerm(activeTermMenu)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                            >
                                <Trash2 className="h-4 w-4" />
                                Hapus
                            </button>
                        </>
                    )}
                    {activePaymentMenu && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    setDetailPayment(activePaymentMenu);
                                    setOpenMenu(null);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                <Eye className="h-4 w-4 text-slate-500" />
                                Lihat Detail
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setReceiptPayment(activePaymentMenu);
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
                                    setEditPayment(activePaymentMenu);
                                    setOpenMenu(null);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-blue-600 transition hover:bg-blue-50"
                            >
                                <FileEdit className="h-4 w-4" />
                                Edit Pembayaran
                            </button>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                                type="button"
                                onClick={() => handleDeletePayment(activePaymentMenu)}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                            >
                                <Trash2 className="h-4 w-4" />
                                Hapus
                            </button>
                        </>
                    )}
                </div>
            )}

            {/* Modal: Catat Penerimaan Dana */}
            <RecordClientPaymentModal
                open={recordModalOpen}
                projectId={projectId}
                projectCode={projectCode}
                projectName={projectName}
                todayIso={todayIso}
                terms={terms}
                accounts={accounts}
                initialTerm={recordInitialTerm}
                onClose={() => {
                    setRecordModalOpen(false);
                    setRecordInitialTerm(null);
                }}
            />

            {/* Modal: Detail Pembayaran Klien */}
            <ClientPaymentDetailModal
                payment={detailPayment}
                projectId={projectId}
                projectName={projectName}
                clientName={clientName}
                onClose={() => setDetailPayment(null)}
                onEdit={(cp) => {
                    setDetailPayment(null);
                    setEditPayment(cp);
                }}
                onPrintReceipt={(cp) => {
                    setDetailPayment(null);
                    setReceiptPayment(cp);
                }}
            />

            {/* Modal: Edit Pembayaran Klien */}
            <EditClientPaymentModal
                payment={editPayment}
                projectId={projectId}
                projectCode={projectCode}
                projectName={projectName}
                terms={terms}
                accounts={accounts}
                onClose={() => setEditPayment(null)}
            />

            {/* Modal: Ekspor Kwitansi PDF Preview */}
            <ReceiptExportModal
                payment={receiptPayment}
                projectId={projectId}
                projectName={projectName}
                clientName={clientName}
                onClose={() => setReceiptPayment(null)}
            />
        </div>
    );
}
