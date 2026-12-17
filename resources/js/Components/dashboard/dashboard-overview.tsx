import { Link, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowUpRight, CheckCircle2, MapPin, Zap } from 'lucide-react';
import { isSuperAdminRole, type Role } from '@/lib/studio-data';
import { PageProps } from '@/types';
import { ActivityFeed, StudioAgenda } from './agenda-activity';
import { useAttendance } from './attendance-context';
import { AttendanceWidget } from './attendance-widget';
import {
    PersonalPulseBentoCard,
    StudioPulseBentoCard,
    UserPortraitCard,
} from './bento-widgets';
import { DailyFocusWidget } from './daily-focus-widget';
import { EmployeeStatusWidget } from './employee-status-widget';
import { ProjectGallery } from './project-gallery';
import { type UnifiedCalendarEvent } from './studio-calendar';
import { StudioProductivityChart } from './studio-productivity-chart';
import { TeamFocusSummaryWidget } from './team-focus-summary-widget';

function greeting(date: Date | null) {
    if (!date) return 'Halo';
    const hour = Number(
        new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(date),
    );
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
}

export function DashboardOverview({ role }: { role: Role }) {
    const { auth, flash, upcomingFieldSchedules = [] } = usePage<
        PageProps & { upcomingFieldSchedules?: UnifiedCalendarEvent[] }
    >().props;
    const { now } = useAttendance();
    const isSuperAdmin = isSuperAdminRole(auth?.user?.role);
    const displayName = auth?.user?.name || 'Tim Studio';
    const dateLabel = now
        ? new Intl.DateTimeFormat('id-ID', {
              timeZone: 'Asia/Jakarta',
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
          }).format(now)
        : '\u00a0';

    return (
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5">
            {/* Greeting Row */}
            <div className="flex flex-col gap-0.5">
                <p
                    className="text-[10.5px] font-semibold tracking-[0.14em] text-[#46797B] uppercase"
                    suppressHydrationWarning
                >
                    {dateLabel}
                </p>
                <h1 className="text-[24px] leading-tight font-medium tracking-tight text-[#151A1C] sm:text-[28px]">
                    {greeting(now)}, {displayName.split(' ')[0]}.{' '}
                    <span className="font-normal text-slate-400">Ringkasan hari ini.</span>
                </h1>
            </div>

            {flash?.success && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
                    <CheckCircle2 strokeWidth={1.65} className="h-4 w-4 shrink-0" />
                    <span>{flash.success}</span>
                </div>
            )}
            {flash?.error && (
                <div className="flex items-center gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    <AlertTriangle strokeWidth={1.65} className="h-4 w-4 shrink-0" />
                    <span>{flash.error}</span>
                </div>
            )}

            {/* Main Balanced 12-Col Grid (Previous Widget Layout + Studio Portrait Photo Card) */}
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
                {/* Left 8 Columns:
                    - Row 1: Studio Portrait Card (left) + Reference Split Dot-Matrix Card (right)
                    - Super Admin: Progres Proyek Chart + (Presensi & Rangkuman Kerja Tim)
                    - Admin Biasa & Karyawan: Fokus Kerja Wide + (Presensi & Status/Deadline) */}
                <div className="flex flex-col gap-5 xl:col-span-8">
                    <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-12">
                        <div className="md:col-span-4">
                            <UserPortraitCard />
                        </div>
                        <div className="md:col-span-8">
                            {isSuperAdmin ? <StudioPulseBentoCard /> : <PersonalPulseBentoCard />}
                        </div>
                    </div>

                    {isSuperAdmin ? (
                        <>
                            <StudioProductivityChart />
                            <div
                                className={
                                    auth?.isFreelancer
                                        ? 'grid grid-cols-1 gap-5'
                                        : 'grid grid-cols-1 items-stretch gap-5 md:grid-cols-2'
                                }
                            >
                                {!auth?.isFreelancer && <AttendanceWidget />}
                                <TeamFocusSummaryWidget />
                            </div>
                        </>
                    ) : (
                        <>
                            <DailyFocusWidget role={role} variant="wide" />
                            <div
                                className={
                                    auth?.isFreelancer
                                        ? 'grid grid-cols-1 gap-5'
                                        : 'grid grid-cols-1 items-stretch gap-5 md:grid-cols-2'
                                }
                            >
                                {!auth?.isFreelancer && <AttendanceWidget />}
                                <EmployeeStatusWidget />
                            </div>
                        </>
                    )}
                </div>

                {/* Right 4 Columns: Weekly Calendar Agenda on TOP + Aktivitas Tim below */}
                <div className="flex flex-col gap-5 xl:col-span-4">
                    <StudioAgenda />
                    <ActivityFeed />
                </div>
            </div>

            {/* Optional Field Schedule Alert Banner */}
            {upcomingFieldSchedules.length > 0 && (
                <section className="rounded-[22px] border border-amber-200/80 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                                <Zap strokeWidth={1.65} className="h-4 w-4" />
                            </span>
                            <div>
                                <h2 className="text-sm font-semibold text-[#151A1C]">
                                    Jadwal Lapangan &amp; Perbaikan Terdekat ({upcomingFieldSchedules.length})
                                </h2>
                                <p className="text-[11px] text-slate-400">
                                    Agenda perbaikan / kunjungan lapangan dalam 7 hari ke depan
                                </p>
                            </div>
                        </div>
                        <Link
                            href={route('construction.index')}
                            className="inline-flex items-center gap-1 rounded-full bg-[#EAF2F3] px-3 py-1.5 text-xs font-semibold text-[#2E5557] transition hover:bg-[#46797B] hover:text-white"
                        >
                            Buka RIM Konstruksi
                            <ArrowUpRight strokeWidth={1.65} className="h-3.5 w-3.5" />
                        </Link>
                    </div>
                    <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {upcomingFieldSchedules.map((ev) => {
                            const itemCount = ev.checklist_items?.length ?? 0;
                            return (
                                <Link
                                    key={ev.id}
                                    href={route('projects.field')}
                                    className="flex flex-col gap-1 rounded-2xl border border-slate-100 bg-[#F6F8F9] px-3.5 py-3 text-xs transition hover:border-[#46797B]/40 hover:bg-white"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-mono text-[10.5px] font-semibold text-[#46797B]">
                                            {ev.date} · {ev.time}
                                        </span>
                                        {itemCount > 0 && (
                                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                                {itemCount} item
                                            </span>
                                        )}
                                    </div>
                                    <p className="truncate font-semibold text-[#151A1C]">
                                        {ev.title}
                                    </p>
                                    {(ev.location || ev.project_name) && (
                                        <p className="flex items-center gap-1 truncate text-[11px] text-slate-400">
                                            <MapPin strokeWidth={1.65} className="h-3 w-3 shrink-0 text-[#46797B]" />
                                            {ev.project_name || ev.location}
                                        </p>
                                    )}
                                </Link>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Full-Width Project Gallery */}
            <ProjectGallery role={role} />
        </div>
    );
}
