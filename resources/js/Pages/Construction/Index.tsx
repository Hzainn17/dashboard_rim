import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    BarChart2,
    Building2,
    Calendar,
    CheckCircle2,
    CheckSquare,
    ChevronDown,
    Clock,
    Layers,
    MapPin,
    PenTool,
    Plus,
    Sparkles,
    Users,
    Zap,
} from 'lucide-react';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import {
    ConstructionShell,
    type ConstructionTab,
} from '@/Layouts/ConstructionShell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type FieldProjectItem = {
    id: number;
    name: string;
    client_name: string;
    location?: string | null;
    project_type: string;
    status: 'planning' | 'ongoing' | 'review' | 'done' | 'on_hold';
    progress_percent: number;
    estimated_budget?: number | null;
    start_date?: string | null;
    due_date?: string | null;
    owner_name: string;
};

type UpcomingEventItem = {
    id: number;
    title: string;
    type: string;
    time: string;
    date: string;
    project_name: string;
};

type ActivityItem = {
    id: number;
    user_name: string;
    user_photo_url?: string | null;
    description: string;
    time_ago: string;
};

interface Props {
    canViewFinancials: boolean;
    todayIso: string;
    stats: {
        upcoming_count: number;
        in_progress_count: number;
        completed_count: number;
        avg_progress_rate: number;
        total_projects: number;
        total_contract_value: number;
        today_site_visits: number;
    };
    projects: FieldProjectItem[];
    upcomingEvents: UpcomingEventItem[];
    recentActivities: ActivityItem[];
}

const MONTH_LABELS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
];

const FULL_MONTH_NAMES = [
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

const SHORT_DAYS = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];

const PREVIEW_MONTHLY_SERIES = [
    { month: 0, value: 22, spendLabel: 'Rp 48 Jt', itemsCount: 14 },
    { month: 1, value: 30, spendLabel: 'Rp 64 Jt', itemsCount: 19 },
    { month: 2, value: 35, spendLabel: 'Rp 76 Jt', itemsCount: 23 },
    { month: 3, value: 27, spendLabel: 'Rp 58 Jt', itemsCount: 17 },
    { month: 4, value: 38, spendLabel: 'Rp 84 Jt', itemsCount: 26 },
    { month: 5, value: 47, spendLabel: 'Rp 118 Jt', itemsCount: 34 },
    { month: 6, value: 42, spendLabel: 'Rp 92 Jt', itemsCount: 28 },
    { month: 7, value: 44, spendLabel: 'Rp 98 Jt', itemsCount: 31 },
    { month: 8, value: 33, spendLabel: 'Rp 72 Jt', itemsCount: 22 },
    { month: 9, value: 40, spendLabel: 'Rp 88 Jt', itemsCount: 27 },
    { month: 10, value: 31, spendLabel: 'Rp 66 Jt', itemsCount: 20 },
    { month: 11, value: 43, spendLabel: 'Rp 96 Jt', itemsCount: 29 },
];

const STATUS_BADGE: Record<
    string,
    { label: string; dot: string; className: string }
> = {
    planning: {
        label: 'Akan Jalan',
        dot: 'bg-slate-500',
        className: 'bg-slate-100 text-slate-700',
    },
    ongoing: {
        label: 'Berjalan',
        dot: 'bg-[#244C8C]',
        className: 'bg-[#E8EFFA] text-[#1D3E73]',
    },
    review: {
        label: 'Opname',
        dot: 'bg-amber-500',
        className: 'bg-amber-50 text-amber-800',
    },
    done: {
        label: 'Selesai',
        dot: 'bg-emerald-600',
        className: 'bg-emerald-50 text-emerald-700',
    },
    on_hold: {
        label: 'Ditunda',
        dot: 'bg-slate-400',
        className: 'bg-slate-100 text-slate-600',
    },
};

function formatCompactRupiah(amount: number): string {
    if (amount >= 1_000_000_000) {
        return `Rp ${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
    }
    if (amount >= 1_000_000) {
        return `Rp ${Math.round(amount / 1_000_000)} Jt`;
    }
    if (amount > 0) {
        return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(amount))}`;
    }
    return 'Rp 0';
}

