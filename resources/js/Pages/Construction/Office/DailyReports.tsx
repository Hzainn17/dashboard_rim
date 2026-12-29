import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Building2,
    CalendarRange,
    CheckCircle2,
    ChevronDown,
    ClipboardList,
    Clock,
    FileDown,
    Search,
} from 'lucide-react';
import {
    PeriodicDailyReportModal,
    PeriodicReportItem,
} from '@/Components/construction/PeriodicDailyReportModal';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface ReportRow extends PeriodicReportItem {
    worker_count: number;
    pdf_url: string;
}

interface Props extends PageProps {
    summary: {
        total: number;
        final_count: number;
        draft_count: number;
        projects_count: number;
    };
    projects: Array<{ id: number; code: string; name: string; client_name?: string }>;
    reports: ReportRow[];
}

export default function OfficeDailyReports({ summary, projects, reports }: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [projectFilter, setProjectFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [periodicModalOpen, setPeriodicModalOpen] = useState(false);

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return reports.filter((r) => {
            if (projectFilter !== 'all' && String(r.project_id) !== projectFilter) {
                return false;
            }
            if (statusFilter !== 'all' && r.status !== statusFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                r.ref_no.toLowerCase().includes(q) ||
                r.project_code.toLowerCase().includes(q) ||
                r.project_name.toLowerCase().includes(q) ||
                (r.work_summary || '').toLowerCase().includes(q)
            );
        });
    }, [reports, projectFilter, statusFilter, searchQuery]);

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari ref LHP, proyek, atau ringkasan pekerjaan..."
        >
            <Head title="LHP (Daily Reports) — Perusahaan / Kantor" />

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
                                LHP (Daily Reports)
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Rekap laporan harian lapangan dari seluruh proyek konstruksi.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        disabled={reports.length === 0}
                        onClick={() => setPeriodicModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-45"
                    >
                        <CalendarRange className="h-3.5 w-3.5" />
                        Export Laporan Periodik
                    </button>
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <ClipboardList className="h-3.5 w-3.5" />
                            </span>
                            Total LHP
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.total}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Seluruh laporan masuk</p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                            </span>
                            Status Final
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.final_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Siap dikirim ke klien</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Clock className="h-3.5 w-3.5" />
                            </span>
                            Status Draft
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.draft_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Menunggu finalisasi</p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                <Building2 className="h-3.5 w-3.5" />
                            </span>
                            Proyek Melapor
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.projects_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Proyek aktif melapor</p>
                    </div>
                </div>

                {/* Main Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                                <ClipboardList className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">Rekap Laporan Harian</h2>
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
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    aria-label="Filter status"
                                    className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Status</option>
                                    <option value="final">Final</option>
                                    <option value="draft">Draft</option>
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari ref, proyek..."
                                    className="h-9 w-48 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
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
                                    <th className="px-4 py-3">Cuaca</th>
                                    <th className="px-4 py-3 text-center">Pekerja</th>
                                    <th className="px-4 py-3 text-center">Progres</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">PDF</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-5 py-16 text-center">
                                            <ClipboardList className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                            <p className="text-sm font-bold text-slate-700">Belum Ada Laporan Harian</p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                Belum ada LHP yang sesuai dengan filter saat ini.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((rep) => (
                                        <tr key={rep.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5">
                                                <Link
                                                    href={`${route('construction.projects.show', rep.project_id)}?tab=daily-reports&report_id=${rep.id}`}
                                                    className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                                                >
                                                    {rep.ref_no}
                                                </Link>
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                                {rep.report_date_formatted}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <Link
                                                    href={`${route('construction.projects.show', rep.project_id)}?tab=daily-reports&report_id=${rep.id}`}
                                                    className="group inline-flex flex-wrap items-center gap-1.5"
                                                >
                                                    <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                                                        {rep.project_code}
                                                    </span>
                                                    <span className="font-semibold text-slate-800 group-hover:text-blue-600 group-hover:underline">
                                                        {rep.project_name}
                                                    </span>
                                                </Link>
                                                {rep.work_summary && (
                                                    <p className="mt-0.5 max-w-[300px] truncate text-[11px] text-slate-400">
                                                        {rep.work_summary}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-600">{rep.weather_label}</td>
                                            <td className="font-num px-4 py-3.5 text-center font-semibold text-slate-800">
                                                {rep.worker_count}
                                            </td>
                                            <td className="font-num px-4 py-3.5 text-center font-semibold text-indigo-700">
                                                {rep.progress_percent}%
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold capitalize',
                                                        rep.status === 'final'
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-amber-50 text-amber-700',
                                                    )}
                                                >
                                                    {rep.status}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <a
                                                    href={rep.pdf_url}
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

                <PeriodicDailyReportModal
                    open={periodicModalOpen}
                    allowProjectSelection
                    projects={projects}
                    reports={reports}
                    onClose={() => setPeriodicModalOpen(false)}
                />
            </div>
        </ConstructionShell>
    );
}
