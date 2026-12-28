import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, CalendarRange, ClipboardList, FileDown } from 'lucide-react';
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
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500 text-white">
                                <ClipboardList className="h-4 w-4" />
                            </span>
                            LHP (Daily Reports)
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Rekap laporan harian lapangan dari seluruh proyek konstruksi.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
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
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="h-9 rounded-full border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 shadow-xs"
                        >
                            <option value="all">Semua Status</option>
                            <option value="final">Final</option>
                            <option value="draft">Draft</option>
                        </select>
                        <button
                            type="button"
                            disabled={reports.length === 0}
                            onClick={() => setPeriodicModalOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-45"
                        >
                            <CalendarRange className="h-3.5 w-3.5" />
                            Export Laporan Periodik
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total LHP</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">{summary.total}</p>
                    </div>
                    <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Status Final</p>
                        <p className="font-num mt-1 text-xl font-bold text-emerald-700">{summary.final_count}</p>
                    </div>
                    <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Status Draft</p>
                        <p className="font-num mt-1 text-xl font-bold text-amber-700">{summary.draft_count}</p>
                    </div>
                    <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Proyek Melapor</p>
                        <p className="font-num mt-1 text-xl font-bold text-rose-700">{summary.projects_count}</p>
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
                                    <th className="px-4 py-3">Cuaca</th>
                                    <th className="px-4 py-3 text-center">Pekerja</th>
                                    <th className="px-4 py-3 text-center">Progres</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">PDF</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                                            Belum ada laporan harian lapangan yang sesuai filter.
                                        </td>
                                    </tr>
                                ) : (
                                    filtered.map((rep) => (
                                        <tr key={rep.id} className="hover:bg-slate-50/70">
                                            <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                                                <Link
                                                    href={`${route('construction.projects.show', rep.project_id)}?tab=daily-reports&report_id=${rep.id}`}
                                                    className="text-[#12203B] hover:underline"
                                                >
                                                    {rep.ref_no}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{rep.report_date_formatted}</td>
                                            <td className="px-4 py-3">
                                                <Link
                                                    href={`${route('construction.projects.show', rep.project_id)}?tab=daily-reports&report_id=${rep.id}`}
                                                    className="font-semibold text-[#12203B] hover:underline"
                                                >
                                                    {rep.project_code} · {rep.project_name}
                                                </Link>
                                                {rep.work_summary && (
                                                    <p className="mt-0.5 max-w-[300px] truncate text-[11px] text-slate-400">
                                                        {rep.work_summary}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{rep.weather_label}</td>
                                            <td className="px-4 py-3 text-center font-semibold text-slate-800">{rep.worker_count}</td>
                                            <td className="px-4 py-3 text-center font-semibold text-slate-800">{rep.progress_percent}%</td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase',
                                                        rep.status === 'final'
                                                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                            : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
                                                    )}
                                                >
                                                    {rep.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <a
                                                    href={rep.pdf_url}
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
