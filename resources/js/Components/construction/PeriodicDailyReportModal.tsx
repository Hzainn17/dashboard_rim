import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { usePage } from '@inertiajs/react';
import {
    Building2,
    CalendarRange,
    CheckSquare,
    Download,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    Minus,
    MoveHorizontal,
    Plus,
    Square,
    Users,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { DailyReportAutoSnapshot, DailyReportPhoto, DailyReportWorkItem } from './types';

export interface PeriodicReportItem {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    client_name: string;
    project_progress_percent?: number;
    report_date: string;
    report_date_formatted: string;
    report_day_name?: string;
    weather_morning: string;
    weather_label?: string;
    progress_percent: number | null;
    status: string;
    work_summary: string;
    work_items: DailyReportWorkItem[];
    issues: string | null;
    tomorrow_plan: string | null;
    photos: DailyReportPhoto[];
    creator_name: string;
    auto_snapshot: DailyReportAutoSnapshot;
}

export interface PeriodicProjectOption {
    id: number;
    code: string;
    name: string;
    client_name?: string;
}

interface PeriodicDailyReportModalProps {
    open: boolean;
    allowProjectSelection?: boolean;
    projects: PeriodicProjectOption[];
    reports: PeriodicReportItem[];
    onClose: () => void;
}

type PeriodPreset = 'weekly' | 'last_week' | 'last_7' | 'monthly' | 'last_month' | 'all' | 'custom';

const ID_MONTHS_LONG = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

function toIso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateLongIndo(iso: string): string {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return iso || '-';
    }
    const [y, m, d] = iso.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${ID_MONTHS_LONG[m - 1] ?? ''} ${y}`;
}

function formatDateShortSlash(iso: string): string {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return iso || '-';
    }
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
}

function getWeatherShort(key: string): string {
    switch (key) {
        case 'cerah':
            return 'Cerah';
        case 'berawan':
            return 'Mendung';
        case 'hujan_ringan':
            return 'Hujan';
        case 'hujan_deras':
            return 'Hujan Lebat';
        default:
            return key || '-';
    }
}

function computePresetRange(preset: PeriodPreset): { from: string; to: string } {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dow = (today.getDay() + 6) % 7; // Monday = 0

    if (preset === 'weekly') {
        const start = new Date(today);
        start.setDate(today.getDate() - dow);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        return { from: toIso(start), to: toIso(end) };
    }
    if (preset === 'last_week') {
        const start = new Date(today);
        start.setDate(today.getDate() - dow - 7);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        return { from: toIso(start), to: toIso(end) };
    }
    if (preset === 'last_7') {
        const start = new Date(today);
        start.setDate(today.getDate() - 6);
        return { from: toIso(start), to: toIso(today) };
    }
    if (preset === 'monthly') {
        const start = new Date(today.getFullYear(), today.getMonth(), 1);
        const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        return { from: toIso(start), to: toIso(end) };
    }
    if (preset === 'last_month') {
        const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const end = new Date(today.getFullYear(), today.getMonth(), 0);
        return { from: toIso(start), to: toIso(end) };
    }
    return { from: '', to: '' };
}

export function PeriodicDailyReportModal({
    open,
    allowProjectSelection = false,
    projects,
    reports,
    onClose,
}: PeriodicDailyReportModalProps) {
    const { studio } = usePage<PageProps>().props;
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';

    const [preset, setPreset] = useState<PeriodPreset>('all');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'final' | 'draft'>('all');
    const [audience, setAudience] = useState<'client' | 'company'>('client');
    const [includePhotos, setIncludePhotos] = useState(true);
    const [selectedProjectIds, setSelectedProjectIds] = useState<number[]>([]);
    const [selectedReportIds, setSelectedReportIds] = useState<number[]>([]);
    const [zoom, setZoom] = useState(65);

    useEffect(() => {
        if (!open) {
            return;
        }
        const allProjIds = projects.map((p) => p.id);
        setSelectedProjectIds(allProjIds);
        setPreset('all');
        setDateFrom('');
        setDateTo('');
        setStatusFilter('all');
        setAudience('client');
        setIncludePhotos(true);
        setZoom(65);
        setSelectedReportIds(reports.map((r) => r.id));
    }, [open, projects, reports]);

    const applyPreset = (nextPreset: PeriodPreset) => {
        setPreset(nextPreset);
        const range = computePresetRange(nextPreset);
        setDateFrom(range.from);
        setDateTo(range.to);
    };

    const reportsInProjectAndDate = useMemo(() => {
        return reports
            .filter((r) => {
                if (allowProjectSelection && !selectedProjectIds.includes(r.project_id)) {
                    return false;
                }
                if (dateFrom && r.report_date < dateFrom) {
                    return false;
                }
                if (dateTo && r.report_date > dateTo) {
                    return false;
                }
                if (statusFilter !== 'all' && r.status !== statusFilter) {
                    return false;
                }
                return true;
            })
            .sort((a, b) => {
                if (a.project_id !== b.project_id) {
                    return a.project_id - b.project_id;
                }
                if (a.report_date !== b.report_date) {
                    return a.report_date.localeCompare(b.report_date);
                }
                return a.id - b.id;
            });
    }, [reports, allowProjectSelection, selectedProjectIds, dateFrom, dateTo, statusFilter]);

    // Auto-sync selected reports when filter changes
    useEffect(() => {
        if (!open) {
            return;
        }
        setSelectedReportIds(reportsInProjectAndDate.map((r) => r.id));
    }, [open, reportsInProjectAndDate]);

    const selectedReports = useMemo(
        () => reportsInProjectAndDate.filter((r) => selectedReportIds.includes(r.id)),
        [reportsInProjectAndDate, selectedReportIds],
    );

    const groupedPreview = useMemo(() => {
        const map = new Map<number, PeriodicReportItem[]>();
        for (const r of selectedReports) {
            const list = map.get(r.project_id) ?? [];
            list.push(r);
            map.set(r.project_id, list);
        }

        return Array.from(map.entries()).map(([projId, entries]) => {
            const first = entries[0];
            const last = entries[entries.length - 1];
            const weatherCounts = new Map<string, number>();
            let totalWorkItems = 0;
            let totalPhotos = 0;
            let workersSum = 0;
            let totalPurchasesCount = 0;
            let totalPurchasesSpend = 0;

            for (const e of entries) {
                const wl = getWeatherShort(e.weather_morning);
                weatherCounts.set(wl, (weatherCounts.get(wl) ?? 0) + 1);
                totalWorkItems += e.work_items?.length > 0 ? e.work_items.length : 1;
                totalPhotos += e.photos?.length ?? 0;
                workersSum += e.auto_snapshot?.attendance?.total_workers_present ?? 0;
                totalPurchasesCount += e.auto_snapshot?.purchases?.purchases_count ?? 0;
                totalPurchasesSpend += e.auto_snapshot?.purchases?.total_spend ?? 0;
            }

            const weatherSummary = Array.from(weatherCounts.entries())
                .map(([lbl, cnt]) => `${cnt} ${lbl}`)
                .join(' · ');

            const dateRangeLabel =
                first.report_date === last.report_date
                    ? formatDateLongIndo(first.report_date)
                    : `${formatDateLongIndo(first.report_date)} – ${formatDateLongIndo(last.report_date)}`;

            return {
                project_id: projId,
                project_code: first.project_code,
                project_name: first.project_name,
                client_name: first.client_name || 'Klien',
                progress_percent: last.progress_percent ?? first.project_progress_percent ?? 0,
                total_reports: entries.length,
                weather_summary: weatherSummary || '-',
                total_work_items: totalWorkItems,
                total_photos: totalPhotos,
                avg_workers: entries.length > 0 ? (workersSum / entries.length).toFixed(1) : '0',
                total_purchases_count: totalPurchasesCount,
                total_purchases_spend: totalPurchasesSpend,
                date_range_label: dateRangeLabel,
                entries,
            };
        });
    }, [selectedReports]);

    const periodPresetParam: 'weekly' | 'monthly' | 'custom' =
        preset === 'monthly' || preset === 'last_month'
            ? 'monthly'
            : preset === 'weekly' || preset === 'last_week' || preset === 'last_7'
              ? 'weekly'
              : 'custom';

    const periodTitle =
        periodPresetParam === 'monthly'
            ? 'Laporan Progres Bulanan'
            : periodPresetParam === 'weekly'
              ? 'Laporan Progres Mingguan'
              : 'Kompilasi Laporan Harian Proyek';

    const buildExportUrl = (inline: boolean): string => {
        const params = new URLSearchParams();
        params.set('period_preset', periodPresetParam);
        params.set('audience', audience);
        params.set('include_photos', includePhotos ? '1' : '0');
        params.set('status', statusFilter);
        if (dateFrom) {
            params.set('date_from', dateFrom);
        }
        if (dateTo) {
            params.set('date_to', dateTo);
        }
        selectedProjectIds.forEach((pid) => params.append('project_ids[]', String(pid)));
        selectedReportIds.forEach((rid) => params.append('report_ids[]', String(rid)));
        if (inline) {
            params.set('inline', '1');
        }
        return `${route('construction.office.daily-reports.export-pdf')}?${params.toString()}`;
    };

    const toggleProject = (pid: number) => {
        setSelectedProjectIds((prev) =>
            prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid],
        );
    };

    const toggleReport = (rid: number) => {
        setSelectedReportIds((prev) =>
            prev.includes(rid) ? prev.filter((id) => id !== rid) : [...prev, rid],
        );
    };

    const reportCountByProject = useMemo(() => {
        const counts = new Map<number, number>();
        for (const r of reports) {
            if (dateFrom && r.report_date < dateFrom) continue;
            if (dateTo && r.report_date > dateTo) continue;
            if (statusFilter !== 'all' && r.status !== statusFilter) continue;
            counts.set(r.project_id, (counts.get(r.project_id) ?? 0) + 1);
        }
        return counts;
    }, [reports, dateFrom, dateTo, statusFilter]);

    if (!open) {
        return null;
    }

    const scale = zoom / 100;
    const basePaperWidth = 794;
    const todayLong = formatDateLongIndo(toIso(new Date()));

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-xs sm:p-4"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-[#EDF1F7] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                            <CalendarRange className="h-4.5 w-4.5" />
                        </span>
                        <div>
                            <h2 className="text-base font-bold tracking-tight text-slate-900">
                                Export Laporan Periodik (LHP)
                            </h2>
                            <p className="text-[11.5px] text-slate-500">
                                Pilih rentang tanggal{allowProjectSelection ? ', proyek,' : ''} dan hari yang ingin dirangkum ke dalam 1 PDF.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal export periodik"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Main 2-Column Workspace */}
                <div className="mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row">
                    {/* Left Control Panel */}
                    <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm lg:w-[350px]">
                        {/* Preset Cepat */}
                        <div>
                            <p className="mb-1.5 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                Periode Cepat
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {(
                                    [
                                        { key: 'weekly', label: 'Minggu Ini' },
                                        { key: 'last_week', label: 'Minggu Lalu' },
                                        { key: 'last_7', label: '7 Hari' },
                                        { key: 'monthly', label: 'Bulan Ini' },
                                        { key: 'last_month', label: 'Bulan Lalu' },
                                        { key: 'all', label: 'Semua' },
                                    ] as Array<{ key: PeriodPreset; label: string }>
                                ).map((opt) => (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => applyPreset(opt.key)}
                                        className={cn(
                                            'rounded-full border px-2.5 py-1 text-[11px] font-semibold transition',
                                            preset === opt.key
                                                ? 'border-blue-600 bg-blue-600 text-white shadow-2xs'
                                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100',
                                        )}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Rentang Tanggal */}
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <p className="mb-1 text-[10.5px] font-semibold text-slate-500">Dari Tanggal</p>
                                <ConstructionDatePicker
                                    compact
                                    value={dateFrom}
                                    onChange={(val) => {
                                        setPreset('custom');
                                        setDateFrom(val);
                                    }}
                                    placeholder="Mulai"
                                    className="h-8 w-full min-w-0 rounded-lg border-slate-200 px-2 text-[11px]"
                                />
                            </div>
                            <div>
                                <p className="mb-1 text-[10.5px] font-semibold text-slate-500">Sampai Tanggal</p>
                                <ConstructionDatePicker
                                    compact
                                    value={dateTo}
                                    onChange={(val) => {
                                        setPreset('custom');
                                        setDateTo(val);
                                    }}
                                    placeholder="Akhir"
                                    className="h-8 w-full min-w-0 rounded-lg border-slate-200 px-2 text-[11px]"
                                />
                            </div>
                        </div>

                        {/* Pilih Proyek (Halaman Kantor) */}
                        {allowProjectSelection && (
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                                <div className="mb-2 flex items-center justify-between">
                                    <p className="text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
                                        Pilih Proyek ({selectedProjectIds.length}/{projects.length})
                                    </p>
                                    <div className="flex items-center gap-2 text-[10.5px] font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedProjectIds(projects.map((p) => p.id))}
                                            className="text-blue-600 hover:underline"
                                        >
                                            Semua
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedProjectIds([])}
                                            className="text-slate-400 hover:text-slate-700"
                                        >
                                            Reset
                                        </button>
                                    </div>
                                </div>
                                <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
                                    {projects.map((p) => {
                                        const checked = selectedProjectIds.includes(p.id);
                                        const cnt = reportCountByProject.get(p.id) ?? 0;
                                        return (
                                            <button
                                                key={p.id}
                                                type="button"
                                                onClick={() => toggleProject(p.id)}
                                                className={cn(
                                                    'flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition',
                                                    checked ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-blue-200' : 'text-slate-500 hover:bg-white/70',
                                                )}
                                            >
                                                <div className="flex min-w-0 items-center gap-2">
                                                    {checked ? (
                                                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                                    ) : (
                                                        <Square className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                                                    )}
                                                    <span className="truncate">
                                                        <strong className="font-mono">{p.code}</strong> · {p.name}
                                                    </span>
                                                </div>
                                                <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600">
                                                    {cnt}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Status & Opsi Konten */}
                        <div className="space-y-2 border-t border-slate-100 pt-3">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold text-slate-600">Status LHP</span>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'final' | 'draft')}
                                    className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-700"
                                >
                                    <option value="all">Semua</option>
                                    <option value="final">Hanya Final</option>
                                    <option value="draft">Hanya Draft</option>
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setAudience('client')}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[11px] font-semibold transition',
                                        audience === 'client'
                                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50',
                                    )}
                                >
                                    <Users className="h-3.5 w-3.5" />
                                    Untuk Klien
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAudience('company')}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[11px] font-semibold transition',
                                        audience === 'company'
                                            ? 'border-amber-300 bg-amber-50 text-amber-900'
                                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50',
                                    )}
                                >
                                    <Building2 className="h-3.5 w-3.5" />
                                    Internal
                                </button>
                            </div>

                            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px] font-medium text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={includePhotos}
                                    onChange={(e) => setIncludePhotos(e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                Sertakan foto dokumentasi Sebelum/Sesudah
                            </label>
                        </div>

                        {/* Checklist Tanggal Laporan */}
                        <div className="flex min-h-[160px] flex-1 flex-col border-t border-slate-100 pt-3">
                            <div className="mb-2 flex items-center justify-between">
                                <p className="text-[10.5px] font-bold tracking-wider text-slate-600 uppercase">
                                    Pilih Tanggal ({selectedReports.length}/{reportsInProjectAndDate.length})
                                </p>
                                <div className="flex items-center gap-2 text-[10.5px] font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedReportIds(reportsInProjectAndDate.map((r) => r.id))}
                                        className="text-blue-600 hover:underline"
                                    >
                                        Pilih Semua
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedReportIds([])}
                                        className="text-slate-400 hover:text-slate-700"
                                    >
                                        Kosongkan
                                    </button>
                                </div>
                            </div>

                            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
                                {reportsInProjectAndDate.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-[11px] text-slate-400">
                                        Tidak ada LHP pada filter ini.
                                    </div>
                                ) : (
                                    reportsInProjectAndDate.map((rep) => {
                                        const checked = selectedReportIds.includes(rep.id);
                                        return (
                                            <button
                                                key={rep.id}
                                                type="button"
                                                onClick={() => toggleReport(rep.id)}
                                                className={cn(
                                                    'flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] transition',
                                                    checked
                                                        ? 'border-blue-200 bg-blue-50/60 text-slate-900'
                                                        : 'border-slate-100 bg-white text-slate-500 hover:bg-slate-50',
                                                )}
                                            >
                                                <div className="flex min-w-0 items-center gap-2">
                                                    {checked ? (
                                                        <CheckSquare className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                                    ) : (
                                                        <Square className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="truncate font-bold">
                                                            {rep.report_date_formatted}
                                                            {allowProjectSelection && (
                                                                <span className="ml-1.5 font-mono text-[10px] font-semibold text-blue-700">
                                                                    {rep.project_code}
                                                                </span>
                                                            )}
                                                        </p>
                                                        <p className="truncate text-[10px] text-slate-400">
                                                            {rep.work_items?.length ?? 0} pek · {rep.photos?.length ?? 0} foto · {getWeatherShort(rep.weather_morning)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span
                                                    className={cn(
                                                        'shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase',
                                                        rep.status === 'final'
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-amber-50 text-amber-700',
                                                    )}
                                                >
                                                    {rep.status}
                                                </span>
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    </aside>

                    {/* Right Live A4 Preview Panel */}
                    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-2.5">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                <FileSpreadsheet className="h-4 w-4 text-orange-500" />
                                <span>Pratinjau Dokumen</span>
                            </div>
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                {selectedReports.length} laporan &middot; {groupedPreview.length} proyek
                            </span>
                        </div>

                        <div className="relative flex-1 overflow-auto bg-[#F1F5F9] px-5 py-6 pb-20">
                            {groupedPreview.length === 0 ? (
                                <div className="flex h-full items-center justify-center">
                                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 px-8 py-10 text-center">
                                        <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                                        <p className="text-xs font-bold text-slate-700">
                                            Pilih minimal 1 tanggal laporan
                                        </p>
                                        <p className="mt-1 text-[11px] text-slate-400">
                                            Pratinjau PDF periodik akan tampil otomatis di sini.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div
                                    className="mx-auto space-y-5"
                                    style={{ width: Math.round(basePaperWidth * scale) }}
                                >
                                    {groupedPreview.map((group) => (
                                        <div
                                            key={group.project_id}
                                            style={{
                                                width: basePaperWidth,
                                                transform: `scale(${scale})`,
                                                transformOrigin: 'top left',
                                            }}
                                            className="rounded-lg border border-slate-200/80 bg-white px-9 py-8 text-slate-800 shadow-[0_8px_30px_-8px_rgba(15,23,42,0.12)]"
                                        >
                                            {/* Paper Header */}
                                            <div className="flex items-center justify-between gap-4 border-b-[2.5px] border-[#0F2744] pb-3">
                                                <div className="flex items-center gap-3">
                                                    <img src={logoUrl} alt="RIM" className="h-8 w-auto object-contain" />
                                                    <div>
                                                        <p className="text-[14px] font-extrabold text-[#0F2744]">RIM PROJECTS</p>
                                                        <p className="text-[10px] text-slate-500">
                                                            Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung
                                                        </p>
                                                    </div>
                                                </div>
                                                <p className="shrink-0 text-[10.5px] text-slate-600">082118570531</p>
                                            </div>
                                            <div className="h-[2px] bg-[#D97706]" />

                                            <div className="mt-4">
                                                <h3 className="text-[16px] font-bold text-[#0F2744]">{periodTitle}</h3>
                                                <p className="text-[11px] text-slate-500">
                                                    Periode: <strong className="text-slate-800">{group.date_range_label}</strong>
                                                </p>
                                            </div>

                                            {/* Meta Box */}
                                            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-[10.5px]">
                                                <p>
                                                    <span className="font-bold text-slate-500">PROYEK:</span>{' '}
                                                    <strong>{group.project_name}</strong> ({group.project_code})
                                                </p>
                                                <p>
                                                    <span className="font-bold text-slate-500">KLIEN:</span>{' '}
                                                    <strong>{group.client_name}</strong>
                                                </p>
                                            </div>

                                            {/* 4 KPI Cards */}
                                            <div className="mt-3.5 grid grid-cols-4 gap-2.5">
                                                <div className="rounded-lg border border-slate-200 p-2.5">
                                                    <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">Hari Dilaporkan</p>
                                                    <p className="mt-1 text-[14px] font-bold text-[#0F2744]">{group.total_reports} Hari</p>
                                                    <p className="text-[9px] text-slate-400">Rata-rata {group.avg_workers} org/hari</p>
                                                </div>
                                                <div className="rounded-lg border border-slate-200 p-2.5">
                                                    <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">Rekap Cuaca</p>
                                                    <p className="mt-1 text-[11px] font-bold text-[#0F2744]">{group.weather_summary}</p>
                                                    <p className="text-[9px] text-slate-400">Kondisi lapangan</p>
                                                </div>
                                                <div className="rounded-lg border border-slate-200 p-2.5">
                                                    <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">Pekerjaan &amp; Foto</p>
                                                    <p className="mt-1 text-[14px] font-bold text-[#0F2744]">{group.total_work_items} Item</p>
                                                    <p className="text-[9px] text-slate-400">{group.total_photos} foto</p>
                                                </div>
                                                <div className="rounded-lg border border-slate-200 p-2.5">
                                                    <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">Progres Fisik</p>
                                                    <p className="mt-1 text-[14px] font-bold text-[#0F2744]">{group.progress_percent}%</p>
                                                    <p className="text-[9px] text-slate-400">Update terakhir</p>
                                                </div>
                                            </div>

                                            {audience === 'company' && group.total_purchases_count > 0 && (
                                                <div className="mt-3 rounded-lg border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/70 px-3.5 py-2 text-[10.5px] text-amber-900">
                                                    <strong>Total Pembelian Material Periode Ini:</strong> {group.total_purchases_count} nota &middot;{' '}
                                                    <strong>{formatRp(group.total_purchases_spend)}</strong>
                                                </div>
                                            )}

                                            {/* Recap Table */}
                                            <div className="mt-4">
                                                <p className="mb-2 border-l-[3px] border-[#0F2744] pl-2 text-[10px] font-bold tracking-wider text-[#0F2744] uppercase">
                                                    Ringkasan Kronologis Periode
                                                </p>
                                                <table className="w-full border border-slate-200 text-left text-[9.5px]">
                                                    <thead className="bg-[#0F2744] text-white uppercase">
                                                        <tr>
                                                            <th className="px-2 py-1.5 w-7">No</th>
                                                            <th className="px-2 py-1.5 w-20">Tanggal</th>
                                                            <th className="px-2 py-1.5 w-16">Cuaca</th>
                                                            <th className="px-2 py-1.5 w-14 text-center">Pekerja</th>
                                                            <th className="px-2 py-1.5">Ringkasan Pekerjaan</th>
                                                            <th className="px-2 py-1.5 w-24">Kendala</th>
                                                            {audience === 'company' && (
                                                                <th className="px-2 py-1.5 w-20 text-right">Belanja</th>
                                                            )}
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {group.entries.map((e, idx) => (
                                                            <tr key={e.id}>
                                                                <td className="px-2 py-1.5">{idx + 1}</td>
                                                                <td className="px-2 py-1.5 font-semibold">{formatDateShortSlash(e.report_date)}</td>
                                                                <td className="px-2 py-1.5">{getWeatherShort(e.weather_morning)}</td>
                                                                <td className="px-2 py-1.5 text-center">{e.auto_snapshot?.attendance?.total_workers_present ?? 0}</td>
                                                                <td className="px-2 py-1.5">
                                                                    {e.work_items?.length > 0
                                                                        ? e.work_items.map((w, wi) => <div key={wi}>{wi + 1}. {w.title}</div>)
                                                                        : e.work_summary}
                                                                </td>
                                                                <td className="px-2 py-1.5 text-slate-500">{e.issues || '—'}</td>
                                                                {audience === 'company' && (
                                                                    <td className="font-num px-2 py-1.5 text-right">
                                                                        {(e.auto_snapshot?.purchases?.total_spend ?? 0) > 0
                                                                            ? formatRp(e.auto_snapshot.purchases.total_spend)
                                                                            : '—'}
                                                                    </td>
                                                                )}
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Daily Photo Preview Summary */}
                                            <div className="mt-5 border-t border-dashed border-slate-300 pt-3">
                                                <p className="mb-2 border-l-[3px] border-[#0F2744] pl-2 text-[10px] font-bold tracking-wider text-[#0F2744] uppercase">
                                                    Rincian Harian ({group.entries.length} Hari)
                                                </p>
                                                <div className="space-y-2">
                                                    {group.entries.slice(0, 4).map((e) => (
                                                        <div key={e.id} className="rounded-lg border border-slate-200 p-2.5">
                                                            <div className="flex items-center justify-between text-[9.5px]">
                                                                <strong className="text-[#0F2744]">
                                                                    {e.report_day_name}, {formatDateLongIndo(e.report_date)}
                                                                </strong>
                                                                <span className="text-slate-400">
                                                                    {getWeatherShort(e.weather_morning)} &middot; {e.creator_name}
                                                                </span>
                                                            </div>
                                                            {includePhotos && e.photos && e.photos.length > 0 && (
                                                                <div className="mt-2 flex flex-wrap gap-1.5">
                                                                    {e.photos.slice(0, 6).map((ph, pIdx) => (
                                                                        <img
                                                                            key={pIdx}
                                                                            src={ph.url}
                                                                            alt=""
                                                                            className="h-14 w-16 rounded border border-slate-200 object-cover"
                                                                        />
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                    {group.entries.length > 4 && (
                                                        <p className="text-center text-[10px] italic text-slate-400">
                                                            ... dan {group.entries.length - 4} hari lainnya akan tampil lengkap di file PDF.
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Signature Footer Preview */}
                                            <div className="mt-6 grid grid-cols-2 gap-10 border-t border-slate-100 pt-4 text-center text-[10px]">
                                                <div>
                                                    <p className="text-slate-500">Mengetahui,</p>
                                                    <p className="font-bold text-slate-800">KLIEN / PEMILIK PROYEK</p>
                                                    <div className="h-12" />
                                                    <p className="mx-auto w-36 border-t border-slate-400 pt-1 font-bold text-slate-800">
                                                        {group.client_name}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-slate-500">Bandung, {todayLong}</p>
                                                    <p className="font-bold text-slate-800">FOUNDER</p>
                                                    <div className="relative mx-auto my-1 h-[82px] w-[160px]">
                                                        <img
                                                            src={route('construction.brand-asset', 'rim-stamp.png')}
                                                            alt="Cap RIM Projects"
                                                            className="pointer-events-none absolute top-[12px] left-[24px] h-[58px] w-[112px] object-contain opacity-72 select-none"
                                                        />
                                                        <img
                                                            src={route('construction.brand-asset', 'rim-signature.png')}
                                                            alt="TTD Rahman Hakim"
                                                            className="pointer-events-none absolute top-[1px] left-[52px] h-[80px] w-[57px] object-contain select-none"
                                                        />
                                                    </div>
                                                    <p className="mx-auto w-36 border-t border-slate-400 pt-1 font-bold text-slate-800">
                                                        Rahman Hakim
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Floating Zoom Toolbar */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-sm">
                                <button
                                    type="button"
                                    onClick={() => setZoom((z) => Math.max(45, z - 10))}
                                    aria-label="Perkecil"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                                >
                                    <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-num min-w-[42px] text-center text-xs font-bold text-slate-800">
                                    {zoom}%
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setZoom((z) => Math.min(115, z + 10))}
                                    aria-label="Perbesar"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </button>
                                <span className="mx-0.5 h-4 w-px bg-slate-200" />
                                <button
                                    type="button"
                                    onClick={() => setZoom(65)}
                                    title="Reset zoom"
                                    aria-label="Reset zoom"
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                                >
                                    <MoveHorizontal className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            <FileText className="h-3 w-3 text-rose-500" />
                            PDF
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            {selectedReports.length} LHP dipilih
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            A4 &middot; tegak
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                        >
                            Tutup
                        </button>
                        <a
                            href={selectedReports.length > 0 ? buildExportUrl(true) : '#'}
                            target={selectedReports.length > 0 ? '_blank' : undefined}
                            rel="noreferrer"
                            onClick={(e) => {
                                if (selectedReports.length === 0) e.preventDefault();
                            }}
                            className={cn(
                                'inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50',
                                selectedReports.length === 0 && 'pointer-events-none opacity-45',
                            )}
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Buka PDF
                        </a>
                        <a
                            href={selectedReports.length > 0 ? buildExportUrl(false) : '#'}
                            onClick={(e) => {
                                if (selectedReports.length === 0) e.preventDefault();
                            }}
                            className={cn(
                                'inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105',
                                selectedReports.length === 0 && 'pointer-events-none opacity-45',
                            )}
                        >
                            <Download className="h-3.5 w-3.5" />
                            Unduh PDF Periodik
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
