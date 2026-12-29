import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import {
    Building2,
    CalendarRange,
    CheckCircle2,
    CheckSquare,
    ChevronDown,
    ChevronUp,
    Download,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    Minus,
    MoveHorizontal,
    PenLine,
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

const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const EN_MONTHS_UPPER = [
    'JANUARY',
    'FEBRUARY',
    'MARCH',
    'APRIL',
    'MAY',
    'JUNE',
    'JULY',
    'AUGUST',
    'SEPTEMBER',
    'OCTOBER',
    'NOVEMBER',
    'DECEMBER',
];
const EN_MONTHS_UPPER_SHORT = [
    'JAN',
    'FEB',
    'MAR',
    'APR',
    'MAY',
    'JUN',
    'JUL',
    'AUG',
    'SEP',
    'OCT',
    'NOV',
    'DEC',
];

function parseIsoParts(iso: string): { y: number; m: number; d: number } | null {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return null;
    }
    const [y, m, d] = iso.split('-').map(Number);
    return { y, m, d };
}

function getDayNameEn(iso: string): string {
    const p = parseIsoParts(iso);
    if (!p) return '-';
    return EN_DAYS[new Date(p.y, p.m - 1, p.d).getDay()] ?? '-';
}

function formatDatePillEn(iso: string): string {
    const p = parseIsoParts(iso);
    if (!p) return iso || '-';
    return `${EN_MONTHS_SHORT[p.m - 1] ?? ''} ${p.d}, ${p.y}`;
}

function formatCoverDateRange(firstIso: string, lastIso: string): string {
    const a = parseIsoParts(firstIso);
    const b = parseIsoParts(lastIso);
    if (!a) return '-';
    if (!b || firstIso === lastIso) {
        return `${a.d} ${EN_MONTHS_UPPER[a.m - 1] ?? ''} ${a.y}`;
    }
    if (a.y === b.y && a.m === b.m) {
        return `${a.d} - ${b.d} ${EN_MONTHS_UPPER[a.m - 1] ?? ''} ${a.y}`;
    }
    if (a.y === b.y) {
        return `${String(a.d).padStart(2, '0')} ${EN_MONTHS_UPPER_SHORT[a.m - 1] ?? ''} - ${String(b.d).padStart(2, '0')} ${EN_MONTHS_UPPER_SHORT[b.m - 1] ?? ''} ${a.y}`;
    }
    return `${String(a.d).padStart(2, '0')} ${EN_MONTHS_UPPER_SHORT[a.m - 1] ?? ''} ${a.y} - ${String(b.d).padStart(2, '0')} ${EN_MONTHS_UPPER_SHORT[b.m - 1] ?? ''} ${b.y}`;
}

function getWeatherEn(key: string): string {
    switch (key) {
        case 'cerah':
            return 'Sunny';
        case 'berawan':
            return 'Cloudy';
        case 'hujan_ringan':
            return 'Rainy';
        case 'hujan_deras':
            return 'Heavy Rain';
        default:
            return 'Cloudy';
    }
}

function getInitials(name: string): string {
    return (
        name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase() ?? '')
            .join('') || 'RK'
    );
}

