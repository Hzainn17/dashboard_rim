import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Banknote, FileDown } from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <Link
                            href={route('construction.office.index')}
                            className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-3 w-3" />
                            Perusahaan / Kantor
                        </Link>
                        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white">
                                <Banknote className="h-4 w-4" />
                            </span>
                            Pembayaran Klien
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Termin, tagihan, dan pembayaran masuk seluruh proyek konstruksi.
                        </p>
                    </div>

                    <select
                        value={projectFilter}
                        onChange={(e) => setProjectFilter(e.target.value)}
                        className="h-9 rounded-full border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 shadow-xs"
                    >
                        <option value="all">Semua Proyek ({projects.length})</option>
                        {projects.map((pr) => (
                            <option key={pr.id} value={String(pr.id)}>
                                {pr.code} · {pr.name}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Nilai Kontrak</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {formatCompactRp(summary.total_contract_value)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Termin Masuk</p>
                        <p className="font-num mt-1 text-xl font-bold text-emerald-700">
                            {formatRp(summary.total_client_paid)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Sisa Piutang Klien</p>
                        <p className="font-num mt-1 text-xl font-bold text-sky-700">
                            {formatRp(summary.total_client_receivable)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Jumlah Transaksi</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {summary.payments_count}
                        </p>
                    </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                <tr>
                                    <th className="px-4 py-3">Ref</th>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Proyek</th>
                                    <th className="px-4 py-3">Termin</th>
                                    <th className="px-4 py-3">Rekening</th>
                                    <th className="px-4 py-3 text-right">Nominal</th>
                                    <th className="px-4 py-3 text-right">Kwitansi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                            Belum ada transaksi pembayaran klien yang sesuai.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((p) => (
                                        <tr key={p.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3 font-mono font-semibold text-slate-700">{p.ref_no}</td>
                                            <td className="px-4 py-3 text-slate-600">{p.payment_date_formatted}</td>
                                            <td className="px-4 py-3">
                                                <Link
                                                    href={route('construction.projects.show', p.project_id)}
                                                    className="font-semibold text-[#12203B] hover:underline"
                                                >
                                                    {p.project_code} · {p.project_name}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{p.term_name}</td>
                                            <td className="px-4 py-3 text-slate-600">{p.account_name}</td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                                {formatRp(p.amount)}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <a
                                                    href={p.receipt_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                                                >
                                                    <FileDown className="h-3 w-3" />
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
