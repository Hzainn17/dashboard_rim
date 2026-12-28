import * as React from 'react';
import { useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    CalendarCheck,
    CheckCircle2,
    Clock,
    CreditCard,
    Download,
    Info,
    Plus,
    Settings2,
    ShieldCheck,
    Trash2,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectPaymentTermRow {
    id: number;
    name: string;
    percentage: number;
    amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    target_date: string | null;
    target_date_formatted: string | null;
    notes: string | null;
    sort_order: number;
}

export interface ProjectClientPaymentRow {
    id: number;
    ref_no: string;
    term_id: number;
    term_name: string;
    account_name: string;
    payment_date: string;
    payment_date_formatted: string;
    amount: number;
    reference_number: string | null;
    notes: string | null;
    proof_url: string | null;
}

interface ProjectPaymentsTabProps {
    projectId: number;
    projectName: string;
    metrics: {
        contract_value: number;
        client_receivable: number;
        client_paid: number;
        unscheduled_contract_diff: number;
        retention_percent: number;
        retention_amount: number;
    };
    terms: ProjectPaymentTermRow[];
    clientPayments: ProjectClientPaymentRow[];
    onBackToHub: () => void;
    onOpenManageTerms: () => void;
    onOpenRecordPayment: (term?: ProjectPaymentTermRow) => void;
}

export function ProjectPaymentsTab({
    projectId,
    projectName,
    metrics,
    terms,
    clientPayments,
    onBackToHub,
    onOpenManageTerms,
    onOpenRecordPayment,
}: ProjectPaymentsTabProps) {
    const [subTab, setSubTab] = useState<'termin' | 'riwayat'>('termin');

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

                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Clock className="h-3.5 w-3.5" />
                            </span>
                            Belum Terjadwal
                        </div>
                        <span
                            className={cn(
                                'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                                metrics.unscheduled_contract_diff === 0
                                    ? 'border-emerald-200/80 bg-white/85 text-emerald-700'
                                    : 'border-amber-300 bg-white/85 text-amber-700',
                            )}
                        >
                            {metrics.unscheduled_contract_diff === 0 ? 'Sesuai' : 'Selisih'}
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(metrics.unscheduled_contract_diff)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Selisih Piutang vs Skema Bayar</p>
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
                        onClick={() => setSubTab('riwayat')}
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
                        onClick={() => onOpenRecordPayment()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-45"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Input Pembayaran
                    </button>
                </div>
            </div>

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
                                                {t.remaining_amount > 0 ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenRecordPayment(t)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                                                    >
                                                        Catat Bayar
                                                    </button>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                                        Lunas
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/40 px-5 py-3.5 text-xs">
                        <span className="text-slate-500">Total Nilai Kontrak:</span>
                        <span className="font-num text-sm font-bold text-slate-900">
                            {formatRp(metrics.contract_value)}
                        </span>
                    </div>
                </div>
            ) : (
                /* Riwayat Penerimaan Klien & Kwitansi PDF */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-5 py-4">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <Wallet className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">
                            Riwayat Penerimaan Klien &amp; Kwitansi PDF
                        </h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {clientPayments.length} Transaksi
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Tanggal</th>
                                    <th className="px-4 py-3">No. Kwitansi</th>
                                    <th className="px-4 py-3">Termin</th>
                                    <th className="px-4 py-3">Rekening Tujuan</th>
                                    <th className="px-4 py-3 text-right">Nominal</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {clientPayments.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                            Belum ada penerimaan dana dari klien.
                                        </td>
                                    </tr>
                                ) : (
                                    clientPayments.map((cp) => (
                                        <tr key={cp.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3 text-slate-600">{cp.payment_date_formatted}</td>
                                            <td className="px-4 py-3">
                                                <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                    {cp.ref_no}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-slate-900">{cp.term_name}</td>
                                            <td className="px-4 py-3 text-slate-600">{cp.account_name}</td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                                {formatRp(cp.amount)}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <a
                                                        href={route('construction.projects.payments.receipt', [
                                                            projectId,
                                                            cp.id,
                                                        ])}
                                                        className="inline-flex items-center gap-1 rounded-lg bg-[#12203B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1B3158]"
                                                    >
                                                        <Download className="h-3 w-3" />
                                                        Kwitansi PDF
                                                    </a>
                                                    <button
                                                        type="button"
                                                        aria-label={`Hapus penerimaan ${cp.ref_no}`}
                                                        onClick={() => {
                                                            if (
                                                                confirm(
                                                                    `Hapus penerimaan ${cp.ref_no}? Mutasi bank juga akan dibatalkan.`,
                                                                )
                                                            ) {
                                                                router.delete(
                                                                    route('construction.projects.payments.destroy', [
                                                                        projectId,
                                                                        cp.id,
                                                                    ]),
                                                                    { preserveScroll: true },
                                                                );
                                                            }
                                                        }}
                                                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}