function SegmentedMiniBar({
    percent,
    totalTicks = 18,
}: {
    percent: number;
    totalTicks?: number;
}) {
    const safe = Math.max(0, Math.min(100, percent));
    const filledCount = Math.round((safe / 100) * totalTicks);

    return (
        <div
            className="flex w-full items-center gap-[3px]"
            aria-label={`Indikator ${safe}%`}
        >
            {Array.from({ length: totalTicks }).map((_, idx) => (
                <span
                    key={idx}
                    className={cn(
                        'h-3.5 flex-1 rounded-full transition-colors',
                        idx < filledCount ? 'bg-[#C97A1A]' : 'bg-slate-200/80',
                    )}
                />
            ))}
        </div>
    );
}

export default function ConstructionIndex({
    canViewFinancials,
    todayIso,
    stats,
    projects,
    upcomingEvents,
    recentActivities,
}: Props) {
    const { auth } = usePage<PageProps>().props;
    const [activeTab, setActiveTab] = useState<ConstructionTab>('dashboard');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedProjectId, setSelectedProjectId] = useState<string>('all');

    const todayDate = useMemo(() => new Date(`${todayIso}T00:00:00`), [todayIso]);
    const currentMonthIdx = todayDate.getMonth();
    const currentYear = todayDate.getFullYear();

    const [selectedMonth, setSelectedMonth] = useState<number>(currentMonthIdx);

    const firstName = useMemo(() => {
        const full = auth?.user?.name?.trim() || 'Tim RIM';
        return full.split(' ')[0];
    }, [auth?.user?.name]);

    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return projects.filter((p) => {
            if (selectedProjectId !== 'all' && String(p.id) !== selectedProjectId) {
                return false;
            }
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.client_name.toLowerCase().includes(q) ||
                (p.location || '').toLowerCase().includes(q)
            );
        });
    }, [projects, searchQuery, selectedProjectId]);

    const weekStrip = useMemo(() => {
        const items = [];
        for (let offset = -2; offset <= 2; offset++) {
            const d = new Date(todayDate);
            d.setDate(todayDate.getDate() + offset);
            items.push({
                dayShort: SHORT_DAYS[d.getDay()],
                dayNum: d.getDate(),
                isToday: offset === 0,
                iso: d.toISOString().slice(0, 10),
            });
        }
        return items;
    }, [todayDate]);

    const activeMonthData =
        PREVIEW_MONTHLY_SERIES[selectedMonth] ?? PREVIEW_MONTHLY_SERIES[0];
    const maxBarValue = 50;

    const totalForRatio = Math.max(1, stats.total_projects);
    const kpiCards = [
        {
            label: 'Akan Jalan',
            value: String(stats.upcoming_count),
            trend: 'Persiapan',
            trendColor: 'text-slate-500',
            barPercent: Math.max(
                16,
                Math.round((stats.upcoming_count / totalForRatio) * 100),
            ),
        },
        {
            label: 'Sedang Jalan',
            value: String(stats.in_progress_count),
            trend: `${stats.today_site_visits} visit`,
            trendColor: 'text-[#C97A1A]',
            barPercent: Math.max(
                28,
                Math.round((stats.in_progress_count / totalForRatio) * 100),
            ),
        },
        {
            label: 'Selesai',
            value: String(stats.completed_count),
            trend: `${stats.total_projects} total`,
            trendColor: 'text-slate-500',
            barPercent: Math.max(
                12,
                Math.round((stats.completed_count / totalForRatio) * 100),
            ),
        },
        {
            label: 'Progres Rata-rata',
            value: `${stats.avg_progress_rate}%`,
            trend: canViewFinancials
                ? formatCompactRupiah(stats.total_contract_value)
                : 'Fisik',
            trendColor: 'text-[#C97A1A]',
            barPercent: Math.max(14, stats.avg_progress_rate),
        },
    ];

    return (
        <>
            <Head title="RIM Konstruksi — Dashboard Lapangan" />
            <ConstructionShell
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                activeProjectsCount={stats.in_progress_count + stats.upcoming_count}
                canViewFinancials={canViewFinancials}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
            >
                {activeTab === 'dashboard' && (
                    <div className="flex flex-col gap-5">
                        {/* Hero Greeting Row (Architectural Refined Weight) */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <div>
                                <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#C97A1A] uppercase">
                                    RIM Konstruksi · Ringkasan Lapangan
                                </p>
                                <h1 className="mt-0.5 text-[24px] leading-tight font-medium tracking-tight text-[#0F172A] sm:text-[28px]">
                                    Selamat Datang, {firstName}
                                </h1>
                                <p className="mt-1 text-xs text-slate-500 sm:text-[13px]">
                                    Pantau progres lapangan, serapan biaya, dan jadwal proyek hari ini.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative">
                                    <select
                                        value={selectedProjectId}
                                        onChange={(e) => setSelectedProjectId(e.target.value)}
                                        className="h-10 appearance-none rounded-full border border-slate-200/80 bg-white py-2 pr-8 pl-4 text-xs font-medium text-slate-700 shadow-sm outline-none focus:border-[#244C8C] focus:ring-2 focus:ring-[#244C8C]/20"
                                    >
                                        <option value="all">
                                            Semua Proyek ({projects.length})
                                        </option>
                                        {projects.map((p) => (
                                            <option key={p.id} value={String(p.id)}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>

                                <button
                                    type="button"
                                    onClick={() => router.visit(route('projects.field'))}
                                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B06812]"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Proyek Baru
                                </button>
                            </div>
                        </div>

                        {/* Main 12-Col Nuvio Grid */}
                        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
                            {/* Left 8 Columns */}
                            <div className="flex flex-col gap-5 xl:col-span-8">
                                {/* 4 KPI Metric Cards */}
                                <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                                    {kpiCards.map((card) => (
                                        <div
                                            key={card.label}
                                            className="flex flex-col justify-between gap-3 rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm"
                                        >
                                            <p className="truncate text-xs font-medium text-slate-500">
                                                {card.label}
                                            </p>
                                            <div className="flex items-baseline justify-between gap-1.5">
                                                <span className="text-[26px] leading-none font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                                    {card.value}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold whitespace-nowrap',
                                                        card.trendColor,
                                                    )}
                                                >
                                                    <ArrowUpRight className="h-3 w-3 shrink-0" />
                                                    {card.trend}
                                                </span>
                                            </div>
                                            <SegmentedMiniBar percent={card.barPercent} />
                                        </div>
                                    ))}
                                </section>

                                {/* Main Bar Chart Card (RIM Petrol-Teal Palette) */}
                                <section className="rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm sm:p-6">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h2 className="text-[15px] font-semibold text-[#151A1C]">
                                                Serapan Biaya &amp; Aktivitas Bulanan
                                            </h2>
                                            <p className="mt-0.5 text-[11.5px] text-slate-400">
                                                {FULL_MONTH_NAMES[activeMonthData.month]}{' '}
                                                {currentYear} · {activeMonthData.itemsCount} transaksi lapangan (pratinjau)
                                            </p>
                                        </div>
                                        <span className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50/80 px-3 text-xs font-medium text-slate-600">
                                            Tahun {currentYear}
                                            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                                        </span>
                                    </div>

                                    {/* Chart Plot Area */}
                                    <div className="relative mt-2 pt-14">
                                        <div className="flex items-stretch gap-3">
                                            {/* Y-Axis Labels */}
                                            <div className="hidden h-[176px] w-6 shrink-0 flex-col justify-between text-right text-[10.5px] font-medium text-slate-400 tabular-nums sm:flex">
                                                <span>50</span>
                                                <span>40</span>
                                                <span>30</span>
                                                <span>20</span>
                                                <span>10</span>
                                                <span>0</span>
                                            </div>

                                            {/* Plot Grid + 12 Pill Bars */}
                                            <div className="relative flex-1">
                                                <div
                                                    aria-hidden="true"
                                                    className="pointer-events-none absolute inset-x-0 top-0 flex h-[176px] flex-col justify-between"
                                                >
                                                    {Array.from({ length: 6 }).map((_, idx) => (
                                                        <div
                                                            key={idx}
                                                            className="w-full border-t border-dashed border-slate-100"
                                                        />
                                                    ))}
                                                </div>

                                                <div className="relative z-10 grid grid-cols-12 items-end gap-1.5 sm:gap-2.5">
                                                    {PREVIEW_MONTHLY_SERIES.map((bar) => {
                                                        const isSelected = bar.month === selectedMonth;
                                                        const heightPct = Math.max(
                                                            22,
                                                            Math.min(
                                                                100,
                                                                Math.round(
                                                                    (bar.value / maxBarValue) * 100,
                                                                ),
                                                            ),
                                                        );

                                                        const tooltipAlign =
                                                            bar.month <= 1
                                                                ? 'left-0 translate-x-0'
                                                                : bar.month >= 10
                                                                ? 'right-0 translate-x-0'
                                                                : 'left-1/2 -translate-x-1/2';

                                                        return (
                                                            <div
                                                                key={bar.month}
                                                                className="flex flex-col items-center gap-2.5"
                                                            >
                                                                <div className="relative flex h-[176px] w-full items-end justify-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setSelectedMonth(
                                                                                bar.month,
                                                                            )
                                                                        }
                                                                        style={{
                                                                            height: `${heightPct}%`,
                                                                        }}
                                                                        className={cn(
                                                                            'group relative flex w-full max-w-[32px] justify-center rounded-t-[13px] rounded-b-[9px] pt-2 transition-all duration-200 outline-none',
                                                                            isSelected
                                                                                ? 'bg-[#0F1D36] shadow-md shadow-slate-900/20'
                                                                                : 'bg-[#DCE6F5] hover:bg-[#C6D6EE]',
                                                                        )}
                                                                        title={`${FULL_MONTH_NAMES[bar.month]}: ${canViewFinancials ? bar.spendLabel : `${bar.itemsCount} log`}`}
                                                                    >
                                                                        {/* Anchored Blueprint Steel Tooltip */}
                                                                        {isSelected && (
                                                                            <div
                                                                                className={cn(
                                                                                    'pointer-events-none absolute -top-2.5 z-30 -translate-y-full rounded-xl bg-[#244C8C] px-3 py-1.5 text-center text-white shadow-lg shadow-[#0F1D36]/20',
                                                                                    tooltipAlign,
                                                                                )}
                                                                            >
                                                                                <p className="text-[10px] font-medium whitespace-nowrap text-blue-100">
                                                                                    {
                                                                                        FULL_MONTH_NAMES[
                                                                                            bar.month
                                                                                        ]
                                                                                    }{' '}
                                                                                    {currentYear}
                                                                                </p>
                                                                                <p className="text-xs font-bold whitespace-nowrap tabular-nums">
                                                                                    {canViewFinancials
                                                                                        ? bar.spendLabel
                                                                                        : `${bar.itemsCount} Log`}
                                                                                </p>
                                                                            </div>
                                                                        )}
                                                                        <span
                                                                            className={cn(
                                                                                'h-1.5 w-1.5 rounded-full transition-transform group-hover:scale-125',
                                                                                isSelected
                                                                                    ? 'bg-amber-400'
                                                                                    : 'bg-[#0F1D36]',
                                                                            )}
                                                                        />
                                                                    </button>
                                                                </div>

                                                                <span
                                                                    className={cn(
                                                                        'text-[11px] font-medium',
                                                                        isSelected
                                                                            ? 'font-semibold text-[#151A1C]'
                                                                            : 'text-slate-400',
                                                                    )}
                                                                >
                                                                    {MONTH_LABELS[bar.month]}
                                                                </span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </section>

                                {/* Bottom 2-Column Cards */}
                                <section className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2">
                                    {/* Proyek Lapangan Aktif */}
                                    <div className="flex flex-col rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm">
                                        <div className="mb-3.5 flex items-center justify-between">
                                            <h3 className="text-sm font-semibold text-[#151A1C]">
                                                Proyek Lapangan Aktif
                                            </h3>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('projects')}
                                                className="text-xs font-medium text-slate-400 transition hover:text-[#244C8C]"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>

                                        <div className="flex flex-1 flex-col gap-2">
                                            {filteredProjects.length === 0 ? (
                                                <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-400">
                                                    Belum ada proyek lapangan yang cocok dengan filter.
                                                </div>
                                            ) : (
                                                filteredProjects.slice(0, 4).map((project) => {
                                                    const badge =
                                                        STATUS_BADGE[project.status] ??
                                                        STATUS_BADGE.ongoing;

                                                    return (
                                                        <button
                                                            key={project.id}
                                                            type="button"
                                                            onClick={() =>
                                                                router.visit(
                                                                    route(
                                                                        'projects.field.show',
                                                                        project.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="group flex items-center gap-3 rounded-xl p-2 text-left transition hover:bg-slate-50"
                                                        >
                                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8EFFA] text-[#244C8C] transition group-hover:bg-[#0F1D36] group-hover:text-white">
                                                                <Layers strokeWidth={1.65} className="h-4 w-4" />
                                                            </span>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate text-xs font-semibold text-[#0F172A]">
                                                                    {project.name}
                                                                </p>
                                                                <p className="truncate text-[11px] text-slate-400">
                                                                    {project.client_name}
                                                                    {project.location
                                                                        ? ` · ${project.location}`
                                                                        : ''}
                                                                </p>
                                                                <div className="mt-1 flex items-center gap-2">
                                                                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                                                        <div
                                                                            className="h-full rounded-full bg-[#C97A1A]"
                                                                            style={{
                                                                                width: `${Math.max(4, project.progress_percent)}%`,
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <span className="font-mono text-[10px] font-semibold text-slate-500 tabular-nums">
                                                                        {project.progress_percent}%
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <span
                                                                className={cn(
                                                                    'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold whitespace-nowrap',
                                                                    badge.className,
                                                                )}
                                                            >
                                                                <span
                                                                    className={cn(
                                                                        'h-1.5 w-1.5 rounded-full',
                                                                        badge.dot,
                                                                    )}
                                                                />
                                                                {badge.label}
                                                            </span>
                                                        </button>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>

                                    {/* Aktivitas Terbaru */}
                                    <div className="flex flex-col rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm">
                                        <div className="mb-3.5 flex items-center justify-between">
                                            <h3 className="text-sm font-semibold text-[#151A1C]">
                                                Aktivitas Terbaru
                                            </h3>
                                            <button
                                                type="button"
                                                onClick={() => router.visit(route('dashboard'))}
                                                className="text-xs font-medium text-slate-400 transition hover:text-[#244C8C]"
                                            >
                                                Lihat Semua
                                            </button>
                                        </div>

                                        <div className="flex flex-1 flex-col gap-2">
                                            {recentActivities.length === 0 ? (
                                                <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-400">
                                                    Belum ada aktivitas tercatat hari ini.
                                                </div>
                                            ) : (
                                                recentActivities.slice(0, 4).map((act) => (
                                                    <div
                                                        key={act.id}
                                                        className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-slate-50"
                                                    >
                                                        <MemberAvatar
                                                            id={act.id}
                                                            name={act.user_name}
                                                            photoUrl={act.user_photo_url}
                                                            className={cn(
                                                                'size-8 shrink-0 text-[11px] ring-0',
                                                                act.user_photo_url && 'bg-white',
                                                            )}
                                                        />
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <p className="truncate text-xs font-semibold text-[#151A1C]">
                                                                    {act.user_name}
                                                                </p>
                                                                <span className="shrink-0 text-[10.5px] text-slate-400">
                                                                    {act.time_ago}
                                                                </span>
                                                            </div>
                                                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                                                                {act.description}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </section>
                            </div>

                            {/* Right 4 Columns */}
                            <div className="flex flex-col gap-5 xl:col-span-4">
                                {/* Calendar & Schedule Card */}
                                <section className="rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-sm font-semibold text-[#151A1C]">
                                            {FULL_MONTH_NAMES[currentMonthIdx]} {currentYear}
                                        </h2>
                                        <Calendar className="h-4 w-4 text-slate-400" />
                                    </div>

                                    {/* 5-Day Horizontal Strip */}
                                    <div className="mt-4 grid grid-cols-5 gap-1 text-center">
                                        {weekStrip.map((day) => (
                                            <div
                                                key={day.iso}
                                                className="flex flex-col items-center gap-1.5"
                                            >
                                                <span className="text-[11px] font-medium text-slate-400">
                                                    {day.dayShort}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                                                        day.isToday
                                                            ? 'bg-[#C97A1A] text-white shadow-sm'
                                                            : 'text-slate-700',
                                                    )}
                                                >
                                                    {day.dayNum}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Upcoming Field Schedule Items */}
                                    <div className="mt-4 flex flex-col gap-2">
                                        {upcomingEvents.length > 0 ? (
                                            upcomingEvents.slice(0, 3).map((ev) => (
                                                <div
                                                    key={ev.id}
                                                    className="flex items-center gap-3 rounded-2xl bg-[#F5F7FA] px-3 py-2.5 ring-1 ring-slate-100"
                                                >
                                                    <span className="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                                                        {ev.time}
                                                    </span>
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8EFFA] text-[#244C8C]">
                                                        <MapPin strokeWidth={1.65} className="h-3.5 w-3.5" />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-xs font-semibold text-[#151A1C]">
                                                            {ev.title}
                                                        </p>
                                                        <p className="truncate text-[10.5px] text-slate-400">
                                                            {ev.project_name}
                                                        </p>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <>
                                                <div className="flex items-center gap-3 rounded-2xl bg-[#F5F7FA] px-3 py-2.5 ring-1 ring-slate-100">
                                                    <span className="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                                                        09:00
                                                    </span>
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8EFFA] text-[#244C8C]">
                                                        <Users strokeWidth={1.65} className="h-3.5 w-3.5" />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-xs font-semibold text-[#0F172A]">
                                                            Opname &amp; Progres Lapangan
                                                        </p>
                                                        <p className="truncate text-[10.5px] text-slate-400">
                                                            Sinkron otomatis dari Kalender
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3 rounded-2xl bg-[#F5F7FA] px-3 py-2.5 ring-1 ring-slate-100">
                                                    <span className="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-500">
                                                        14:00
                                                    </span>
                                                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEF3E2] text-[#C97A1A]">
                                                        <PenTool strokeWidth={1.65} className="h-3.5 w-3.5" />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate text-xs font-semibold text-[#0F172A]">
                                                            Cek Pengiriman Material
                                                        </p>
                                                        <p className="truncate text-[10.5px] text-slate-400">
                                                            Jadwal pratinjau Fase 1
                                                        </p>
                                                    </div>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => router.visit(route('calendar.index'))}
                                        className="mt-4 flex h-10 w-full items-center justify-center rounded-full bg-[#0F1D36] text-xs font-semibold text-white transition hover:bg-[#1B3158]"
                                    >
                                        Lihat Semua Jadwal
                                    </button>
                                </section>

                                {/* Quick Actions Card (Signature Midnight Blueprint Navy Banner) */}
                                <section className="rounded-[22px] bg-gradient-to-br from-[#0C1426] via-[#132342] to-[#1E3A6D] p-5 text-white shadow-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[10.5px] font-semibold tracking-[0.14em] text-amber-300 uppercase">
                                            Aksi Cepat Lapangan
                                        </span>
                                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-amber-300">
                                            <Sparkles className="h-4 w-4" />
                                        </span>
                                    </div>
                                    <h3 className="mt-2.5 text-[16px] font-medium tracking-tight text-white">
                                        Catat operasional proyek hari ini
                                    </h3>
                                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-300/80">
                                        Pilih modul ala Holsite untuk langsung melihat alur biaya, tukang, &amp; kas proyek.
                                    </p>

                                    <div className="mt-4 grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('materials')}
                                            className="group inline-flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-2 text-xs font-semibold text-[#0F1D36] shadow-sm transition hover:bg-amber-50"
                                        >
                                            <Sparkles strokeWidth={1.65} className="h-3.5 w-3.5 shrink-0 text-[#C97A1A]" />
                                            <span className="truncate">Material</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('workers')}
                                            className="group inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20"
                                        >
                                            <Sparkles strokeWidth={1.65} className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                            <span className="truncate">Tukang</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('projects')}
                                            className="group inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20"
                                        >
                                            <Sparkles strokeWidth={1.65} className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                            <span className="truncate">RAB &amp; RAP</span>
                                        </button>
                                        {canViewFinancials && (
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('cashflow')}
                                                className="group inline-flex items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-medium text-white transition hover:bg-white/20"
                                            >
                                                <Sparkles strokeWidth={1.65} className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                                <span className="truncate">Kas &amp; Laba</span>
                                            </button>
                                        )}
                                    </div>
                                </section>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'projects' && (
                    <div className="flex flex-col gap-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#C97A1A] uppercase">
                                    Daftar Proyek Lapangan
                                </p>
                                <h1 className="mt-0.5 text-2xl font-medium tracking-tight text-[#0F172A]">
                                    Proyek Lapangan &amp; RAB / RAP
                                </h1>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Menarik otomatis proyek pembangunan &amp; desain-bangun dari RIM Projects.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => router.visit(route('projects.field'))}
                                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0F1D36] px-4 text-xs font-semibold text-white transition hover:bg-[#1B3158]"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Kelola Proyek Lapangan
                            </button>
                        </div>

                        <div className="overflow-hidden rounded-[22px] border border-slate-200/70 bg-white shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                            <th className="px-5 py-3.5">Proyek &amp; Klien</th>
                                            <th className="px-4 py-3.5">Lokasi</th>
                                            <th className="px-4 py-3.5">Status</th>
                                            <th className="px-4 py-3.5">Progres Fisik</th>
                                            {canViewFinancials && (
                                                <th className="px-4 py-3.5 text-right">
                                                    Estimasi Kontrak (RAB)
                                                </th>
                                            )}
                                            <th className="px-5 py-3.5 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredProjects.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={canViewFinancials ? 6 : 5}
                                                    className="px-5 py-12 text-center text-slate-400"
                                                >
                                                    Belum ada proyek lapangan aktif.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProjects.map((project) => {
                                                const badge =
                                                    STATUS_BADGE[project.status] ??
                                                    STATUS_BADGE.ongoing;

                                                return (
                                                    <tr
                                                        key={project.id}
                                                        className="transition hover:bg-slate-50/70"
                                                    >
                                                        <td className="px-5 py-3.5">
                                                            <p className="font-semibold text-[#151A1C]">
                                                                {project.name}
                                                            </p>
                                                            <p className="text-[11px] text-slate-400">
                                                                {project.client_name} · PIC:{' '}
                                                                {project.owner_name}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-600">
                                                            {project.location || '—'}
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold',
                                                                    badge.className,
                                                                )}
                                                            >
                                                                <span
                                                                    className={cn(
                                                                        'h-1.5 w-1.5 rounded-full',
                                                                        badge.dot,
                                                                    )}
                                                                />
                                                                {badge.label}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <div className="flex w-36 items-center gap-2">
                                                                <SegmentedMiniBar
                                                                    percent={
                                                                        project.progress_percent
                                                                    }
                                                                    totalTicks={14}
                                                                />
                                                                <span className="font-mono font-semibold text-slate-700">
                                                                    {project.progress_percent}%
                                                                </span>
                                                            </div>
                                                        </td>
                                                        {canViewFinancials && (
                                                            <td className="px-4 py-3.5 text-right font-mono font-semibold text-[#151A1C]">
                                                                {formatCompactRupiah(
                                                                    project.estimated_budget ?? 0,
                                                                )}
                                                            </td>
                                                        )}
                                                        <td className="px-5 py-3.5 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    router.visit(
                                                                        route(
                                                                            'projects.field.show',
                                                                            project.id,
                                                                        ),
                                                                    )
                                                                }
                                                                className="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-[#244C8C] hover:text-white"
                                                            >
                                                                Buka Detail
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {(activeTab === 'materials' ||
                    activeTab === 'workers' ||
                    activeTab === 'cashflow' ||
                    activeTab === 'equipment') && (
                    <ModulePreviewPanel
                        tab={activeTab}
                        onBack={() => setActiveTab('dashboard')}
                    />
                )}
            </ConstructionShell>
        </>
    );
}

function ModulePreviewPanel({
    tab,
    onBack,
}: {
    tab: 'materials' | 'workers' | 'cashflow' | 'equipment';
    onBack: () => void;
}) {
    const config: Record<
        typeof tab,
        {
            title: string;
            subtitle: string;
            badge: string;
            icon: typeof CheckSquare;
            features: string[];
        }
    > = {
        materials: {
            title: 'Belanja Material & Kontrol Biaya',
            subtitle:
                'Catat belanja material per proyek lengkap dengan foto nota/bon dan status pembayaran Lunas atau Tempo (Hutang Supplier).',
            badge: 'Siap Dibangun · Fase 1',
            icon: CheckSquare,
            features: [
                'Input item belanja material, qty, satuan, supplier & upload foto nota',
                'Status Lunas otomatis memotong Kas Proyek; Status Tempo otomatis masuk Hutang Supplier',
                'Pantau % Serapan Anggaran Material terhadap RAP proyek secara real-time',
            ],
        },
        workers: {
            title: 'Manajemen Tukang, Absensi & Upah Mingguan',
            subtitle:
                'Database mandor & tukang (harian / borongan), absensi harian per proyek, kasbon, hingga rekap upah mingguan otomatis.',
            badge: 'Siap Dibangun · Fase 1',
            icon: Users,
            features: [
                'Master tukang terpisah dari staf studio (tarif harian / borongan + keahlian)',
                'Absensi cepat per proyek (Hadir penuh, 1/2 hari, lembur tukang) + catatan kasbon',
                'Generate Rekap Upah Mingguan 1-klik; saat ditandai Dibayar langsung masuk Biaya Upah & Kas Proyek',
            ],
        },
        cashflow: {
            title: 'Kas Proyek, Termin Klien & Laba-Rugi',
            subtitle:
                'Prinsip Holsite "Catat Sekali, Untung Rugi Langsung Kebaca" — pantau termin masuk, retensi, arus kas, dan margin bersih per proyek.',
            badge: 'Siap Dibangun · Fase 1',
            icon: BarChart2,
            features: [
                'Jadwal Termin pembayaran klien (DP, Termin 1–N, dan Dana Retensi terpisah)',
                'Arus Kas Proyek real-time (Termin Masuk − Belanja Material Lunas − Upah Tukang − Operasional)',
                'Laporan Laba-Rugi & Margin (%) per proyek otomatis tanpa rekap manual di Excel',
            ],
        },
        equipment: {
            title: 'Sewa Alat, Inventaris & Hutang-Piutang',
            subtitle:
                'Pantau sewa alat berat/scaffolding, perpindahan inventaris alat milik studio antar proyek, serta aging hutang & piutang.',
            badge: 'Roadmap · Fase 2',
            icon: Zap,
            features: [
                'Pencatatan sewa alat (vendor, tarif harian/bulanan, pengingat jatuh tempo pengembalian)',
                'Tracking inventaris alat milik sendiri sedang dipakai di proyek mana',
                'Laporan Aging Hutang Supplier, Aging Piutang Klien, dan Neraca Perusahaan',
            ],
        },
    };

    const item = config[tab];
    const Icon = item.icon;

    return (
        <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8EFFA] px-3 py-1 text-[11px] font-semibold text-[#1D3E73]">
                        <Sparkles className="h-3 w-3 text-[#C97A1A]" />
                        {item.badge}
                    </span>
                    <h1 className="mt-2 text-2xl font-medium tracking-tight text-[#0F172A]">
                        {item.title}
                    </h1>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
                        {item.subtitle}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                >
                    Kembali ke Dashboard
                </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="rounded-[22px] border border-slate-200/70 bg-white p-6 shadow-sm lg:col-span-2">
                    <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E8EFFA] text-[#244C8C]">
                            <Icon strokeWidth={1.65} className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-sm font-semibold text-[#0F172A]">
                                Cakupan Fitur &amp; Alur Otomatis
                            </h2>
                            <p className="text-xs text-slate-400">
                                Pratinjau struktur modul — siap dilanjutkan ke pembuatan database &amp; form input Fase 1
                            </p>
                        </div>
                    </div>

                    <ul className="mt-5 flex flex-col gap-3">
                        {item.features.map((feat) => (
                            <li
                                key={feat}
                                className="flex items-start gap-2.5 rounded-2xl bg-[#F5F7FA] p-3.5 text-xs leading-relaxed text-slate-700 ring-1 ring-slate-100"
                            >
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C97A1A]" />
                                <span>{feat}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="flex flex-col justify-between rounded-[22px] bg-gradient-to-br from-[#0C1426] via-[#132342] to-[#1E3A6D] p-6 text-white shadow-sm">
                    <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10.5px] font-semibold text-amber-300">
                            <Building2 className="h-3 w-3" />
                            Terintegrasi dengan RIM Studio
                        </span>
                        <h3 className="mt-3 text-base font-medium">
                            1 Login · 1 Database Proyek
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300/85">
                            Seluruh proyek lapangan, tim Site Supervisor, dan absensi Site Visit langsung tersambung ke modul ini tanpa perlu login ulang.
                        </p>
                    </div>

                    <div className="mt-6 flex flex-col gap-2">
                        <button
                            type="button"
                            onClick={() => router.visit(route('attendance.index'))}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-white text-xs font-semibold text-[#0F1D36] transition hover:bg-amber-50"
                        >
                            <Clock className="h-3.5 w-3.5 text-[#C97A1A]" />
                            Buka Presensi / Site Visit
                        </button>
                        <button
                            type="button"
                            onClick={() => router.visit(route('dashboard'))}
                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 text-xs font-medium text-white transition hover:bg-white/20"
                        >
                            Kembali ke RIM Studio
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