function ScaledA4Sheet({
    scale,
    baseWidth = 794,
    minHeight = 1122,
    children,
}: {
    scale: number;
    baseWidth?: number;
    minHeight?: number;
    children: React.ReactNode;
}) {
    const innerRef = useRef<HTMLDivElement>(null);
    const [measuredHeight, setMeasuredHeight] = useState(minHeight);

    useEffect(() => {
        const el = innerRef.current;
        if (!el) return;
        const measure = () => {
            setMeasuredHeight(Math.max(minHeight, el.scrollHeight));
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, [minHeight, children]);

    return (
        <div
            style={{
                width: Math.round(baseWidth * scale),
                height: Math.round(measuredHeight * scale),
            }}
            className="relative overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-[0_8px_30px_-8px_rgba(15,23,42,0.14)]"
        >
            <div
                ref={innerRef}
                style={{
                    width: baseWidth,
                    minHeight,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top left',
                }}
                className="bg-white"
            >
                {children}
            </div>
        </div>
    );
}

function computeAutoWeekLabel(firstIso: string, periodPresetParam: 'weekly' | 'monthly' | 'custom'): string {
    const p = parseIsoParts(firstIso);
    if (!p) return 'WEEK 01';
    if (periodPresetParam === 'monthly') {
        return `${EN_MONTHS_UPPER[p.m - 1] ?? ''} ${p.y}`;
    }
    const weekOfMonth = Math.max(1, Math.ceil(p.d / 7));
    return `WEEK ${String(weekOfMonth).padStart(2, '0')}`;
}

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
    const [zoom, setZoom] = useState(55);
    const [showCoverSettings, setShowCoverSettings] = useState(false);
    const [weekLabel, setWeekLabel] = useState('');
    const [preparedByName, setPreparedByName] = useState('Rindi Eka Putri');
    const [approvedByName, setApprovedByName] = useState('Rahman Hakim');
    const [checkedByName, setCheckedByName] = useState('Reza Hardi');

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
        setZoom(55);
        setShowCoverSettings(false);
        setWeekLabel('');
        setPreparedByName('Rindi Eka Putri');
        setApprovedByName('Rahman Hakim');
        setCheckedByName('Reza Hardi');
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
                first_date: first.report_date,
                last_date: last.report_date,
                cover_date_range: formatCoverDateRange(first.report_date, last.report_date),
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

    const coverTitleLine1 = 'weekly';
    const coverTitleLine2 = 'daily report';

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
        if (weekLabel.trim()) {
            params.set('week_label', weekLabel.trim());
        }
        if (preparedByName.trim()) {
            params.set('prepared_by_name', preparedByName.trim());
        }
        if (approvedByName.trim()) {
            params.set('approved_by_name', approvedByName.trim());
        }
        if (checkedByName.trim()) {
            params.set('checked_by_name', checkedByName.trim());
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
    const basePaperHeight = 1122;
    const scaledPaperWidth = Math.round(basePaperWidth * scale);
    const scaledPaperHeight = Math.round(basePaperHeight * scale);
    const totalEstimatedPages = groupedPreview.reduce((acc, g) => acc + 2 + g.entries.length, 0);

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

                            {/* Collapsible Cover & 3-Signature Settings */}
                            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60">
                                <button
                                    type="button"
                                    onClick={() => setShowCoverSettings((v) => !v)}
                                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-700 hover:text-slate-900"
                                >
                                    <span className="inline-flex items-center gap-1.5">
                                        <PenLine className="h-3.5 w-3.5 text-slate-500" />
                                        Cover &amp; 3 Tanda Tangan
                                    </span>
                                    {showCoverSettings ? (
                                        <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                                    ) : (
                                        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                                    )}
                                </button>
                                {showCoverSettings && (
                                    <div className="space-y-2 border-t border-slate-200/70 px-3 py-2.5 text-[10.5px]">
                                        <div>
                                            <label className="mb-1 block font-semibold text-slate-500">
                                                Label Periode (Opsional)
                                            </label>
                                            <input
                                                type="text"
                                                value={weekLabel}
                                                onChange={(e) => setWeekLabel(e.target.value)}
                                                placeholder="Otomatis, mis. WEEK 02"
                                                className="h-7 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block font-semibold text-slate-500">
                                                Prepared By (Admin Project)
                                            </label>
                                            <input
                                                type="text"
                                                value={preparedByName}
                                                onChange={(e) => setPreparedByName(e.target.value)}
                                                className="h-7 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-800 focus:border-blue-500 focus:outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block font-semibold text-slate-500">
                                                Approved By (Founder &amp; Director)
                                            </label>
                                            <input
                                                type="text"
                                                value={approvedByName}
                                                onChange={(e) => setApprovedByName(e.target.value)}
                                                className="h-7 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-800 focus:border-blue-500 focus:outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1 block font-semibold text-slate-500">
                                                Checked By (Site Supervisor)
                                            </label>
                                            <input
                                                type="text"
                                                value={checkedByName}
                                                onChange={(e) => setCheckedByName(e.target.value)}
                                                className="h-7 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] text-slate-800 focus:border-blue-500 focus:outline-none"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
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
                                <div className="mx-auto space-y-6" style={{ width: scaledPaperWidth }}>
                                    {groupedPreview.map((group) => {
                                        const effectiveWeekLabel =
                                            weekLabel.trim() || computeAutoWeekLabel(group.first_date, periodPresetParam);

                                        return (
                                            <div key={group.project_id} className="space-y-5">
                                                {/* SHEET 1: FULL-BLEED COVER PAGE */}
                                                <div
                                                    style={{ width: scaledPaperWidth, height: scaledPaperHeight }}
                                                    className="relative overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-[0_8px_30px_-8px_rgba(15,23,42,0.14)]"
                                                >
                                                    <div
                                                        style={{
                                                            width: basePaperWidth,
                                                            height: basePaperHeight,
                                                            transform: `scale(${scale})`,
                                                            transformOrigin: 'top left',
                                                        }}
                                                        className="relative bg-white"
                                                    >
                                                        {/* Left vertical dark bar */}
                                                        <div className="absolute top-0 left-[47px] z-20 h-[635px] w-[10px] bg-[#14171C]" />

                                                        {/* Right full-height wave graphic */}
                                                        <img
                                                            src={route('construction.brand-asset', 'rim-cover-wave.png')}
                                                            alt=""
                                                            className="pointer-events-none absolute top-0 right-0 z-10 h-full w-[414px] object-fill select-none"
                                                        />

                                                        {/* Top-left Brand Lockup */}
                                                        <div className="absolute top-[79px] left-[79px] z-30 flex items-center gap-3.5">
                                                            <img src={logoUrl} alt="RIM Projects" className="h-[68px] w-auto object-contain" />
                                                            <div className="text-[15px] leading-[1.18] font-bold text-[#111317]">
                                                                Consultant &amp; Contractor
                                                                <br />
                                                                Company
                                                            </div>
                                                        </div>

                                                        {/* Display Title */}
                                                        <div className="absolute top-[397px] left-[79px] z-30 max-w-[560px]">
                                                            <h3 className="text-[76px] leading-[0.9] font-extrabold tracking-[-3px] text-[#111317]">
                                                                {coverTitleLine1}
                                                                <br />
                                                                {coverTitleLine2}
                                                            </h3>
                                                            <p className="mt-5 text-[20px] font-bold tracking-[0.2px] text-[#1E2024] uppercase">
                                                                {group.project_name}
                                                            </p>
                                                        </div>

                                                        {/* Bottom Period Footer */}
                                                        <div className="absolute bottom-[83px] left-[79px] z-30 text-[18px] leading-[1.3] font-bold tracking-[0.2px] text-[#1E2024] uppercase">
                                                            <p>{effectiveWeekLabel}</p>
                                                            <p>{group.cover_date_range}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* MIDDLE SHEETS: 1 FULL A4 SHEET PER SELECTED DAY WITH ALL PHOTOS */}
                                                {group.entries.map((day, dIdx) => {
                                                    const items = Array.isArray(day.work_items) ? day.work_items : [];
                                                    const allPhotos = Array.isArray(day.photos) ? day.photos : [];
                                                    const generalPhotos = allPhotos.filter((p) => {
                                                        if (
                                                            p.work_item_index === null ||
                                                            p.work_item_index === undefined ||
                                                            String(p.work_item_index) === ''
                                                        ) {
                                                            return true;
                                                        }
                                                        return !items[Number(p.work_item_index)];
                                                    });
                                                    const att = day.auto_snapshot?.attendance;
                                                    const presentTotal = (att?.present_count ?? 0) + (att?.half_day_count ?? 0);
                                                    const sickTotal = att?.sick_count ?? 0;
                                                    const permitTotal = att?.permit_count ?? 0;
                                                    const absentTotal = att?.absent_count ?? 0;
                                                    const invoices = day.auto_snapshot?.purchases?.invoices ?? [];
                                                    const reporterName = day.creator_name || 'Admin Konstruksi';

                                                    return (
                                                        <ScaledA4Sheet
                                                            key={day.id}
                                                            scale={scale}
                                                            baseWidth={basePaperWidth}
                                                            minHeight={basePaperHeight}
                                                        >
                                                            <div className="flex min-h-[1122px] flex-col bg-white px-[45px] py-[45px] text-slate-800">
                                                                {/* Header */}
                                                                <div className="flex items-center justify-between gap-4 border-b border-slate-300 pb-3">
                                                                    <div className="flex items-center gap-3">
                                                                        <img src={logoUrl} alt="RIM" className="h-8 w-auto object-contain" />
                                                                        <div>
                                                                            <p className="text-[15px] font-extrabold tracking-tight text-[#0F172A]">
                                                                                RIM PROJECTS
                                                                            </p>
                                                                            <p className="text-[10px] text-slate-500">
                                                                                Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    <p className="shrink-0 text-[10.5px] text-slate-600">082118570531</p>
                                                                </div>

                                                                {/* Title */}
                                                                <div className="mt-4">
                                                                    <p className="text-[14px] font-bold text-[#0F172A]">Daily Report (LHP)</p>
                                                                    <p className="text-[10.5px] text-slate-500">
                                                                        {group.project_code} — {group.project_name}
                                                                    </p>
                                                                </div>

                                                                {/* 3 KPI Cards */}
                                                                <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                                                                    <div className="rounded-lg border border-slate-200 px-3.5 py-2.5">
                                                                        <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                                            TANGGAL
                                                                        </p>
                                                                        <p className="mt-1 text-[12px] font-bold text-[#0F172A]">
                                                                            {formatDateLongIndo(day.report_date)}
                                                                        </p>
                                                                    </div>
                                                                    <div className="rounded-lg border border-slate-200 px-3.5 py-2.5">
                                                                        <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                                            CUACA
                                                                        </p>
                                                                        <p className="mt-1 text-[12px] font-bold text-[#0F172A]">
                                                                            {getWeatherShort(day.weather_morning)}
                                                                        </p>
                                                                    </div>
                                                                    <div className="rounded-lg border border-slate-200 px-3.5 py-2.5">
                                                                        <p className="text-[8.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                                            KEHADIRAN
                                                                        </p>
                                                                        <div className="mt-1 flex items-start gap-3.5 text-[#0F172A]">
                                                                            <div>
                                                                                <p className="text-[12px] leading-tight font-bold">{presentTotal}</p>
                                                                                <p className="text-[7.5px] text-slate-400 uppercase">HADIR</p>
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-[12px] leading-tight font-bold">{sickTotal}</p>
                                                                                <p className="text-[7.5px] text-slate-400 uppercase">SAKIT</p>
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-[12px] leading-tight font-bold">{permitTotal}</p>
                                                                                <p className="text-[7.5px] text-slate-400 uppercase">IZIN</p>
                                                                            </div>
                                                                            <div>
                                                                                <p className="text-[12px] leading-tight font-bold">{absentTotal}</p>
                                                                                <p className="text-[7.5px] text-slate-400 uppercase">ALPA</p>
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                {/* PEKERJAAN */}
                                                                <div className="mt-5">
                                                                    <div className="mb-2.5 flex items-center justify-between">
                                                                        <span className="border-l-[3px] border-[#0F172A] pl-2 text-[10px] font-bold tracking-wider text-[#0F172A] uppercase">
                                                                            PEKERJAAN
                                                                        </span>
                                                                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[9px] font-bold text-slate-600">
                                                                            {items.length > 0 ? items.length : 1} item
                                                                        </span>
                                                                    </div>

                                                                    <div className="space-y-2.5">
                                                                        {items.length > 0 ? (
                                                                            items.map((w, wi) => {
                                                                                const itemPhotos = allPhotos.filter(
                                                                                    (p) =>
                                                                                        p.work_item_index !== null &&
                                                                                        p.work_item_index !== undefined &&
                                                                                        String(p.work_item_index) !== '' &&
                                                                                        Number(p.work_item_index) === wi,
                                                                                );
                                                                                const beforePics = itemPhotos.filter((p) => p.type === 'before');
                                                                                const afterPics = itemPhotos.filter((p) => p.type !== 'before');

                                                                                return (
                                                                                    <div
                                                                                        key={wi}
                                                                                        className="overflow-hidden rounded-lg border border-slate-200"
                                                                                    >
                                                                                        <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2">
                                                                                            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-900">
                                                                                                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9.5px] font-bold text-slate-700">
                                                                                                    {wi + 1}
                                                                                                </span>
                                                                                                <span>{w.title || '-'}</span>
                                                                                            </div>
                                                                                            {(w.area || w.volume) && (
                                                                                                <p className="mt-0.5 pl-7 text-[9.5px] text-slate-500">
                                                                                                    {[w.area, w.volume].filter(Boolean).join(' · ')}
                                                                                                </p>
                                                                                            )}
                                                                                        </div>
                                                                                        {includePhotos && (
                                                                                            <div className="grid grid-cols-2 divide-x divide-slate-100">
                                                                                                <div className="px-3.5 py-2.5">
                                                                                                    <p className="mb-1.5 flex items-center gap-1.5 text-[8.5px] font-bold tracking-wider text-slate-500 uppercase">
                                                                                                        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
                                                                                                        SEBELUM
                                                                                                    </p>
                                                                                                    {beforePics.length > 0 ? (
                                                                                                        <div className="flex flex-wrap gap-1.5">
                                                                                                            {beforePics.map((ph, pi) => (
                                                                                                                <img
                                                                                                                    key={pi}
                                                                                                                    src={ph.url}
                                                                                                                    alt={ph.caption || 'Sebelum'}
                                                                                                                    className="h-[104px] w-[132px] rounded-md border border-slate-200 object-cover"
                                                                                                                />
                                                                                                            ))}
                                                                                                        </div>
                                                                                                    ) : (
                                                                                                        <span className="text-[10.5px] text-slate-400">—</span>
                                                                                                    )}
                                                                                                </div>
                                                                                                <div className="px-3.5 py-2.5">
                                                                                                    <p className="mb-1.5 flex items-center gap-1.5 text-[8.5px] font-bold tracking-wider text-slate-500 uppercase">
                                                                                                        <span className="h-1.5 w-1.5 rounded-full bg-[#0F172A]" />
                                                                                                        SESUDAH
                                                                                                    </p>
                                                                                                    {afterPics.length > 0 ? (
                                                                                                        <div className="flex flex-wrap gap-1.5">
                                                                                                            {afterPics.map((ph, pi) => (
                                                                                                                <img
                                                                                                                    key={pi}
                                                                                                                    src={ph.url}
                                                                                                                    alt={ph.caption || 'Sesudah'}
                                                                                                                    className="h-[104px] w-[132px] rounded-md border border-slate-200 object-cover"
                                                                                                                />
                                                                                                            ))}
                                                                                                        </div>
                                                                                                    ) : (
                                                                                                        <span className="text-[10.5px] text-slate-400">—</span>
                                                                                                    )}
                                                                                                </div>
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                );
                                                                            })
                                                                        ) : (
                                                                            <div className="overflow-hidden rounded-lg border border-slate-200">
                                                                                <div className="flex items-center gap-2 bg-slate-50 px-3.5 py-2.5 text-[11px] font-bold text-slate-900">
                                                                                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[9.5px] text-slate-700">
                                                                                        1
                                                                                    </span>
                                                                                    <span>{day.work_summary || '-'}</span>
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                        {includePhotos && generalPhotos.length > 0 && (
                                                                            <div className="overflow-hidden rounded-lg border border-slate-200">
                                                                                <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-bold text-slate-900">
                                                                                    Dokumentasi Foto Hari Ini
                                                                                </div>
                                                                                <div className="flex flex-wrap gap-2 px-3.5 py-3">
                                                                                    {generalPhotos.map((gp, gi) => (
                                                                                        <img
                                                                                            key={gi}
                                                                                            src={gp.url}
                                                                                            alt={gp.caption || 'Foto Lapangan'}
                                                                                            className="h-[124px] w-[164px] rounded-md border border-slate-200 object-cover"
                                                                                        />
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {/* PEMBELIAN MATERIAL (Hanya Internal) */}
                                                                {audience === 'company' && (
                                                                    <div className="mt-4">
                                                                        <div className="mb-2 flex items-center justify-between">
                                                                            <span className="border-l-[3px] border-[#0F172A] pl-2 text-[10px] font-bold tracking-wider text-[#0F172A] uppercase">
                                                                                PEMBELIAN MATERIAL
                                                                            </span>
                                                                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[9px] font-bold text-slate-600">
                                                                                {invoices.length} nota
                                                                            </span>
                                                                        </div>
                                                                        <table className="w-full overflow-hidden rounded-md border border-slate-200 text-left text-[10px]">
                                                                            <thead className="border-b border-slate-200 bg-slate-50 text-[8.5px] text-slate-500 uppercase">
                                                                                <tr>
                                                                                    <th className="px-3 py-1.5">SUPLIER</th>
                                                                                    <th className="w-28 px-3 py-1.5">NO. NOTA</th>
                                                                                    <th className="w-20 px-3 py-1.5">STATUS</th>
                                                                                    <th className="w-28 px-3 py-1.5 text-right">TOTAL</th>
                                                                                </tr>
                                                                            </thead>
                                                                            <tbody className="divide-y divide-slate-100">
                                                                                {invoices.length > 0 ? (
                                                                                    invoices.map((inv, ii) => (
                                                                                        <tr key={ii}>
                                                                                            <td className="px-3 py-1.5">{inv.supplier_name || '-'}</td>
                                                                                            <td className="px-3 py-1.5">{inv.invoice_number || '—'}</td>
                                                                                            <td className="px-3 py-1.5">
                                                                                                {inv.payment_type === 'credit' ? 'Tempo' : 'Paid'}
                                                                                            </td>
                                                                                            <td className="px-3 py-1.5 text-right font-bold">
                                                                                                {formatRp(inv.total_amount ?? 0)}
                                                                                            </td>
                                                                                        </tr>
                                                                                    ))
                                                                                ) : (
                                                                                    <tr>
                                                                                        <td colSpan={4} className="px-3 py-2.5 text-center text-slate-400">
                                                                                            Tidak ada pembelian material tercatat pada tanggal ini.
                                                                                        </td>
                                                                                    </tr>
                                                                                )}
                                                                            </tbody>
                                                                        </table>
                                                                    </div>
                                                                )}

                                                                {/* KENDALA & CATATAN */}
                                                                <div className="mt-4">
                                                                    <p className="mb-1.5 border-b border-[#0F172A] pb-1 text-[9.5px] font-bold tracking-wider text-slate-700 uppercase">
                                                                        KENDALA
                                                                    </p>
                                                                    <p className="border-l-2 border-slate-300 pl-2.5 text-[10.5px] whitespace-pre-line text-slate-700">
                                                                        {day.issues || '—'}
                                                                    </p>
                                                                </div>

                                                                <div className="mt-4">
                                                                    <p className="mb-1.5 border-b border-[#0F172A] pb-1 text-[9.5px] font-bold tracking-wider text-slate-700 uppercase">
                                                                        CATATAN
                                                                    </p>
                                                                    <p className="border-l-2 border-slate-300 pl-2.5 text-[10.5px] whitespace-pre-line text-slate-700">
                                                                        {day.tomorrow_plan || '—'}
                                                                    </p>
                                                                </div>

                                                                {/* Reporter + Footer pinned bottom */}
                                                                <div className="mt-auto pt-6">
                                                                    <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-[10px]">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-[8.5px] font-bold text-slate-600">
                                                                                {getInitials(reporterName)}
                                                                            </span>
                                                                            <span className="text-slate-500">Penginput:</span>
                                                                            <strong className="text-slate-900">{reporterName}</strong>
                                                                        </div>
                                                                        <span className="text-[9px] text-slate-400">{day.ref_no}</span>
                                                                    </div>
                                                                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-200 pt-1.5 text-[8.5px] text-slate-400">
                                                                        <span>
                                                                            Daily Report (LHP) &middot; {group.project_code} — {group.project_name}
                                                                        </span>
                                                                        <span>
                                                                            Hari {dIdx + 1} dari {group.entries.length}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </ScaledA4Sheet>
                                                    );
                                                })}

                                                {/* SHEET 3: FINAL SUMMARY PAGE + CHECKLIST + 3 SIGNATURES */}
                                                <div
                                                    style={{ width: scaledPaperWidth, height: scaledPaperHeight }}
                                                    className="relative overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-[0_8px_30px_-8px_rgba(15,23,42,0.14)]"
                                                >
                                                    <div
                                                        style={{
                                                            width: basePaperWidth,
                                                            height: basePaperHeight,
                                                            transform: `scale(${scale})`,
                                                            transformOrigin: 'top left',
                                                        }}
                                                        className="relative bg-white"
                                                    >
                                                        {/* Left vertical dark bar */}
                                                        <div className="absolute top-0 left-[47px] z-20 h-[832px] w-[10px] bg-[#14171C]" />

                                                        <div className="relative z-10 px-[56px] pt-[75px] pl-[79px]">
                                                            {/* Brand Lockup */}
                                                            <div className="flex items-center gap-3.5">
                                                                <img src={logoUrl} alt="RIM Projects" className="h-[68px] w-auto object-contain" />
                                                                <div className="text-[15px] leading-[1.18] font-bold text-[#111317]">
                                                                    Consultant &amp; Contractor
                                                                    <br />
                                                                    Company
                                                                </div>
                                                            </div>

                                                            {/* Summary Title */}
                                                            <div className="mt-14">
                                                                <h3 className="text-[62px] leading-[0.92] font-extrabold tracking-[-2.2px] text-[#111317]">
                                                                    daily report
                                                                    <br />
                                                                    summary
                                                                </h3>
                                                                <p className="mt-4 text-[18px] font-bold tracking-[0.2px] text-[#1E2024] uppercase">
                                                                    {group.project_name}
                                                                </p>
                                                            </div>

                                                            <p className="mt-10 mb-3 text-[13.5px] font-bold tracking-[0.3px] text-[#111317] uppercase">
                                                                DAILY REPORT ATTACHMENT CHECKLIST
                                                            </p>

                                                            {audience === 'company' && group.total_purchases_count > 0 && (
                                                                <div className="mb-2.5 rounded border border-amber-300 border-l-4 border-l-amber-600 bg-amber-50/70 px-3 py-1.5 text-[10.5px] text-amber-900">
                                                                    <strong>Total Pembelian Material Periode Ini:</strong> {group.total_purchases_count} nota &middot;{' '}
                                                                    <strong>{formatRp(group.total_purchases_spend)}</strong>
                                                                </div>
                                                            )}

                                                            <table className="w-full border-collapse border border-slate-300 text-[12px]">
                                                                <thead>
                                                                    <tr className="bg-[#1C2838] text-white">
                                                                        <th className="w-[19%] border border-[#1C2838] px-2.5 py-2.5 text-center font-bold uppercase">DAY</th>
                                                                        <th className="w-[21%] border border-[#1C2838] px-2.5 py-2.5 text-center font-bold uppercase">DATE</th>
                                                                        <th className="w-[18%] border border-[#1C2838] px-2.5 py-2.5 text-center font-bold uppercase">WEATHER</th>
                                                                        <th className="w-[20%] border border-[#1C2838] px-2.5 py-2.5 text-center font-bold uppercase">STATUS</th>
                                                                        <th className="w-[22%] border border-[#1C2838] px-2.5 py-2.5 text-left font-bold uppercase">NOTES</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {group.entries.slice(0, 10).map((e, idx) => (
                                                                        <tr key={e.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                                                                            <td className="border border-slate-300 px-2.5 py-2.5 text-center font-bold text-slate-900">
                                                                                {getDayNameEn(e.report_date)}
                                                                            </td>
                                                                            <td className="border border-slate-300 px-2.5 py-2.5 text-center">
                                                                                <span className="inline-block rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] whitespace-nowrap text-slate-700">
                                                                                    {formatDatePillEn(e.report_date)}
                                                                                </span>
                                                                            </td>
                                                                            <td className="border border-slate-300 px-2.5 py-2.5 text-center text-slate-800">
                                                                                {getWeatherEn(e.weather_morning)}
                                                                            </td>
                                                                            <td className="border border-slate-300 px-2.5 py-2.5 text-center">
                                                                                <span className="inline-flex items-center gap-1 text-[11.5px] whitespace-nowrap text-slate-600">
                                                                                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                                                                                    Attached
                                                                                </span>
                                                                            </td>
                                                                            <td className="border border-slate-300 px-2.5 py-2 text-left text-[11px] leading-tight text-slate-700">
                                                                                Exported from RIM Konstruksi
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                            {group.entries.length > 10 && (
                                                                <p className="mt-2 text-center text-[11px] italic text-slate-400">
                                                                    ... dan {group.entries.length - 10} baris tanggal lainnya tampil lengkap di PDF.
                                                                </p>
                                                            )}
                                                        </div>

                                                        {/* 3-Column Approval Signature Block */}
                                                        <div className="absolute right-[56px] bottom-[62px] left-[60px] z-20 grid grid-cols-3 gap-4 text-center text-[11.5px] text-slate-800">
                                                            <div>
                                                                <p className="text-[11px] tracking-[0.3px] text-slate-600 uppercase">PREPARED BY,</p>
                                                                <p className="mt-0.5 font-bold text-slate-900 uppercase">ADMIN PROJECT</p>
                                                                <div className="mx-auto my-2 flex h-[90px] w-[150px] items-center justify-center">
                                                                    <img
                                                                        src={route('construction.brand-asset', 'rim-signature-admin-project.png')}
                                                                        alt={`TTD ${preparedByName}`}
                                                                        className="h-[80px] w-auto object-contain select-none"
                                                                    />
                                                                </div>
                                                                <p className="font-bold text-slate-900 underline uppercase">
                                                                    {preparedByName || 'RINDI EKA PUTRI'}
                                                                </p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[11px] tracking-[0.3px] text-slate-600 uppercase">APPROVED BY,</p>
                                                                <p className="mt-0.5 font-bold text-slate-900 uppercase">FOUNDER &amp; DIRECTOR,</p>
                                                                <div className="relative mx-auto my-2 h-[90px] w-[160px]">
                                                                    <img
                                                                        src={route('construction.brand-asset', 'rim-stamp.png')}
                                                                        alt="Cap RIM Projects"
                                                                        className="pointer-events-none absolute top-[14px] left-[18px] h-[64px] w-[124px] object-contain opacity-72 select-none"
                                                                    />
                                                                    <img
                                                                        src={route('construction.brand-asset', 'rim-signature.png')}
                                                                        alt={`TTD ${approvedByName}`}
                                                                        className="pointer-events-none absolute top-[2px] left-[49px] h-[86px] w-[62px] object-contain select-none"
                                                                    />
                                                                </div>
                                                                <p className="font-bold text-slate-900 underline uppercase">
                                                                    {approvedByName || 'RAHMAN HAKIM'}
                                                                </p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[11px] tracking-[0.3px] text-slate-600 uppercase">CHECKED BY,</p>
                                                                <p className="mt-0.5 font-bold text-slate-900 uppercase">SITE SUPERVISOR,</p>
                                                                <div className="mx-auto my-2 flex h-[90px] w-[150px] items-center justify-center">
                                                                    <img
                                                                        src={route('construction.brand-asset', 'rim-signature-site-supervisor.png')}
                                                                        alt={`TTD ${checkedByName}`}
                                                                        className="h-[74px] w-auto object-contain select-none"
                                                                    />
                                                                </div>
                                                                <p className="font-bold text-slate-900 underline uppercase">
                                                                    {checkedByName || 'REZA HARDI'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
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
                                    onClick={() => setZoom(55)}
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
                            {selectedReports.length} LHP &middot; ~{totalEstimatedPages} hal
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
