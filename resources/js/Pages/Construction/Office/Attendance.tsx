import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, CalendarCheck, ExternalLink } from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface AttendanceRow {
    employee_id: number;
    employee_code: string;
    name: string;
    position: string;
    department: string;
    photo_url: string | null;
    status: string;
    mode: string | null;
    check_in: string;
    check_out: string;
    actual_work_minutes: number;
    notes: string | null;
}

interface Props extends PageProps {
    selectedDate: string;
    selectedDateFormatted: string;
    canOpenStudioMonitoring: boolean;
    summary: {
        total_office_employees: number;
        present_count: number;
        late_or_short_count: number;
        absent_count: number;
    };
    rows: AttendanceRow[];
    recentLogs: Array<{
        id: number;
        date_formatted: string;
        name: string;
        status: string;
        mode: string;
        check_in: string;
        check_out: string;
        actual_work_minutes: number;
    }>;
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
    present: { label: 'Hadir', className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' },
    on_time: { label: 'Tepat Waktu', className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' },
    wfh: { label: 'WFH', className: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200' },
    site_visit: { label: 'Site Visit', className: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200' },
    late: { label: 'Terlambat', className: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
    shortage: { label: 'Kurang Jam', className: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200' },
    half_day: { label: 'Setengah Hari', className: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200' },
    absent: { label: 'Belum / Tidak Hadir', className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200' },
};

const formatMinutes = (minutes: number): string => {
    if (!minutes || minutes <= 0) return '-';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return `${h}j ${m}m`;
};

export default function OfficeAttendance({
    selectedDate,
    selectedDateFormatted,
    canOpenStudioMonitoring,
    summary,
    rows,
    recentLogs,
}: Props) {
    const [tab, setTab] = useState<'daily' | 'history'>('daily');
    const [searchQuery, setSearchQuery] = useState('');

    const q = searchQuery.trim().toLowerCase();

    const filteredRows = useMemo(() => {
        if (!q) return rows;
        return rows.filter(
            (r) =>
                r.name.toLowerCase().includes(q) ||
                r.employee_code.toLowerCase().includes(q) ||
                r.position.toLowerCase().includes(q),
        );
    }, [rows, q]);

    const filteredLogs = useMemo(() => {
        if (!q) return recentLogs;
        return recentLogs.filter(
            (l) => l.name.toLowerCase().includes(q) || l.status.toLowerCase().includes(q),
        );
    }, [recentLogs, q]);

    const handleDateChange = (value: string) => {
        router.get(
            route('construction.office.attendance'),
            { date: value },
            { preserveScroll: true, preserveState: true },
        );
    };

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari nama karyawan, kode, atau jabatan..."
            headerActions={
                canOpenStudioMonitoring ? (
                    <Link
                        href={route('attendance.monitoring')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                    >
                        Monitoring RIM Studio
                        <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                ) : undefined
            }
        >
            <Head title="Absensi Kantor — Perusahaan / Kantor" />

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
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500 text-white">
                                <CalendarCheck className="h-4 w-4" />
                            </span>
                            Absensi Kantor
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Kehadiran khusus karyawan kantor / perusahaan · {selectedDateFormatted}.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <ConstructionDatePicker
                            compact
                            value={selectedDate}
                            onChange={handleDateChange}
                            ariaLabel="Tanggal absensi kantor"
                            className="h-9 rounded-full border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 shadow-xs"
                        />
                        <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                            <button
                                type="button"
                                onClick={() => setTab('daily')}
                                className={cn(
                                    'rounded-full px-3.5 py-1.5 font-semibold transition',
                                    tab === 'daily' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Harian
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('history')}
                                className={cn(
                                    'rounded-full px-3.5 py-1.5 font-semibold transition',
                                    tab === 'history' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Riwayat ({recentLogs.length})
                            </button>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Karyawan Kantor</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {summary.total_office_employees}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Hadir</p>
                        <p className="font-num mt-1 text-xl font-bold text-emerald-700">{summary.present_count}</p>
                    </div>
                    <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Terlambat / Kurang Jam</p>
                        <p className="font-num mt-1 text-xl font-bold text-amber-700">
                            {summary.late_or_short_count}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Belum / Tidak Hadir</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-700">{summary.absent_count}</p>
                    </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {tab === 'daily' ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">Karyawan</th>
                                        <th className="px-4 py-3">Jabatan</th>
                                        <th className="px-4 py-3 text-center">Masuk</th>
                                        <th className="px-4 py-3 text-center">Pulang</th>
                                        <th className="px-4 py-3 text-center">Durasi</th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada data karyawan kantor.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredRows.map((row) => {
                                            const badge = STATUS_BADGE[row.status] ?? {
                                                label: row.status,
                                                className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
                                            };
                                            return (
                                                <tr key={row.employee_id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                                                        {row.employee_code}
                                                    </td>
                                                    <td className="px-4 py-3 font-semibold text-slate-900">{row.name}</td>
                                                    <td className="px-4 py-3 text-slate-600">
                                                        {row.position} · <span className="text-slate-400">{row.department}</span>
                                                    </td>
                                                    <td className="px-4 py-3 text-center font-mono text-slate-700">{row.check_in}</td>
                                                    <td className="px-4 py-3 text-center font-mono text-slate-700">{row.check_out}</td>
                                                    <td className="px-4 py-3 text-center font-medium text-slate-700">
                                                        {formatMinutes(row.actual_work_minutes)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', badge.className)}>
                                                            {badge.label}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Karyawan</th>
                                        <th className="px-4 py-3">Mode</th>
                                        <th className="px-4 py-3 text-center">Masuk</th>
                                        <th className="px-4 py-3 text-center">Pulang</th>
                                        <th className="px-4 py-3 text-center">Durasi</th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredLogs.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada riwayat absensi kantor.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredLogs.map((log) => {
                                            const badge = STATUS_BADGE[log.status] ?? {
                                                label: log.status,
                                                className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
                                            };
                                            return (
                                                <tr key={log.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3 text-slate-600">{log.date_formatted}</td>
                                                    <td className="px-4 py-3 font-semibold text-slate-900">{log.name}</td>
                                                    <td className="px-4 py-3 uppercase text-[10.5px] font-semibold text-slate-500">
                                                        {log.mode}
                                                    </td>
                                                    <td className="px-4 py-3 text-center font-mono text-slate-700">{log.check_in}</td>
                                                    <td className="px-4 py-3 text-center font-mono text-slate-700">{log.check_out}</td>
                                                    <td className="px-4 py-3 text-center font-medium text-slate-700">
                                                        {formatMinutes(log.actual_work_minutes)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', badge.className)}>
                                                            {badge.label}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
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
