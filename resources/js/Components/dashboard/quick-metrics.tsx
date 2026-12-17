import { usePage } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { isSuperAdminRole, type Role } from '@/lib/studio-data';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type MetricCardData = {
    label: string;
    value: string;
    trend: string;
    trendTone: 'teal' | 'rose' | 'amber' | 'neutral';
    barPercent: number;
};

type LiveDashboardMetrics = {
    present_count: number;
    total_employees: number;
    site_visit_count: number;
    active_projects_count: number;
    survey_projects_count?: number;
    urgent_projects_count: number;
    urgent_project_names?: string;
    my_active_projects_count?: number;
    my_active_project_names?: string;
    my_week_work_hours?: number;
    my_overtime_hours?: number;
    my_month_attendance_days?: number;
};

function SegmentedMiniBar({
    percent,
    tone = 'teal',
    totalTicks = 14,
}: {
    percent: number;
    tone?: 'teal' | 'rose' | 'amber' | 'neutral';
    totalTicks?: number;
}) {
    const safe = Math.max(0, Math.min(100, percent));
    const filledCount = Math.round((safe / 100) * totalTicks);
    const activeColor =
        tone === 'rose'
            ? 'bg-rose-500'
            : tone === 'amber'
            ? 'bg-amber-500'
            : 'bg-[#46797B]';

    return (
        <div
            className="flex w-full items-center gap-[3px]"
            aria-label={`Indikator ${safe}%`}
        >
            {Array.from({ length: totalTicks }).map((_, idx) => (
                <span
                    key={idx}
                    className={cn(
                        'h-3 flex-1 rounded-full transition-colors',
                        idx < filledCount ? activeColor : 'bg-slate-200/80',
                    )}
                />
            ))}
        </div>
    );
}

