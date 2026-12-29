import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Banknote,
    ChevronDown,
    FileDown,
    Receipt,
    Scale,
    Search,
    Wallet,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
import { PageProps } from '@/types';

interface PaymentRow {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    term_name: string;
    account_name: string;
    payment_date: string | null;
    payment_date_formatted: string;
    amount: number;
    reference_number: string | null;
    receipt_url: string;
}

interface Props extends PageProps {
    summary: {
        total_contract_value: number;
        total_client_paid: number;
        total_client_receivable: number;
        payments_count: number;
    };
    projects: Array<{ id: number; code: string; name: string }>;
    payments: PaymentRow[];
}

export default function OfficeClientPayments({ summary, projects, payments }: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [projectFilter, setProjectFilter] = useState('all');

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return payments.filter((p) => {
            if (projectFilter !== 'all' && String(p.project_id) !== projectFilter) {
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
                (p.reference_number || '').toLowerCase().includes(q)
            );
        });
    }, [payments, projectFilter, searchQuery]);

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari ref, proyek, termin, atau nomor referensi..."
        >
            <Head title="Pembayaran Klien — Perusahaan / Kantor" />

            <div className="space-y-5">
                {/* Unified Holsite Header */}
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
                            Pembayaran Klien
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            Termin, tagihan, dan pembayaran masuk seluruh proyek konstruksi.
                        </p>
                    </div>
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Total Nilai Kontrak
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_contract_value)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Akumulasi kontrak aktif</p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Banknote className="h-3.5 w-3.5" />
                            </span>
                            Total Termin Masuk
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_client_paid)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Dana sudah diterima</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Scale className="h-3.5 w-3.5" />
                            </span>
                            Sisa Piutang Klien
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_client_receivable)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Belum tertagih / dibayar</p>
                    </div>

                    <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-b from-violet-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                                <Receipt className="h-3.5 w-3.5" />
                            </span>
                            Jumlah Transaksi
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {summary.payments_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Kwitansi pembayaran masuk</p>
                    </div>
                </div>

                {/* Main Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <Banknote className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">Daftar Pembayaran Klien</h2>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <select
                                    value={projectFilter}
                                    onChange={(e) => setProjectFilter(e.target.value)}
                                    aria-label="Filter proyek"
                                    className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Proyek ({projects.length})</option>
                                    {projects.map((pr) => (
                                        <option key={pr.id} value={String(pr.id)}>
                                            {pr.code} · {pr.name}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari ref, termin, proyek..."
                                    className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Ref</th>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Proyek</th>
                                    <th className="px-4 py-3">Termin</th>
                                    <th className="px-4 py-3">Rekening</th>
                                    <th className="px-4 py-3 text-right">Nominal</th>
                                    <th className="px-5 py-3 text-right">Kwitansi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-16 text-center">
                                            <Banknote className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                            <p className="text-sm font-bold text-slate-700">Belum Ada Pembayaran</p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                Belum ada transaksi pembayaran klien yang sesuai filter.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((p) => (
                                        <tr key={p.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                    {p.ref_no}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                                {p.payment_date_formatted}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <Link
                                                    href={route('construction.projects.show', p.project_id)}
                                                    className="group inline-flex flex-wrap items-center gap-1.5"
                                                >
                                                    <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                                                        {p.project_code}
                                                    </span>
                                                    <span className="font-semibold text-slate-800 group-hover:text-blue-600 group-hover:underline">
                                                        {p.project_name}
                                                    </span>
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3.5 font-medium text-slate-700">{p.term_name}</td>
                                            <td className="px-4 py-3.5 text-slate-600">{p.account_name}</td>
                                            <td className="font-num px-4 py-3.5 text-right font-bold text-emerald-700">
                                                {formatRp(p.amount)}
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <a
                                                    href={p.receipt_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700"
                                                >
                                                    <FileDown className="h-3.5 w-3.5 text-slate-500" />
                                                    PDF
                                                </a>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </ConstructionShell>
    );
}
