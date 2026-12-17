import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Building2,
    CheckCircle2,
    CheckSquare,
    ChevronRight,
    ClipboardCheck,
    Clock,
    Fingerprint,
    FolderKanban,
    Hourglass,
    MapPin,
    Scale,
    Settings,
    User,
    Wallet,
} from 'lucide-react';
import { isSuperAdminRole } from '@/lib/studio-data';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { type DailyTaskItem } from './daily-focus-widget';
import { type MonthlyHourBalanceData } from './employee-status-widget';
import { type ProjectProgressBarItem } from './studio-productivity-chart';

export type WeeklyDaySeriesItem = {
    day_label: string;
    full_label?: string;
    date: string;
    is_today: boolean;
    hours: number;
    present_count: number;
};

export type TeamShowcaseItem = {
    id: number;
    name: string;
    first_name: string;
    position: string;
    department: string;
    portrait_url?: string | null;
    has_cutout: boolean;
    is_present_today: boolean;
};

export type DashboardBentoData = {
    tenure_label: string;
    office_present_count: number;
    wfh_count: number;
    site_visit_count: number;
    team_avg_weekly_hours: number;
    weekly_daily_series: WeeklyDaySeriesItem[];
    recent_daily_series?: WeeklyDaySeriesItem[];
    project_distribution: {
        total: number;
        planning: number;
        field: number;
        survey: number;
    };
    team_showcase: TeamShowcaseItem[];
};

type LiveMetricsShape = {
    present_count: number;
    total_employees: number;
    site_visit_count: number;
    active_projects_count: number;
    survey_projects_count?: number;
    urgent_projects_count: number;
    my_active_projects_count?: number;
    my_week_work_hours?: number;
    my_overtime_hours?: number;
    my_month_attendance_days?: number;
};

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
        return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
}

