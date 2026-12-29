import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Banknote,
    ExternalLink,
    FileDown,
    HardHat,
    Search,
    Users,
    Wallet,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface Props extends PageProps {
    canOpenStudioPayroll: boolean;
    summary: {
        office_employees_count: number;
        active_field_workers_count: number;
        open_advances_count: number;
        open_advances_total: number;
        total_payroll_net: number;
    };
    officeEmployees: Array<{
        id: number;
        employee_code: string;
        name: string;
        email: string;
        position: string;
        department: string;
        employment_status: string;
        base_salary: number;
        fixed_allowance: number;
        bank_name: string;
        bank_account_number: string;
    }>;
    openAdvances: Array<{
        id: number;
        ref_no: string;
        project_id: number;
        project_code: string;
        project_name: string;
        worker_name: string;
        worker_code: string;
        advance_date_formatted: string;
        amount: number;
        repaid_amount: number;
        remaining_amount: number;
    }>;
    recentPayrolls: Array<{
        id: number;
        ref_no: string;
        project_id: number;
        project_code: string;
        project_name: string;
        period_label: string;
        payment_date_formatted: string;
        gross_total: number;
        kasbon_deduction_total: number;
        net_paid_total: number;
        pdf_url: string;
    }>;
}

export default function OfficeWorkforce({
    canOpenStudioPayroll,
    summary,
    officeEmployees,
    openAdvances,
    recentPayrolls,
}: Props) {
    const [tab, setTab] = useState<'employees' | 'advances' | 'payrolls'>('employees');
    const [searchQuery, setSearchQuery] = useState('');

    const q = searchQuery.trim().toLowerCase();

    const filteredEmployees = useMemo(() => {
        if (!q) return officeEmployees;
        return officeEmployees.filter(
            (e) =>
                e.name.toLowerCase().includes(q) ||
                e.employee_code.toLowerCase().includes(q) ||
                e.position.toLowerCase().includes(q),
        );
    }, [officeEmployees, q]);

    const filteredAdvances = useMemo(() => {
        if (!q) return openAdvances;
        return openAdvances.filter(
            (a) =>
                a.worker_name.toLowerCase().includes(q) ||
                a.project_code.toLowerCase().includes(q) ||
                a.project_name.toLowerCase().includes(q) ||
                a.ref_no.toLowerCase().includes(q),
        );
    }, [openAdvances, q]);

    const filteredPayrolls = useMemo(() => {
        if (!q) return recentPayrolls;
        return recentPayrolls.filter(
            (p) =>
                p.ref_no.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                p.project_name.toLowerCase().includes(q),
        );
    }, [recentPayrolls, q]);

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari karyawan, pekerja, kasbon, atau proyek..."
        >
            <Head title="Karyawan & Gaji — Perusahaan / Kantor" />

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
                                Karyawan &amp; Gaji
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Daftar staf kantor, saldo kasbon pekerja lapangan, dan riwayat payroll proyek.
                            </p>
                        </div>
                    </div>

                    {canOpenStudioPayroll && (
                        <Link
                            href={route('payroll.index')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            Payroll RIM Studio
                            <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                    )}
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Users className="h-3.5 w-3.5" />
                            </span>
                            Karyawan Kantor
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.office_employees_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Staf aktif perusahaan</p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <HardHat className="h-3.5 w-3.5" />
                            </span>
                            Pekerja Lapangan Aktif
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.active_field_workers_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Tenaga proyek terdaftar</p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Saldo Kasbon Terbuka
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.open_advances_total)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{summary.open_advances_count} kasbon belum lunas</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Banknote className="h-3.5 w-3.5" />
                            </span>
                            Total Payroll Upah
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.total_payroll_net)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Akumulasi upah dibayarkan</p>
                    </div>
                </div>

                {/* Soft Pill Tab Switcher */}
                <div>
                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                        <button
                            type="button"
                            onClick={() => setTab('employees')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'employees'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Karyawan ({officeEmployees.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('advances')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'advances'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Kasbon ({openAdvances.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('payrolls')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'payrolls'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Payroll Upah ({recentPayrolls.length})
                        </button>
                    </div>
                </div>

                {/* Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Users className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'employees'
                                    ? 'Daftar Karyawan Kantor'
                                    : tab === 'advances'
                                      ? 'Kasbon Pekerja Terbuka'
                                      : 'Riwayat Payroll Upah Proyek'}
                            </h2>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari nama, kode, proyek..."
                                className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>

                    {tab === 'employees' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Kode</th>
                                        <th className="px-4 py-3">Karyawan</th>
                                        <th className="px-4 py-3">Jabatan</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Rekening</th>
                                        <th className="px-4 py-3 text-right">Gaji Pokok</th>
                                        <th className="px-5 py-3 text-right">Tunjangan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredEmployees.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <Users className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Karyawan</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredEmployees.map((emp) => (
                                            <tr key={emp.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {emp.employee_code}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{emp.name}</p>
                                                    <p className="text-[11px] text-slate-400">{emp.email}</p>
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-600">
                                                    {emp.position} · <span className="text-slate-400">{emp.department}</span>
                                                </td>
                                                <td className="px-4 py-3.5 capitalize text-slate-600">{emp.employment_status}</td>
                                                <td className="px-4 py-3.5 text-slate-600">
                                                    {emp.bank_name} · {emp.bank_account_number}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-900">
                                                    {formatRp(emp.base_salary)}
                                                </td>
                                                <td className="font-num px-5 py-3.5 text-right text-slate-600">
                                                    {formatRp(emp.fixed_allowance)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {tab === 'advances' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Ref</th>
                                        <th className="px-4 py-3">Pekerja</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3 text-right">Awal</th>
                                        <th className="px-5 py-3 text-right">Sisa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredAdvances.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center">
                                                <Wallet className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Tidak Ada Kasbon Terbuka</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredAdvances.map((a) => (
                                            <tr key={a.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {a.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">
                                                    {a.worker_name}{' '}
                                                    <span className="font-mono text-[10px] text-slate-400">{a.worker_code}</span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <Link
                                                        href={route('construction.projects.show', a.project_id)}
                                                        className="group inline-flex flex-wrap items-center gap-1.5"
                                                    >
                                                        <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                                                            {a.project_code}
                                                        </span>
                                                        <span className="font-semibold text-slate-800 group-hover:text-blue-600 group-hover:underline">
                                                            {a.project_name}
                                                        </span>
                                                    </Link>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                                    {a.advance_date_formatted}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right text-slate-600">
                                                    {formatRp(a.amount)}
                                                </td>
                                                <td className="font-num px-5 py-3.5 text-right font-bold text-rose-700">
                                                    {formatRp(a.remaining_amount)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {tab === 'payrolls' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Ref</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Periode</th>
                                        <th className="px-4 py-3 text-right">Bruto</th>
                                        <th className="px-4 py-3 text-right">Pot. Kasbon</th>
                                        <th className="px-4 py-3 text-right">Netto</th>
                                        <th className="px-5 py-3 text-right">Slip</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredPayrolls.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <Banknote className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Riwayat Payroll</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredPayrolls.map((p) => (
                                            <tr key={p.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {p.ref_no}
                                                    </span>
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
                                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                                    {p.period_label}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right text-slate-600">
                                                    {formatRp(p.gross_total)}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right text-amber-700">
                                                    {formatRp(p.kasbon_deduction_total)}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                    {formatRp(p.net_paid_total)}
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <a
                                                        href={p.pdf_url}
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
                    )}
                </div>
            </div>
        </ConstructionShell>
    );
}
