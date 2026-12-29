import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarCheck,
    CheckCircle2,
    Clock,
    ExternalLink,
    Search,
    UserX,
    Users,
} from 'lucide-react';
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
    present: { label: 'Hadir', className: 'bg-emerald-50 text-emerald-700' },
    on_time: { label: 'Tepat Waktu', className: 'bg-emerald-50 text-emerald-700' },
    wfh: { label: 'WFH', className: 'bg-sky-50 text-sky-700' },
    site_visit: { label: 'Site Visit', className: 'bg-indigo-50 text-indigo-700' },
    late: { label: 'Terlambat', className: 'bg-amber-50 text-amber-800' },
    shortage: { label: 'Kurang Jam', className: 'bg-amber-50 text-amber-800' },
    half_day: { label: 'Setengah Hari', className: 'bg-orange-50 text-orange-700' },
    absent: { label: 'Belum / Tidak Hadir', className: 'bg-slate-100 text-slate-600' },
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
        >
            <Head title="Absensi Kantor — Perusahaan / Kantor" />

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
                                Absensi Kantor
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Kehadiran khusus karyawan kantor · {selectedDateFormatted}.
                            </p>
                        </div>
                    </div>

                    {canOpenStudioMonitoring && (
                        <Link
                            href={route('attendance.monitoring')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            Monitoring RIM Studio
                            <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                    )}
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Users className="h-3.5 w-3.5" />
                            </span>
                            Total Karyawan Kantor
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.total_office_employees}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Terdaftar di kantor</p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                            </span>
                            Hadir
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.present_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Tercatat masuk hari ini</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Clock className="h-3.5 w-3.5" />
                            </span>
                            Terlambat / Kurang Jam
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.late_or_short_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Perlu perhatian disiplin</p>
                    </div>

                    <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-100/80 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-200/80 text-slate-600">
                                <UserX className="h-3.5 w-3.5" />
                            </span>
                            Belum / Tidak Hadir
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.absent_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Belum ada absen masuk</p>
                    </div>
                </div>

                {/* Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                        <button
                            type="button"
                            onClick={() => setTab('daily')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'daily'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Harian
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('history')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'history'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Riwayat ({recentLogs.length})
                        </button>
                    </div>

                    <div className="w-44">
                        <ConstructionDatePicker
                            compact
                            value={selectedDate}
                            onChange={handleDateChange}
                            ariaLabel="Tanggal absensi kantor"
                        />
                    </div>
                </div>

                {/* Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                                <CalendarCheck className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'daily' ? `Absensi Harian · ${selectedDateFormatted}` : 'Riwayat Absensi Kantor'}
                            </h2>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari karyawan, kode..."
                                className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>

                    {tab === 'daily' ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Kode</th>
                                        <th className="px-4 py-3">Karyawan</th>
                                        <th className="px-4 py-3">Jabatan</th>
                                        <th className="px-4 py-3 text-center">Masuk</th>
                                        <th className="px-4 py-3 text-center">Pulang</th>
                                        <th className="px-4 py-3 text-center">Durasi</th>
                                        <th className="px-5 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRows.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <Users className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Data Karyawan</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredRows.map((row) => {
                                            const badge = STATUS_BADGE[row.status] ?? {
                                                label: row.status,
                                                className: 'bg-slate-100 text-slate-600',
                                            };
                                            return (
                                                <tr key={row.employee_id} className="transition hover:bg-slate-50/60">
                                                    <td className="px-5 py-3.5">
                                                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                            {row.employee_code}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 font-semibold text-slate-900">{row.name}</td>
                                                    <td className="px-4 py-3.5 text-slate-600">
                                                        {row.position} · <span className="text-slate-400">{row.department}</span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-center font-mono text-slate-700">{row.check_in}</td>
                                                    <td className="px-4 py-3.5 text-center font-mono text-slate-700">{row.check_out}</td>
                                                    <td className="font-num px-4 py-3.5 text-center font-medium text-slate-700">
                                                        {formatMinutes(row.actual_work_minutes)}
                                                    </td>
                                                    <td className="px-5 py-3.5">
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
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Karyawan</th>
                                        <th className="px-4 py-3">Mode</th>
                                        <th className="px-4 py-3 text-center">Masuk</th>
                                        <th className="px-4 py-3 text-center">Pulang</th>
                                        <th className="px-4 py-3 text-center">Durasi</th>
                                        <th className="px-5 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredLogs.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <CalendarCheck className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Riwayat Absensi</p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredLogs.map((log) => {
                                            const badge = STATUS_BADGE[log.status] ?? {
                                                label: log.status,
                                                className: 'bg-slate-100 text-slate-600',
                                            };
                                            return (
                                                <tr key={log.id} className="transition hover:bg-slate-50/60">
                                                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">{log.date_formatted}</td>
                                                    <td className="px-4 py-3.5 font-semibold text-slate-900">{log.name}</td>
                                                    <td className="px-4 py-3.5 text-[10.5px] font-semibold uppercase text-slate-500">
                                                        {log.mode}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-center font-mono text-slate-700">{log.check_in}</td>
                                                    <td className="px-4 py-3.5 text-center font-mono text-slate-700">{log.check_out}</td>
                                                    <td className="font-num px-4 py-3.5 text-center font-medium text-slate-700">
                                                        {formatMinutes(log.actual_work_minutes)}
                                                    </td>
                                                    <td className="px-5 py-3.5">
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