function formatMinutesCompact(totalMinutes: number): string {
    const abs = Math.max(0, Math.round(Math.abs(totalMinutes)));
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}j`;
    return `${h}j ${m}m`;
}

function scrollToAttendanceCard(): void {
    const el = document.getElementById('attendance-card');
    if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
}

/**
 * Hero Portrait Card (Top-Left Bento) — displays the logged-in user's studio cutout portrait,
 * live status pill, frosted glass nameplate, and 2 circular quick-action icon buttons.
 */
export function UserPortraitCard() {
    const { auth } = usePage<PageProps>().props;

    const user = auth?.user;
    const isSuperAdmin = isSuperAdminRole(user?.role);
    const isFreelancer = Boolean(auth?.isFreelancer);
    const portraitUrl = auth?.portraitUrl || user?.photo_url || null;
    const hasCutout = Boolean(auth?.hasStudioCutout);

    const displayName = user?.name || 'Tim RIM';
    const positionLabel =
        user?.employee?.position ||
        (isSuperAdmin ? 'Founder · Principal' : 'Tim Studio RIM');
    const departmentLabel = user?.employee?.department || (isSuperAdmin ? 'Founder' : 'Perencanaan');
    const isFieldWorker = auth?.workType === 'lapangan';

    const editorialHeading = isSuperAdmin
        ? 'FOUNDER'
        : departmentLabel.toUpperCase();
    const editorialTags = isSuperAdmin
        ? ['#arsitektur', '#kontraktor']
        : isFieldWorker
        ? ['#konstruksi', '#lapangan']
        : departmentLabel.toLowerCase().includes('admin')
        ? ['#administrasi', '#operasional']
        : departmentLabel.toLowerCase().includes('marketing')
        ? ['#digital_marketing', '#rim_studio']
        : ['#arsitektur', '#perencanaan'];

    return (
        <section
            aria-label="Profil pengguna"
            className="group relative flex h-full min-h-[272px] flex-col justify-between overflow-hidden rounded-[24px] bg-gradient-to-b from-[#F4F8F8] via-[#B6D1D2] to-[#275153] shadow-sm ring-1 ring-[#46797B]/20"
        >
            {/* Architectural diagonal light planes tuned to RIM Studio Petrol-Teal palette */}
            <svg
                aria-hidden="true"
                viewBox="0 0 300 340"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
            >
                <polygon points="150,0 300,0 300,255" fill="#FFFFFF" fillOpacity="0.26" />
                <polygon points="0,215 300,105 300,340 0,340" fill="#132327" fillOpacity="0.28" />
                <line x1="150" y1="0" x2="300" y2="255" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="1" />
                <line x1="0" y1="215" x2="300" y2="105" stroke="#FFFFFF" strokeOpacity="0.16" strokeWidth="1" />
            </svg>

            {/* Top-Left Editorial Role & Hashtags */}
            <div className="relative z-10 px-4 pt-3.5 leading-tight">
                <p className="text-[11px] font-bold tracking-[0.12em] text-[#151A1C] uppercase">
                    {editorialHeading}
                </p>
                <div className="mt-1 flex flex-col text-[10.5px] leading-[1.35] font-medium text-[#3B5E60]">
                    {editorialTags.map((tag) => (
                        <span key={tag}>{tag}</span>
                    ))}
                </div>
            </div>

            {/* Cutout or regular portrait image — GPU-accelerated silky smooth grayscale->color & subtle zoom */}
            {portraitUrl ? (
                <img
                    src={portraitUrl}
                    alt={displayName}
                    className={cn(
                        'pointer-events-none absolute inset-x-0 bottom-0 mx-auto origin-bottom transition-[filter,transform] duration-700 ease-out will-change-[filter,transform] select-none',
                        hasCutout
                            ? 'h-[108%] w-full object-contain object-bottom grayscale group-hover:scale-[1.03] group-hover:grayscale-0'
                            : 'h-full w-full object-cover object-top grayscale group-hover:scale-[1.03] group-hover:grayscale-0',
                    )}
                />
            ) : (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center pt-6 pb-12">
                    <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-white/80 bg-[#46797B] text-2xl font-semibold text-white shadow-md">
                        {getInitials(displayName)}
                    </div>
                </div>
            )}

            {/* Soft airy frosted glass bottom overlay matching reference (translucent misty glass, not heavy black) */}
            <div className="relative z-10 mt-auto flex items-center justify-between gap-2 rounded-t-[18px] border-t border-white/45 bg-gradient-to-b from-white/30 via-[#4B6B6D]/30 to-[#2B4E50]/35 px-3.5 py-2.5 text-white backdrop-blur-md">
                <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-[13px] font-semibold tracking-tight text-white drop-shadow-sm">
                        {displayName}
                    </p>
                    <p className="mt-0.5 truncate text-[10.5px] text-white/90 drop-shadow-sm">
                        {positionLabel}
                    </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                    <Link
                        href={route('my-profile.index')}
                        title="Profil Saya"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#151A1C] shadow-sm transition hover:bg-[#EAF2F3]"
                    >
                        <User strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    {isSuperAdmin ? (
                        <Link
                            href={route('settings.index')}
                            title="Pengaturan Studio"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#151A1C] text-white shadow-sm transition hover:bg-[#46797B]"
                        >
                            <Settings strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                    ) : !isFreelancer ? (
                        <button
                            type="button"
                            onClick={scrollToAttendanceCard}
                            title="Presensi Hari Ini"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#151A1C] text-white shadow-sm transition hover:bg-[#46797B]"
                        >
                            <Fingerprint strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                    ) : (
                        <Link
                            href={route('projects.index')}
                            title="Proyek Saya"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#151A1C] text-white shadow-sm transition hover:bg-[#46797B]"
                        >
                            <ArrowUpRight strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                    )}
                </div>
            </div>
        </section>
    );
}

type DotColumnItem = {
    key: string;
    label: string;
    detailTitle: string;
    detailSub: string;
    value: number;
    isHighlighted?: boolean;
};

/**
 * Interactive Progressive Dot-Matrix Visualizer:
 * Always renders a clean full 5-row architectural grid (no blank vertical void),
 * supports hover & click inspection per column with a live readout bar above.
 */
function InteractiveDotMatrix({
    items,
    maxValue,
    lowLabel,
    highLabel,
}: {
    items: DotColumnItem[];
    maxValue: number;
    lowLabel: string;
    highLabel: string;
}) {
    const rows = 5;
    const safeMax = Math.max(1, maxValue);
    const defaultActiveIdx = Math.max(
        0,
        items.findIndex((i) => i.isHighlighted) >= 0
            ? items.findIndex((i) => i.isHighlighted)
            : items.length - 1,
    );
    const [activeIdx, setActiveIdx] = useState<number>(defaultActiveIdx);
    const safeActiveIdx = Math.min(activeIdx, Math.max(0, items.length - 1));
    const activeItem = items[safeActiveIdx] ?? null;

    return (
        <div className="mt-2.5 flex flex-col gap-2">
            {/* Compact Interactive Live Readout Strip */}
            {activeItem && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F3F8F8] px-3 py-1.5 text-[11px] ring-1 ring-[#46797B]/10">
                    <span className="min-w-0 truncate font-semibold text-[#151A1C]">
                        {activeItem.detailTitle}
                    </span>
                    <span className="shrink-0 font-mono text-[10.5px] font-semibold whitespace-nowrap text-[#46797B] tabular-nums">
                        {activeItem.detailSub}
                    </span>
                </div>
            )}

            {/* Full 5-Row Interactive Dot Grid */}
            <div className="flex items-end justify-between gap-1">
                {items.map((col, idx) => {
                    const isSelected = idx === safeActiveIdx;
                    const ratio = Math.min(1, Math.max(0, col.value) / safeMax);
                    const filledDots =
                        col.value <= 0
                            ? 0
                            : Math.max(1, Math.min(rows, Math.round(ratio * rows)));

                    return (
                        <button
                            key={col.key}
                            type="button"
                            onMouseEnter={() => setActiveIdx(idx)}
                            onFocus={() => setActiveIdx(idx)}
                            onClick={() => setActiveIdx(idx)}
                            aria-label={`${col.detailTitle}: ${col.detailSub}`}
                            className={cn(
                                'group flex flex-1 flex-col-reverse items-center gap-1 rounded-lg py-1 transition-colors outline-none',
                                isSelected ? 'bg-[#EAF2F3]' : 'hover:bg-[#F3F8F8]',
                            )}
                        >
                            {Array.from({ length: rows }).map((_, dotIdx) => {
                                const isFilled = dotIdx < filledDots;
                                const dotColor = !isFilled
                                    ? isSelected
                                        ? 'bg-[#D3E3E4]'
                                        : 'bg-[#ECF2F2]'
                                    : isSelected
                                    ? dotIdx === filledDots - 1
                                        ? 'bg-[#131C20] scale-110'
                                        : 'bg-[#2C585A]'
                                    : dotIdx >= 3
                                    ? 'bg-[#24494B]'
                                    : dotIdx >= 2
                                    ? 'bg-[#46797B]'
                                    : dotIdx >= 1
                                    ? 'bg-[#74A7A9]'
                                    : 'bg-[#AED0D2]';

                                return (
                                    <span
                                        key={dotIdx}
                                        className={cn(
                                            'h-2 w-2 rounded-full transition-all duration-200',
                                            dotColor,
                                        )}
                                    />
                                );
                            })}
                        </button>
                    );
                })}
            </div>

            {/* Clean Minimal Scale Legend */}
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-slate-400">
                <span>{lowLabel}</span>
                <span className="flex items-center gap-1" aria-hidden="true">
                    <span className="h-2 w-2 rounded-[3px] bg-[#ECF2F2]" />
                    <span className="h-2 w-2 rounded-[3px] bg-[#9EC2C4]" />
                    <span className="h-2 w-2 rounded-[3px] bg-[#46797B]" />
                    <span className="h-2 w-2 rounded-[3px] bg-[#131C20]" />
                </span>
                <span>{highLabel}</span>
            </div>
        </div>
    );
}

/**
 * Top-Center Wide Split Card for Super Admin:
 * Optimized for 13"-14" laptop widths (MacBook Air/Pro) as well as wide desktops:
 * - Single-line header (Hourglass + Big Metric + Mode Switch)
 * - Single-line concise interactive chips (no wrapping onto 2-3 lines)
 * - Compact fixed-width right 2-tone Petrol gradient split frame matching UserPortraitCard height.
 */
export function StudioPulseBentoCard() {
    const {
        metrics,
        bentoData,
        sidebarBadges,
        projectProgressChart = [],
    } = usePage<
        PageProps & {
            metrics?: LiveMetricsShape;
            bentoData?: DashboardBentoData;
            projectProgressChart?: ProjectProgressBarItem[];
        }
    >().props;

    const totalEmp = metrics?.total_employees ?? 0;
    const officeCount = bentoData?.office_present_count ?? metrics?.present_count ?? 0;
    const remoteCount =
        (bentoData?.site_visit_count ?? metrics?.site_visit_count ?? 0) +
        (bentoData?.wfh_count ?? 0);
    const totalActiveToday = officeCount + remoteCount;

    const activeBase = Math.max(1, totalActiveToday);
    const officeShare = totalActiveToday > 0 ? Math.round((officeCount / activeBase) * 100) : 0;
    const remoteShare = totalActiveToday > 0 ? 100 - officeShare : 0;

    const avgHours = bentoData?.team_avg_weekly_hours ?? 0;
    const approvalsCount = sidebarBadges?.approvals ?? 0;
    const activeProjectsCount = metrics?.active_projects_count ?? 0;
    const urgentCount = metrics?.urgent_projects_count ?? 0;

    const series =
        bentoData?.recent_daily_series && bentoData.recent_daily_series.length > 0
            ? bentoData.recent_daily_series
            : (bentoData?.weekly_daily_series ?? []);

    const hasAttendanceActivity = series.some((s) => s.present_count > 0);
    const [matrixTab, setMatrixTab] = useState<'attendance' | 'projects'>(
        hasAttendanceActivity || projectProgressChart.length === 0 ? 'attendance' : 'projects',
    );

    const attendanceColumns: DotColumnItem[] = series.map((s) => ({
        key: s.date,
        label: s.day_label,
        detailTitle: s.is_today
            ? `Hari Ini · ${s.full_label || s.day_label}`
            : s.full_label || s.day_label,
        detailSub:
            s.present_count > 0
                ? `${s.present_count}/${totalEmp} hadir · ${String(s.hours).replace('.', ',')}j`
                : `0/${totalEmp} hadir`,
        value: s.present_count,
        isHighlighted: s.is_today,
    }));

    const projectColumns: DotColumnItem[] = projectProgressChart.slice(0, 14).map((p, idx) => ({
        key: String(p.id),
        label: p.short_label,
        detailTitle: `${p.name} (${p.phase})`,
        detailSub:
            p.days_left !== null
                ? `${p.progress_percent}% · ${p.days_left < 0 ? `Lewat ${Math.abs(p.days_left)}h` : `H-${p.days_left}`}`
                : `${p.progress_percent}%`,
        value: p.progress_percent,
        isHighlighted: idx === 0,
    }));

    const avgProjectProgress =
        projectProgressChart.length > 0
            ? Math.round(
                  projectProgressChart.reduce((acc, p) => acc + p.progress_percent, 0) /
                      projectProgressChart.length,
              )
            : 0;

    return (
        <section
            aria-label="Ringkasan kehadiran dan proyek studio"
            className="flex h-full flex-col justify-between rounded-[24px] border border-[#46797B]/15 bg-gradient-to-br from-white via-white to-[#F2F7F7] p-4 shadow-sm sm:p-5"
        >
            <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_172px] lg:grid-cols-[minmax(0,1fr)_184px]">
                {/* Left Column: Clean 1-row Header + 1-row Chips + Compact Dot Matrix */}
                <div className="flex min-w-0 flex-col justify-between">
                    <div className="flex flex-col gap-2.5">
                        {/* Row 1: Icon + Headline Metric (left) & Mode Switcher (right) — always single line */}
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#131C20] via-[#1E3B42] to-[#46797B] text-white shadow-sm ring-2 ring-[#EAF2F3]">
                                    <Hourglass strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <div className="min-w-0 leading-tight">
                                    <p className="text-[24px] leading-none font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                        {matrixTab === 'projects'
                                            ? `${avgProjectProgress}%`
                                            : avgHours > 0
                                            ? `${String(avgHours).replace('.', ',')}j`
                                            : `${totalActiveToday}/${totalEmp}`}
                                    </p>
                                    <p className="mt-0.5 truncate text-[10.5px] font-medium text-slate-400">
                                        {matrixTab === 'projects'
                                            ? 'Rata-rata progres'
                                            : avgHours > 0
                                            ? 'Rata-rata jam / minggu'
                                            : 'Hadir hari ini'}
                                    </p>
                                </div>
                            </div>

                            {projectProgressChart.length > 0 && (
                                <div
                                    role="tablist"
                                    aria-label="Mode matriks ringkasan"
                                    className="inline-flex shrink-0 rounded-full border border-slate-200/80 bg-[#F4F7F7] p-0.5"
                                >
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={matrixTab === 'attendance'}
                                        onClick={() => setMatrixTab('attendance')}
                                        className={cn(
                                            'rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors',
                                            matrixTab === 'attendance'
                                                ? 'bg-[#162328] text-white shadow-sm'
                                                : 'text-slate-500 hover:text-[#151A1C]',
                                        )}
                                    >
                                        Hadir
                                    </button>
                                    <button
                                        type="button"
                                        role="tab"
                                        aria-selected={matrixTab === 'projects'}
                                        onClick={() => setMatrixTab('projects')}
                                        className={cn(
                                            'rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors',
                                            matrixTab === 'projects'
                                                ? 'bg-[#162328] text-white shadow-sm'
                                                : 'text-slate-500 hover:text-[#151A1C]',
                                        )}
                                    >
                                        Proyek
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Row 2: 3 Concise Non-Wrapping Interactive Chips */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                                href={route('projects.index')}
                                className="inline-flex items-center gap-1 rounded-full bg-[#EAF2F3] px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-[#24494B] transition hover:bg-[#46797B] hover:text-white"
                            >
                                <FolderKanban strokeWidth={1.7} className="h-3 w-3 shrink-0" />
                                {activeProjectsCount} Proyek
                            </Link>
                            <Link
                                href={route('projects.index')}
                                className={cn(
                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap transition',
                                    urgentCount > 0
                                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 hover:bg-rose-600 hover:text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                )}
                            >
                                <AlertTriangle strokeWidth={1.7} className="h-3 w-3 shrink-0" />
                                {urgentCount} DL &lt;7h
                            </Link>
                            <Link
                                href={route('attendance.approvals')}
                                className={cn(
                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap transition',
                                    approvalsCount > 0
                                        ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 hover:bg-amber-600 hover:text-white'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                )}
                            >
                                <ClipboardCheck strokeWidth={1.7} className="h-3 w-3 shrink-0" />
                                {approvalsCount} ACC
                            </Link>
                        </div>
                    </div>

                    {matrixTab === 'projects' && projectColumns.length > 0 ? (
                        <InteractiveDotMatrix
                            key="projects-matrix"
                            items={projectColumns}
                            maxValue={100}
                            lowLabel="0%"
                            highLabel="100%"
                        />
                    ) : (
                        <InteractiveDotMatrix
                            key="attendance-matrix"
                            items={attendanceColumns}
                            maxValue={Math.max(1, totalEmp)}
                            lowLabel="0 Org"
                            highLabel={`${totalEmp} Org`}
                        />
                    )}
                </div>

                {/* Right Column: Sleek Fixed-Width 2-Tone RIM Petrol Gradient Split Frame */}
                <div className="relative flex h-full flex-col overflow-hidden rounded-[20px] bg-gradient-to-br from-[#131C20] via-[#1B353C] to-[#3D6E70] p-1 shadow-md">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-[#8EC2C4]/20 blur-2xl"
                    />

                    {/* Top Gradient Petrol Half */}
                    <Link
                        href={route('attendance.monitoring')}
                        className="group relative z-10 flex flex-1 flex-col justify-between rounded-[16px] px-3 py-2.5 text-white transition hover:bg-white/5"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#1C3B40] shadow-sm">
                                <Building2 strokeWidth={1.8} className="h-3 w-3" aria-hidden="true" />
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#D6EEEE] tabular-nums">
                                {officeCount} org
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#1C3B40] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                                    <ArrowUpRight strokeWidth={2.2} className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                            </span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-1.5">
                            <span className="text-[24px] leading-none font-semibold tracking-tight tabular-nums">
                                {officeShare}%
                            </span>
                            <span className="text-right text-[10px] leading-tight text-[#C7E2E4]">
                                Hadir
                                <br />
                                Kantor
                            </span>
                        </div>
                    </Link>

                    {/* Bottom Nested Crisp White Card */}
                    <Link
                        href={route('attendance.monitoring')}
                        className="group relative z-10 flex flex-1 flex-col justify-between rounded-[16px] bg-gradient-to-b from-white to-[#F4F8F8] px-3 py-2.5 text-[#151A1C] shadow-sm transition hover:to-[#EAF2F3]"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#162328] to-[#46797B] text-white shadow-sm">
                                <MapPin strokeWidth={1.8} className="h-3 w-3" aria-hidden="true" />
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#46797B] tabular-nums">
                                {remoteCount} org
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                                    <ArrowUpRight strokeWidth={2.2} className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                            </span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-1.5">
                            <span className="text-[24px] leading-none font-semibold tracking-tight tabular-nums">
                                {remoteShare}%
                            </span>
                            <span className="text-right text-[10px] leading-tight text-slate-500">
                                Site Visit
                                <br />
                                &amp; WFH
                            </span>
                        </div>
                    </Link>
                </div>
            </div>
        </section>
    );
}

/**
 * Top-Center Wide Split Card for Admin Biasa & Karyawan:
 * Optimized for 13"-14" laptop widths with clean single-line header & chips.
 */
export function PersonalPulseBentoCard() {
    const {
        auth,
        metrics,
        bentoData,
        todayDailyTasks = [],
        monthlyHourBalance,
    } = usePage<
        PageProps & {
            metrics?: LiveMetricsShape;
            bentoData?: DashboardBentoData;
            todayDailyTasks?: DailyTaskItem[];
            monthlyHourBalance?: MonthlyHourBalanceData;
        }
    >().props;

    const isFieldWorker = auth?.workType === 'lapangan';
    const dailyTarget = auth?.targetWorkHours ?? (isFieldWorker ? 8 : 9);
    const weeklyTarget = isFieldWorker ? 46 : dailyTarget * 5;
    const weekHours = metrics?.my_week_work_hours ?? 0;
    const weekPct = Math.min(100, Math.round((weekHours / Math.max(1, weeklyTarget)) * 100));

    const totalTasks = todayDailyTasks.length;
    const doneTasks = todayDailyTasks.filter((t) => t.status === 'done').length;
    const todoPct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

    const netShortage = monthlyHourBalance?.net_shortage_minutes ?? 0;
    const netSurplus = monthlyHourBalance?.net_surplus_minutes ?? 0;
    const balanceValue =
        netShortage > 0
            ? `-${formatMinutesCompact(netShortage)}`
            : netSurplus > 0
            ? `+${formatMinutesCompact(netSurplus)}`
            : '0m';

    const series =
        bentoData?.recent_daily_series && bentoData.recent_daily_series.length > 0
            ? bentoData.recent_daily_series
            : (bentoData?.weekly_daily_series ?? []);

    const hourColumns: DotColumnItem[] = series.map((s) => ({
        key: s.date,
        label: s.day_label,
        detailTitle: s.is_today
            ? `Hari Ini · ${s.full_label || s.day_label}`
            : s.full_label || s.day_label,
        detailSub:
            s.hours > 0
                ? `${String(s.hours).replace('.', ',')} jam dari ${dailyTarget}j`
                : 'Belum tercatat',
        value: s.hours,
        isHighlighted: s.is_today,
    }));

    return (
        <section
            aria-label="Ringkasan jam kerja dan target pribadi"
            className="flex h-full flex-col justify-between rounded-[24px] border border-[#46797B]/15 bg-gradient-to-br from-white via-white to-[#F2F7F7] p-4 shadow-sm sm:p-5"
        >
            <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_172px] lg:grid-cols-[minmax(0,1fr)_184px]">
                {/* Left Column */}
                <div className="flex min-w-0 flex-col justify-between">
                    <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#131C20] via-[#1E3B42] to-[#46797B] text-white shadow-sm ring-2 ring-[#EAF2F3]">
                                    <Hourglass strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
                                </span>
                                <div className="min-w-0 leading-tight">
                                    <p className="text-[24px] leading-none font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                        {String(weekHours).replace('.', ',')}
                                        <span className="ml-0.5 text-sm font-medium text-slate-400">j</span>
                                    </p>
                                    <p className="mt-0.5 truncate text-[10.5px] font-medium text-slate-400">
                                        Target {weeklyTarget}j / minggu
                                    </p>
                                </div>
                            </div>
                            <span className="inline-flex shrink-0 items-center rounded-full bg-[#EAF2F3] px-2.5 py-1 text-[10.5px] font-semibold text-[#24494B] tabular-nums">
                                {weekPct}%
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                                href={route('attendance.index')}
                                className="inline-flex items-center gap-1 rounded-full bg-[#EAF2F3] px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-[#24494B] transition hover:bg-[#46797B] hover:text-white"
                            >
                                <CheckCircle2 strokeWidth={1.7} className="h-3 w-3 shrink-0" />
                                {metrics?.my_month_attendance_days ?? 0} Hr
                            </Link>
                            <Link
                                href={route('attendance.index')}
                                className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-amber-800 ring-1 ring-amber-200/70 transition hover:bg-amber-600 hover:text-white"
                            >
                                <Clock strokeWidth={1.7} className="h-3 w-3 shrink-0" />
                                {String(metrics?.my_overtime_hours ?? 0).replace('.', ',')}j Lembur
                            </Link>
                            <Link
                                href={route(isFieldWorker ? 'projects.field' : 'projects.index')}
                                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold whitespace-nowrap text-slate-600 transition hover:bg-[#162328] hover:text-white"
                            >
                                <FolderKanban strokeWidth={1.7} className="h-3 w-3 shrink-0" />
                                {metrics?.my_active_projects_count ?? 0} Proyek
                            </Link>
                        </div>
                    </div>

                    <InteractiveDotMatrix
                        items={hourColumns}
                        maxValue={dailyTarget}
                        lowLabel="0 Jam"
                        highLabel={`${dailyTarget} Jam`}
                    />
                </div>

                {/* Right Column: Sleek Fixed-Width 2-Tone RIM Petrol Gradient Split Frame */}
                <div className="relative flex h-full flex-col overflow-hidden rounded-[20px] bg-gradient-to-br from-[#131C20] via-[#1B353C] to-[#3D6E70] p-1 shadow-md">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-[#8EC2C4]/20 blur-2xl"
                    />

                    {/* Top Gradient Petrol Half: Fokus Kerja Hari Ini */}
                    <Link
                        href={route('daily-tasks.index')}
                        className="group relative z-10 flex flex-1 flex-col justify-between rounded-[16px] px-3 py-2.5 text-white transition hover:bg-white/5"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#1C3B40] shadow-sm">
                                <CheckSquare strokeWidth={1.8} className="h-3 w-3" aria-hidden="true" />
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#D6EEEE] tabular-nums">
                                {doneTasks}/{totalTasks}
                                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#1C3B40] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                                    <ArrowUpRight strokeWidth={2.2} className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                            </span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-1.5">
                            <span className="text-[24px] leading-none font-semibold tracking-tight tabular-nums">
                                {todoPct}%
                            </span>
                            <span className="text-right text-[10px] leading-tight text-[#C7E2E4]">
                                Fokus
                                <br />
                                Hari Ini
                            </span>
                        </div>
                    </Link>

                    {/* Bottom Nested Crisp White Card: Saldo Jam Bulan Ini */}
                    <Link
                        href={route('attendance.index')}
                        className="group relative z-10 flex flex-1 flex-col justify-between rounded-[16px] bg-gradient-to-b from-white to-[#F4F8F8] px-3 py-2.5 text-[#151A1C] shadow-sm transition hover:to-[#EAF2F3]"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span
                                className={cn(
                                    'flex h-6 w-6 items-center justify-center rounded-full shadow-sm',
                                    netShortage > 0
                                        ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white'
                                        : 'bg-gradient-to-br from-[#162328] to-[#46797B] text-white',
                                )}
                            >
                                <Scale strokeWidth={1.8} className="h-3 w-3" aria-hidden="true" />
                            </span>
                            <span
                                className={cn(
                                    'inline-flex items-center gap-1 text-[10.5px] font-semibold',
                                    netShortage > 0 ? 'text-amber-700' : 'text-[#46797B]',
                                )}
                            >
                                {netShortage > 0
                                    ? 'Ganti'
                                    : netSurplus > 0
                                    ? 'Surplus'
                                    : 'Aman'}
                                <span
                                    className={cn(
                                        'flex h-4 w-4 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
                                        netShortage > 0
                                            ? 'bg-amber-100 text-amber-700'
                                            : 'bg-[#EAF2F3] text-[#46797B]',
                                    )}
                                >
                                    <ArrowUpRight strokeWidth={2.2} className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                            </span>
                        </div>
                        <div className="mt-2 flex items-end justify-between gap-1.5">
                            <span
                                className={cn(
                                    'font-mono text-[22px] leading-none font-semibold tracking-tight tabular-nums',
                                    netShortage > 0 ? 'text-amber-800' : 'text-[#151A1C]',
                                )}
                            >
                                {balanceValue}
                            </span>
                            <span className="text-right text-[10px] leading-tight text-slate-500">
                                Saldo Jam
                                <br />
                                Bulan Ini
                            </span>
                        </div>
                    </Link>
                </div>
            </div>
        </section>
    );
}

/**
 * Bento Card 1 (Mid Row Left for Super Admin): Average Weekly Work Hours + Smooth SVG Sparkline.
 */
export function WeeklySparklineBentoCard() {
    const { bentoData, metrics } = usePage<
        PageProps & { bentoData?: DashboardBentoData; metrics?: LiveMetricsShape }
    >().props;

    const series = bentoData?.weekly_daily_series ?? [];
    const avgHours = bentoData?.team_avg_weekly_hours ?? 0;
    const urgentCount = metrics?.urgent_projects_count ?? 0;

    const maxH = Math.max(8, ...series.map((s) => s.hours));
    const width = 200;
    const height = 68;
    const padX = 10;
    const padY = 12;

    const points = series.map((item, idx) => {
        const x =
            series.length > 1
                ? padX + (idx / (series.length - 1)) * (width - padX * 2)
                : width / 2;
        const y = height - padY - (item.hours / maxH) * (height - padY * 2);
        return { x, y, ...item };
    });

    const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath =
        points.length > 1
            ? `M ${points[0].x},${height - padY} ` +
              points.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
              ` L ${points[points.length - 1].x},${height - padY} Z`
            : '';

    const todayPoint = points.find((p) => p.is_today) ?? points[points.length - 1] ?? null;

    return (
        <section
            aria-label="Rata-rata jam kerja tim"
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/70 bg-white p-5 shadow-sm"
        >
            <div>
                <p className="text-xs font-medium text-slate-400">Rata-rata jam kerja tim</p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                    <span className="text-[24px] leading-tight font-semibold tracking-tight text-[#151A1C] tabular-nums">
                        {String(avgHours).replace('.', ',')} jam
                    </span>
                    <span
                        className={cn(
                            'rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                            urgentCount > 0
                                ? 'bg-rose-50 text-rose-600'
                                : 'bg-[#EAF2F3] text-[#24494B]',
                        )}
                    >
                        {urgentCount > 0 ? `${urgentCount} DL <7h` : 'Deadline aman'}
                    </span>
                </div>
            </div>

            <div className="my-3">
                <svg
                    viewBox={`0 0 ${width} ${height}`}
                    className="h-[72px] w-full overflow-visible"
                    role="img"
                    aria-label="Grafik tren jam kerja mingguan"
                >
                    <defs>
                        <linearGradient id="rimSparkFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#46797B" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#46797B" stopOpacity="0" />
                        </linearGradient>
                    </defs>
                    {areaPath && <path d={areaPath} fill="url(#rimSparkFill)" />}
                    {polylinePoints && (
                        <polyline
                            fill="none"
                            stroke="#46797B"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={polylinePoints}
                        />
                    )}
                    {points.map((p) => (
                        <circle
                            key={p.date}
                            cx={p.x}
                            cy={p.y}
                            r={p.is_today ? 4.2 : 2.5}
                            fill={p.is_today ? '#162328' : '#FFFFFF'}
                            stroke={p.is_today ? '#FFFFFF' : '#46797B'}
                            strokeWidth={p.is_today ? 2 : 1.5}
                        />
                    ))}
                </svg>
                <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
                    {series.map((s) => (
                        <span
                            key={s.date}
                            className={cn(s.is_today && 'font-semibold text-[#151A1C]')}
                        >
                            {s.day_label}
                        </span>
                    ))}
                </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
                <span>Hari ini: {todayPoint ? `${todayPoint.hours} jam` : '0 jam'}</span>
                <Link
                    href={route('attendance.monitoring')}
                    className="font-semibold text-[#46797B] hover:underline"
                >
                    Rekap →
                </Link>
            </div>
        </section>
    );
}

/**
 * Bento Card 2 (Mid Row Center for Super Admin): Semi-Donut Arc Gauge for Project Distribution.
 */
export function ProjectDistributionGaugeCard() {
    const { bentoData } = usePage<PageProps & { bentoData?: DashboardBentoData }>().props;

    const dist = bentoData?.project_distribution ?? {
        total: 0,
        planning: 0,
        field: 0,
        survey: 0,
    };

    const total = dist.total;
    const safeTotal = Math.max(1, total);

    // Semi-circle path length for radius 64 (PI * r ~= 201.06)
    const r = 64;
    const halfCircumference = Math.PI * r;

    const segments = [
        { label: 'Perencanaan', count: dist.planning, color: '#46797B', dotClass: 'bg-[#46797B]' },
        { label: 'Lapangan', count: dist.field, color: '#162328', dotClass: 'bg-[#162328]' },
        { label: 'Survey Prospek', count: dist.survey, color: '#9CC7C9', dotClass: 'bg-[#9CC7C9]' },
    ];

    let cumulative = 0;

    return (
        <section
            aria-label="Sebaran proyek studio"
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/70 bg-white p-5 shadow-sm"
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-[11px] font-medium text-slate-400">Portofolio aktif</p>
                    <h2 className="text-sm font-semibold text-[#151A1C]">Sebaran Proyek</h2>
                </div>
                <Link
                    href={route('projects.index')}
                    title="Lihat semua proyek"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 text-slate-400 transition hover:bg-[#EAF2F3] hover:text-[#24494B]"
                >
                    <ChevronRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                </Link>
            </div>

            {/* Semi-Donut SVG Gauge */}
            <div className="relative mx-auto my-2 flex w-full max-w-[180px] flex-col items-center">
                <svg viewBox="0 0 160 92" className="h-[92px] w-[160px]" aria-hidden="true">
                    {/* Background arc track */}
                    <path
                        d="M 16 80 A 64 64 0 0 1 144 80"
                        fill="none"
                        stroke="#E6EFEF"
                        strokeWidth="16"
                        strokeLinecap="round"
                    />
                    {total > 0 &&
                        segments.map((seg) => {
                            if (seg.count <= 0) return null;
                            const segLen = (seg.count / safeTotal) * halfCircumference;
                            const dashArray = `${Math.max(4, segLen - 3)} ${halfCircumference}`;
                            const dashOffset = -cumulative;
                            cumulative += segLen;

                            return (
                                <path
                                    key={seg.label}
                                    d="M 16 80 A 64 64 0 0 1 144 80"
                                    fill="none"
                                    stroke={seg.color}
                                    strokeWidth="16"
                                    strokeDasharray={dashArray}
                                    strokeDashoffset={dashOffset}
                                />
                            );
                        })}
                </svg>
                <div className="pointer-events-none absolute bottom-1 text-center">
                    <p className="text-[26px] leading-none font-semibold tracking-tight text-[#151A1C] tabular-nums">
                        {total}
                    </p>
                    <p className="mt-0.5 text-[10.5px] font-medium text-slate-400">
                        Total proyek
                    </p>
                </div>
            </div>

            {/* Clean Legend */}
            <ul className="mt-1 flex flex-col gap-1.5 text-xs">
                {segments.map((seg) => (
                    <li key={seg.label} className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-slate-600">
                            <span className={cn('h-2 w-2 rounded-full', seg.dotClass)} />
                            {seg.label}
                        </span>
                        <span className="font-mono text-[11.5px] font-semibold text-[#151A1C] tabular-nums">
                            {seg.count} proyek
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/**
 * Bento Card 3 (Mid Row Right for Super Admin): Team Cutout Mini-Cards + Vertical Bar Strip.
 */
export function TeamShowcaseBentoCard() {
    const { bentoData, metrics } = usePage<
        PageProps & { bentoData?: DashboardBentoData; metrics?: LiveMetricsShape }
    >().props;

    const showcase = bentoData?.team_showcase ?? [];
    const featured = showcase.slice(0, 2);
    const totalEmp = metrics?.total_employees ?? showcase.length;
    const presentTotal = (metrics?.present_count ?? 0) + (metrics?.site_visit_count ?? 0);
    const remainingCount = Math.max(0, totalEmp - featured.length);
    const presentRatio = totalEmp > 0 ? Math.min(100, Math.round((presentTotal / totalEmp) * 100)) : 0;

    const totalBars = 14;
    const filledBars = Math.round((presentRatio / 100) * totalBars);

    return (
        <section
            aria-label="Tim studio aktif"
            className="flex flex-col justify-between rounded-[24px] border border-slate-200/70 bg-white p-5 shadow-sm"
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="text-[11px] font-medium text-slate-400">Personel RIM</p>
                    <h2 className="text-sm font-semibold text-[#151A1C]">Tim Studio Aktif</h2>
                </div>
                <Link
                    href={route('employees.index')}
                    title="Kelola data karyawan & portrait"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/80 text-slate-400 transition hover:bg-[#EAF2F3] hover:text-[#24494B]"
                >
                    <ChevronRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                </Link>
            </div>

            {/* Mini Portrait Cutout Tiles + Dark "View all" Tile */}
            <div className="my-3 grid grid-cols-3 gap-2">
                {featured.map((member) => (
                    <Link
                        key={member.id}
                        href={route('employees.index')}
                        title={`${member.name} — ${member.position}`}
                        className="group relative flex h-[88px] flex-col justify-end overflow-hidden rounded-2xl bg-gradient-to-b from-[#E5F0F1] to-[#CEDFE0] p-1.5 transition hover:ring-2 hover:ring-[#46797B]/40"
                    >
                        {member.portrait_url ? (
                            <img
                                src={member.portrait_url}
                                alt={member.name}
                                className={cn(
                                    'pointer-events-none absolute inset-x-0 bottom-0 mx-auto',
                                    member.has_cutout
                                        ? 'h-[92%] w-full object-contain object-bottom'
                                        : 'h-full w-full object-cover object-top',
                                )}
                            />
                        ) : (
                            <div className="m-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/80 text-xs font-semibold text-[#46797B]">
                                {getInitials(member.name)}
                            </div>
                        )}
                        <span
                            className={cn(
                                'absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-white',
                                member.is_present_today ? 'bg-emerald-500' : 'bg-slate-300',
                            )}
                        />
                        <span className="relative z-10 truncate rounded-md bg-white/80 px-1.5 py-0.5 text-center text-[9.5px] font-semibold text-[#151A1C] backdrop-blur-sm">
                            {member.first_name}
                        </span>
                    </Link>
                ))}

                <Link
                    href={route('employees.index')}
                    className="flex h-[88px] flex-col items-center justify-center gap-1 rounded-2xl bg-gradient-to-br from-[#162328] via-[#1C373D] to-[#2B585E] p-2 text-center text-white shadow-sm transition hover:opacity-95"
                >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold">
                        {remainingCount > 0 ? `+${remainingCount}` : 'All'}
                    </span>
                    <span className="text-[10px] leading-tight font-medium text-[#D6ECEE]">
                        Lihat
                        <br />
                        Semua
                    </span>
                </Link>
            </div>

            {/* Bottom vertical segmented bar strip (mirrors reference's bottom bar chart) */}
            <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-[#151A1C] tabular-nums">
                        {presentTotal} Hadir
                    </span>
                    <span className="text-slate-400 tabular-nums">{totalEmp} Total Tim</span>
                </div>
                <div className="flex items-end gap-1" aria-label={`Kehadiran tim ${presentRatio}%`}>
                    {Array.from({ length: totalBars }).map((_, idx) => (
                        <span
                            key={idx}
                            className={cn(
                                'h-5 flex-1 rounded-full transition-colors',
                                idx < filledBars ? 'bg-[#46797B]' : 'bg-[#E2ECEC]',
                            )}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}

/**
 * Bottom-Right Signature Dark Petrol Card (mirrors reference's dark summary card at bottom-right).
 */
export function DarkHighlightBentoCard({ mode }: { mode: 'studio' | 'personal' }) {
    const { auth, metrics, sidebarBadges } = usePage<
        PageProps & { metrics?: LiveMetricsShape }
    >().props;

    if (mode === 'studio') {
        const approvals = sidebarBadges?.approvals ?? 0;
        const urgent = metrics?.urgent_projects_count ?? 0;
        const siteVisits = metrics?.site_visit_count ?? 0;
        const totalEmp = metrics?.total_employees ?? 0;
        const presentTotal = (metrics?.present_count ?? 0) + siteVisits;
        const presentPct = totalEmp > 0 ? Math.min(100, Math.round((presentTotal / totalEmp) * 100)) : 0;

        return (
            <section
                aria-label="Ringkasan operasional cepat"
                className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#131C20] via-[#192F36] to-[#28545C] p-5 text-white shadow-md"
            >
                <div className="flex flex-col gap-2">
                    <Link
                        href={route('attendance.approvals')}
                        className="flex items-center justify-between rounded-full bg-[#46797B] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#538D90]"
                    >
                        <span>Pusat Approval</span>
                        <span className="font-mono tabular-nums">{approvals} pending</span>
                    </Link>

                    <div className="flex items-center justify-between rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#151A1C] shadow-sm">
                        <span>Deadline &lt; 7 Hari</span>
                        <span className="font-mono text-[#46797B] tabular-nums">
                            {urgent} proyek
                        </span>
                    </div>

                    <div className="flex items-center justify-between rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white">
                        <span className="text-slate-200">Site Visit Aktif</span>
                        <span className="font-mono font-semibold text-[#9CC7C9] tabular-nums">
                            {siteVisits} orang
                        </span>
                    </div>
                </div>

                <div className="mt-5 flex items-end justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                        <Link
                            href={route('attendance.approvals')}
                            title="Buka Pusat Approval"
                            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/20 transition hover:bg-white/25"
                        >
                            <ClipboardCheck strokeWidth={1.7} className="h-4 w-4" />
                            {approvals > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9.5px] font-bold text-white">
                                    {approvals}
                                </span>
                            )}
                        </Link>
                        <Link
                            href={route('payroll.index')}
                            title="Payroll Gaji"
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#46797B] text-white shadow-sm transition hover:bg-[#538D90]"
                        >
                            <Wallet strokeWidth={1.7} className="h-4 w-4" />
                        </Link>
                    </div>

                    <div className="text-right">
                        <p className="text-[10.5px] font-medium text-[#9CC7C9]">
                            Kehadiran Hari Ini
                        </p>
                        <p className="font-mono text-[26px] leading-none font-semibold tracking-tight tabular-nums">
                            {presentPct}%
                        </p>
                    </div>
                </div>
            </section>
        );
    }

    const isFieldWorker = auth?.workType === 'lapangan';
    const dailyTarget = auth?.targetWorkHours ?? (isFieldWorker ? 8 : 9);
    const weeklyTarget = isFieldWorker ? 46 : dailyTarget * 5;
    const weekHours = metrics?.my_week_work_hours ?? 0;
    const weekPct = Math.min(100, Math.round((weekHours / Math.max(1, weeklyTarget)) * 100));
    const overtimeHours = metrics?.my_overtime_hours ?? 0;
    const attendanceDays = metrics?.my_month_attendance_days ?? 0;
    const myProjects = metrics?.my_active_projects_count ?? 0;

    return (
        <section
            aria-label="Ringkasan personal bulan ini"
            className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#131C20] via-[#192F36] to-[#28545C] p-5 text-white shadow-md"
        >
            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between rounded-full bg-[#46797B] px-4 py-2 text-xs font-semibold text-white shadow-sm">
                    <span>Kehadiran Bulan Ini</span>
                    <span className="font-mono tabular-nums">{attendanceDays} hari</span>
                </div>

                <div className="flex items-center justify-between rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#151A1C] shadow-sm">
                    <span>Lembur Bulan Ini</span>
                    <span className="font-mono text-[#46797B] tabular-nums">
                        {String(overtimeHours).replace('.', ',')} jam
                    </span>
                </div>

                <div className="flex items-center justify-between rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white">
                    <span className="text-slate-200">Proyek Aktif</span>
                    <span className="font-mono font-semibold text-[#9CC7C9] tabular-nums">
                        {myProjects} proyek
                    </span>
                </div>
            </div>

            <div className="mt-5 flex items-end justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                    <Link
                        href={route('attendance.index')}
                        title="Presensi Saya"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/20 transition hover:bg-white/25"
                    >
                        <CheckCircle2 strokeWidth={1.7} className="h-4 w-4" />
                    </Link>
                    <Link
                        href={route('my-profile.index')}
                        title="Profil & Slip Gaji"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#46797B] text-white shadow-sm transition hover:bg-[#538D90]"
                    >
                        <Wallet strokeWidth={1.7} className="h-4 w-4" />
                    </Link>
                </div>

                <div className="text-right">
                    <p className="text-[10.5px] font-medium text-[#9CC7C9]">
                        Target Mingguan
                    </p>
                    <p className="font-mono text-[26px] leading-none font-semibold tracking-tight tabular-nums">
                        {weekPct}%
                    </p>
                </div>
            </div>
        </section>
    );
}
