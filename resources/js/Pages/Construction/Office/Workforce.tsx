import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ExternalLink, FileDown, Users } from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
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
            headerActions={
                canOpenStudioPayroll ? (
                    <Link
                        href={route('payroll.index')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                    >
                        Payroll RIM Studio
                        <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                ) : undefined
            }
        >
            <Head title="Karyawan & Gaji — Perusahaan / Kantor" />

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
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-yellow-600 text-white">
                                <Users className="h-4 w-4" />
                            </span>
                            Karyawan &amp; Gaji
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Daftar karyawan kantor, saldo kasbon pekerja lapangan, dan riwayat penggajian proyek.
                        </p>
                    </div>

                    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                        <button
                            type="button"
                            onClick={() => setTab('employees')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'employees' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Karyawan ({officeEmployees.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('advances')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'advances' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Kasbon ({openAdvances.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('payrolls')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'payrolls' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Payroll Upah ({recentPayrolls.length})
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Karyawan Kantor</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {summary.office_employees_count}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Pekerja Lapangan Aktif</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {summary.active_field_workers_count}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Saldo Kasbon Terbuka</p>
                        <p className="font-num mt-1 text-xl font-bold text-rose-700">
                            {formatRp(summary.open_advances_total)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">{summary.open_advances_count} kasbon belum lunas</p>
                    </div>
                    <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Payroll Upah</p>
                        <p className="font-num mt-1 text-xl font-bold text-amber-700">
                            {formatCompactRp(summary.total_payroll_net)}
                        </p>
                    </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {tab === 'employees' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">Karyawan</th>
                                        <th className="px-4 py-3">Jabatan</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Rekening</th>
                                        <th className="px-4 py-3 text-right">Gaji Pokok</th>
                                        <th className="px-4 py-3 text-right">Tunjangan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredEmployees.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada data karyawan kantor.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredEmployees.map((emp) => (
                                            <tr key={emp.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                                                    {emp.employee_code}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-900">{emp.name}</p>
                                                    <p className="text-[11px] text-slate-400">{emp.email}</p>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">
                                                    {emp.position} · <span className="text-slate-400">{emp.department}</span>
                                                </td>
                                                <td className="px-4 py-3 capitalize text-slate-600">{emp.employment_status}</td>
                                                <td className="px-4 py-3 text-slate-600">
                                                    {emp.bank_name} · {emp.bank_account_number}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-semibold text-slate-900">
                                                    {formatRp(emp.base_salary)}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">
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
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Pekerja</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3 text-right">Awal</th>
                                        <th className="px-4 py-3 text-right">Sisa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredAdvances.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                                                Tidak ada kasbon terbuka.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredAdvances.map((a) => (
                                            <tr key={a.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">{a.ref_no}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">
                                                    {a.worker_name}{' '}
                                                    <span className="font-mono text-[10px] text-slate-400">{a.worker_code}</span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={route('construction.projects.show', a.project_id)}
                                                        className="font-semibold text-[#12203B] hover:underline"
                                                    >
                                                        {a.project_code} · {a.project_name}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{a.advance_date_formatted}</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">{formatRp(a.amount)}</td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-rose-700">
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
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Periode</th>
                                        <th className="px-4 py-3 text-right">Bruto</th>
                                        <th className="px-4 py-3 text-right">Pot. Kasbon</th>
                                        <th className="px-4 py-3 text-right">Netto</th>
                                        <th className="px-4 py-3 text-right">Slip</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredPayrolls.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada riwayat payroll upah proyek.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredPayrolls.map((p) => (
                                            <tr key={p.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">{p.ref_no}</td>
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={route('construction.projects.show', p.project_id)}
                                                        className="font-semibold text-[#12203B] hover:underline"
                                                    >
                                                        {p.project_code} · {p.project_name}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{p.period_label}</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">{formatRp(p.gross_total)}</td>
                                                <td className="font-num px-4 py-3 text-right text-amber-700">
                                                    {formatRp(p.kasbon_deduction_total)}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(p.net_paid_total)}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <a
                                                        href={p.pdf_url}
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
                    )}
                </div>
            </div>
        </ConstructionShell>
    );
}