export function QuickMetrics({
    role,
    layout = 'row',
}: {
    role: Role;
    layout?: 'row' | 'grid2x2';
}) {
    const { auth, metrics: liveMetrics } = usePage<PageProps & { metrics?: LiveDashboardMetrics }>().props;
    const isSuperAdmin = isSuperAdminRole(auth?.user?.role);
    const isAdminBiasa = auth?.user?.role === 'admin';
    const isFieldWorker = auth?.workType === 'lapangan';
    const dailyTargetHours = auth?.targetWorkHours ?? (isFieldWorker ? 8 : 9);
    const weeklyTargetHours = isFieldWorker ? 46 : dailyTargetHours * 5;

    const totalEmp = liveMetrics?.total_employees ?? 0;
    const presentCount = liveMetrics?.present_count ?? 0;
    const presentPct = totalEmp > 0 ? Math.min(100, Math.round((presentCount / totalEmp) * 100)) : 0;
    const siteVisitCount = liveMetrics?.site_visit_count ?? 0;
    const siteVisitPct =
        totalEmp > 0 ? Math.min(100, Math.round((siteVisitCount / totalEmp) * 100)) : 0;
    const urgentCount = liveMetrics?.urgent_projects_count ?? 0;
    const activeCount = liveMetrics?.active_projects_count ?? 0;
    const surveyCount = liveMetrics?.survey_projects_count ?? 0;

    const weekHours = liveMetrics?.my_week_work_hours ?? 0;
    const weekPct = Math.min(100, Math.round((weekHours / Math.max(1, weeklyTargetHours)) * 100));
    const myProjectsCount = liveMetrics?.my_active_projects_count ?? 0;
    const myOvertimeHours = liveMetrics?.my_overtime_hours ?? 0;
    const myAttendanceDays = liveMetrics?.my_month_attendance_days ?? 0;

    const adminMetrics: MetricCardData[] = [
        {
            label: 'Hadir Kantor',
            value: `${presentCount}/${totalEmp}`,
            trend: `${presentPct}%`,
            trendTone: 'teal',
            barPercent: Math.max(14, presentPct),
        },
        {
            label: 'Site Visit',
            value: String(siteVisitCount),
            trend: siteVisitCount > 0 ? 'Aktif' : 'Standby',
            trendTone: siteVisitCount > 0 ? 'teal' : 'neutral',
            barPercent: siteVisitCount > 0 ? Math.max(25, siteVisitPct) : 14,
        },
        {
            label: 'Deadline <7h',
            value: String(urgentCount),
            trend: urgentCount > 0 ? 'Segera' : 'Aman',
            trendTone: urgentCount > 0 ? 'rose' : 'teal',
            barPercent:
                urgentCount > 0
                    ? Math.min(100, Math.max(30, Math.round((urgentCount / Math.max(1, activeCount)) * 100)))
                    : 14,
        },
        {
            label: 'Proyek Aktif',
            value: String(activeCount),
            trend: surveyCount > 0 ? `+${surveyCount} srv` : 'Jalan',
            trendTone: 'teal',
            barPercent: activeCount > 0 ? Math.min(100, Math.max(36, activeCount * 10)) : 14,
        },
    ];

    const effectiveMyProjectsCount =
        isAdminBiasa && myProjectsCount === 0 && activeCount > 0 ? activeCount : myProjectsCount;

    const karyawanMetrics: MetricCardData[] = [
        {
            label: 'Jam Minggu Ini',
            value: `${String(weekHours).replace('.', ',')}j`,
            trend: `${weekPct}%`,
            trendTone: 'teal',
            barPercent: Math.max(14, weekPct),
        },
        {
            label: isAdminBiasa && myProjectsCount === 0 ? 'Proyek Aktif' : isFieldWorker ? 'Proyek Lapangan' : 'Proyek Saya',
            value: String(effectiveMyProjectsCount),
            trend: effectiveMyProjectsCount > 0 ? 'Aktif' : 'Kosong',
            trendTone: 'teal',
            barPercent: effectiveMyProjectsCount > 0 ? Math.min(100, Math.max(30, effectiveMyProjectsCount * 20)) : 14,
        },
        {
            label: 'Lembur Bulan Ini',
            value: `${String(myOvertimeHours).replace('.', ',')}j`,
            trend: myOvertimeHours > 0 ? 'Tercatat' : '0 jam',
            trendTone: myOvertimeHours > 0 ? 'amber' : 'neutral',
            barPercent: myOvertimeHours > 0 ? Math.min(100, Math.max(20, Math.round(myOvertimeHours * 5))) : 14,
        },
        {
            label: 'Kehadiran',
            value: `${myAttendanceDays}hr`,
            trend: 'Bulan ini',
            trendTone: 'teal',
            barPercent: Math.min(100, Math.max(14, Math.round((myAttendanceDays / 22) * 100))),
        },
    ];

    const metrics = isSuperAdmin && role === 'admin' ? adminMetrics : karyawanMetrics;

    return (
        <section
            aria-label="Metrik cepat"
            className={cn(
                'grid gap-3.5',
                layout === 'grid2x2'
                    ? 'h-full grid-cols-2'
                    : 'grid-cols-2 sm:grid-cols-4',
            )}
        >
            {metrics.map((m) => (
                <div
                    key={m.label}
                    className="flex flex-col justify-between gap-3 rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm"
                >
                    <p className="truncate text-xs font-medium text-slate-500">{m.label}</p>
                    <div className="flex items-baseline justify-between gap-1.5">
                        <span className="text-[24px] leading-none font-semibold tracking-tight text-[#151A1C] tabular-nums">
                            {m.value}
                        </span>
                        <span
                            className={cn(
                                'inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold whitespace-nowrap',
                                m.trendTone === 'rose'
                                    ? 'text-rose-600'
                                    : m.trendTone === 'amber'
                                    ? 'text-amber-600'
                                    : m.trendTone === 'neutral'
                                    ? 'text-slate-400'
                                    : 'text-[#46797B]',
                            )}
                        >
                            <ArrowUpRight strokeWidth={1.75} className="h-3 w-3 shrink-0" />
                            {m.trend}
                        </span>
                    </div>
                    <SegmentedMiniBar percent={m.barPercent} tone={m.trendTone} />
                </div>
            ))}
        </section>
    );
}
