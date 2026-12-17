import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowUpRight,
    CalendarClock,
    CheckCircle2,
    Clock,
    FileClock,
    FolderKanban,
    Scale,
    Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { type ProjectProgressBarItem } from './studio-productivity-chart';

export type MonthlyHourBalanceData = {
    raw_shortage_minutes: number;
    surplus_minutes: number;
    offset_minutes: number;
    net_shortage_minutes: number;
    net_surplus_minutes: number;
    late_permit_count: number;
    month_label: string;
};

export type PersonalRequestItem = {
    id: string;
    category: 'leave' | 'overtime' | 'adjustment';
    type_label: string;
    summary: string;
    status: 'pending' | 'approved' | 'rejected' | 'active' | string;
    note?: string | null;
};

function formatMinutesLabel(totalMinutes: number): string {
    const abs = Math.max(0, Math.round(Math.abs(totalMinutes)));
    const hours = Math.floor(abs / 60);
    const mins = abs % 60;
    if (hours === 0) {
        return `${mins} mnt`;
    }
    if (mins === 0) {
        return `${hours} jam`;
    }
    return `${hours}j ${mins}m`;
}

function statusPillMeta(status: string): { label: string; className: string } {
    switch (status) {
        case 'approved':
            return {
                label: 'Disetujui',
                className: 'bg-[#EAF2F3] text-[#24494B]',
            };
        case 'rejected':
            return {
                label: 'Ditolak',
                className: 'bg-rose-50 text-rose-700',
            };
        case 'active':
            return {
                label: 'Aktif',
                className: 'bg-sky-50 text-sky-700',
            };
        default:
            return {
                label: 'Menunggu',
                className: 'bg-amber-50 text-amber-800',
            };
    }
}

export function EmployeeStatusWidget() {
    const {
        auth,
        monthlyHourBalance,
        recentPersonalRequests = [],
        projectProgressChart = [],
    } = usePage<
        PageProps & {
            monthlyHourBalance?: MonthlyHourBalanceData;
            recentPersonalRequests?: PersonalRequestItem[];
            projectProgressChart?: ProjectProgressBarItem[];
        }
    >().props;

    const isFreelancer = Boolean(auth?.isFreelancer);
    const isFieldWorker = auth?.workType === 'lapangan';
    const [tab, setTab] = useState<'balance' | 'deadlines'>(
        isFreelancer ? 'deadlines' : 'balance',
    );

    const balance: MonthlyHourBalanceData = monthlyHourBalance ?? {
        raw_shortage_minutes: 0,
        surplus_minutes: 0,
        offset_minutes: 0,
        net_shortage_minutes: 0,
        net_surplus_minutes: 0,
        late_permit_count: 0,
        month_label: 'Bulan Ini',
    };

    const hasShortage = balance.net_shortage_minutes > 0;
    const hasSurplus = !hasShortage && balance.net_surplus_minutes > 0;
    const nearestProjects = projectProgressChart.slice(0, 5);
    const viewAllProjectsHref = route(isFieldWorker ? 'projects.field' : 'projects.index');

    return (
        <section
            aria-labelledby="employee-status-title"
            className="flex h-full flex-col rounded-[22px] border border-slate-200/70 bg-white shadow-sm"
        >
            {/* Header with pill tab switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                        {tab === 'balance' ? (
                            <Scale strokeWidth={1.65} className="h-4 w-4" aria-hidden="true" />
                        ) : (
                            <CalendarClock strokeWidth={1.65} className="h-4 w-4" aria-hidden="true" />
                        )}
                    </span>
                    <div className="min-w-0">
                        <h2
                            id="employee-status-title"
                            className="truncate text-sm font-semibold text-[#151A1C]"
                        >
                            {tab === 'balance' ? 'Status & Saldo Jam' : 'Deadline Terdekat'}
                        </h2>
                        <p className="truncate text-[11px] text-slate-400">
                            {tab === 'balance'
                                ? `${balance.month_label} · Reset tiap awal bulan`
                                : `${nearestProjects.length} proyek aktif diurutkan terdekat`}
                        </p>
                    </div>
                </div>

                {!isFreelancer && (
                    <div
                        role="tablist"
                        aria-label="Mode ringkasan karyawan"
                        className="inline-flex shrink-0 rounded-full border border-slate-200/80 bg-[#F6F8F9] p-0.5"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'balance'}
                            onClick={() => setTab('balance')}
                            className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                                tab === 'balance'
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            Saldo &amp; Izin
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'deadlines'}
                            onClick={() => setTab('deadlines')}
                            className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                                tab === 'deadlines'
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            Deadline
                            {nearestProjects.length > 0 && (
                                <span
                                    className={cn(
                                        'ml-1 rounded-full px-1.5 py-px text-[10px] tabular-nums',
                                        tab === 'deadlines'
                                            ? 'bg-white/20 text-white'
                                            : 'bg-slate-200/80 text-slate-600',
                                    )}
                                >
                                    {nearestProjects.length}
                                </span>
                            )}
                        </button>
                    </div>
                )}
            </div>

            {/* Body */}
            {tab === 'balance' && !isFreelancer ? (
                <div className="flex flex-1 flex-col gap-4 p-5">
                    {/* Monthly Hour Accumulation Highlight Card */}
                    <div
                        className={cn(
                            'rounded-2xl border p-4',
                            hasShortage
                                ? 'border-amber-200/90 bg-amber-50/60'
                                : hasSurplus
                                ? 'border-[#46797B]/25 bg-[#F2F8F8]'
                                : 'border-slate-200/80 bg-[#F6F8F9]',
                        )}
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="text-[11px] font-medium text-slate-500">
                                    Saldo Akumulasi Jam
                                </p>
                                <p
                                    className={cn(
                                        'mt-0.5 font-mono text-[22px] leading-tight font-semibold tracking-tight tabular-nums',
                                        hasShortage
                                            ? 'text-amber-800'
                                            : hasSurplus
                                            ? 'text-[#24494B]'
                                            : 'text-[#151A1C]',
                                    )}
                                >
                                    {hasShortage
                                        ? `-${formatMinutesLabel(balance.net_shortage_minutes)}`
                                        : hasSurplus
                                        ? `+${formatMinutesLabel(balance.net_surplus_minutes)}`
                                        : '0 mnt'}
                                </p>
                            </div>
                            <span
                                className={cn(
                                    'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-semibold',
                                    hasShortage
                                        ? 'bg-amber-100 text-amber-900'
                                        : hasSurplus
                                        ? 'bg-[#DCEAEB] text-[#24494B]'
                                        : 'bg-white text-slate-600 ring-1 ring-slate-200/80',
                                )}
                            >
                                {hasShortage ? (
                                    <>
                                        <AlertCircle strokeWidth={1.75} className="h-3 w-3" />
                                        Perlu diganti
                                    </>
                                ) : hasSurplus ? (
                                    <>
                                        <Sparkles strokeWidth={1.75} className="h-3 w-3" />
                                        Surplus aman
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 strokeWidth={1.75} className="h-3 w-3 text-[#46797B]" />
                                        Seimbang
                                    </>
                                )}
                            </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-900/5 pt-2.5 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1">
                                <Clock strokeWidth={1.65} className="h-3 w-3 text-[#46797B]" />
                                Izin Terlambat ACC:{' '}
                                <strong className="font-semibold text-[#151A1C] tabular-nums">
                                    {balance.late_permit_count}x
                                </strong>
                            </span>
                            {balance.raw_shortage_minutes > 0 && (
                                <span className="tabular-nums">
                                    Kurang {formatMinutesLabel(balance.raw_shortage_minutes)} · Terganti{' '}
                                    {formatMinutesLabel(balance.offset_minutes)}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Recent Personal Requests */}
                    <div className="flex flex-1 flex-col gap-2">
                        <div className="flex items-center justify-between">
                            <p className="text-[10.5px] font-semibold tracking-[0.12em] text-slate-400 uppercase">
                                Pengajuan Terakhir
                            </p>
                            <Link
                                href={route('attendance.index')}
                                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#46797B] hover:underline"
                            >
                                Semua
                                <ArrowUpRight strokeWidth={1.75} className="h-3 w-3" />
                            </Link>
                        </div>

                        {recentPersonalRequests.length === 0 ? (
                            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFB] px-4 py-6 text-center">
                                <FileClock
                                    strokeWidth={1.5}
                                    className="mb-1.5 h-5 w-5 text-slate-300"
                                    aria-hidden="true"
                                />
                                <p className="text-xs font-medium text-slate-500">
                                    Belum ada pengajuan izin atau lembur
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                    Status ACC Izin Terlambat, WFH, Cuti &amp; Lembur muncul di sini.
                                </p>
                            </div>
                        ) : (
                            <ul className="flex flex-col gap-2">
                                {recentPersonalRequests.map((req) => {
                                    const badge = statusPillMeta(req.status);
                                    return (
                                        <li
                                            key={req.id}
                                            className="flex items-center justify-between gap-2.5 rounded-2xl border border-slate-100 bg-[#F8FAFB] px-3.5 py-2.5"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5">
                                                    <p className="truncate text-xs font-semibold text-[#151A1C]">
                                                        {req.type_label}
                                                    </p>
                                                    {req.note && (
                                                        <span className="hidden truncate rounded-full bg-white px-2 py-px text-[10px] font-medium text-slate-500 ring-1 ring-slate-200/70 sm:inline">
                                                            {req.note}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                                    {req.summary}
                                                </p>
                                            </div>
                                            <span
                                                className={cn(
                                                    'shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                    badge.className,
                                                )}
                                            >
                                                {badge.label}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
                        <Link
                            href={route('attendance.index')}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#EAF2F3] px-3 text-xs font-semibold text-[#24494B] transition hover:bg-[#46797B] hover:text-white"
                        >
                            Ajukan Izin / Lembur
                        </Link>
                        <Link
                            href={route('attendance.index')}
                            className="inline-flex h-9 items-center justify-center gap-1 rounded-full border border-slate-200/80 bg-white px-3 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-[#151A1C]"
                        >
                            Riwayat Presensi
                        </Link>
                    </div>
                </div>
            ) : (
                <div className="flex flex-1 flex-col gap-3 p-5">
                    {nearestProjects.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFB] px-4 py-8 text-center">
                            <FolderKanban
                                strokeWidth={1.5}
                                className="mb-1.5 h-5 w-5 text-slate-300"
                                aria-hidden="true"
                            />
                            <p className="text-xs font-medium text-slate-500">
                                Belum ada proyek aktif dengan deadline
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                Proyek yang ditugaskan ke Anda akan muncul di sini.
                            </p>
                        </div>
                    ) : (
                        <ul className="flex flex-col gap-2.5">
                            {nearestProjects.map((proj) => {
                                const href = route(
                                    proj.is_field ? 'projects.field.show' : 'projects.show',
                                    proj.id,
                                );
                                const isOverdue = proj.days_left !== null && proj.days_left < 0;
                                const isUrgent =
                                    proj.days_left !== null && proj.days_left >= 0 && proj.days_left <= 7;

                                return (
                                    <li key={proj.id}>
                                        <Link
                                            href={href}
                                            className="group flex flex-col gap-2 rounded-2xl border border-slate-100 bg-[#F8FAFB] px-3.5 py-3 transition hover:border-[#46797B]/40 hover:bg-white"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-xs font-semibold text-[#151A1C] group-hover:text-[#46797B]">
                                                        {proj.name}
                                                    </p>
                                                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                                        {proj.client_name} · Tahap {proj.phase}
                                                    </p>
                                                </div>
                                                <span
                                                    className={cn(
                                                        'shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold tabular-nums',
                                                        isOverdue
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : isUrgent
                                                            ? 'bg-amber-100 text-amber-800'
                                                            : proj.days_left !== null
                                                            ? 'bg-[#EAF2F3] text-[#24494B]'
                                                            : 'bg-slate-200/70 text-slate-500',
                                                    )}
                                                >
                                                    {proj.days_left === null
                                                        ? 'Tanpa DL'
                                                        : proj.days_left < 0
                                                        ? `Lewat ${Math.abs(proj.days_left)}h`
                                                        : proj.days_left === 0
                                                        ? 'Hari ini'
                                                        : `H-${proj.days_left}`}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2.5">
                                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                                                    <div
                                                        className="h-full rounded-full bg-[#46797B]"
                                                        style={{
                                                            width: `${Math.max(4, Math.min(100, proj.progress_percent))}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="font-mono text-[10.5px] font-semibold text-slate-500 tabular-nums">
                                                    {proj.progress_percent}%
                                                </span>
                                            </div>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    )}

                    <Link
                        href={viewAllProjectsHref}
                        className="mt-auto inline-flex h-9 w-full items-center justify-center gap-1 rounded-full bg-[#EAF2F3] px-3 text-xs font-semibold text-[#24494B] transition hover:bg-[#46797B] hover:text-white"
                    >
                        Lihat Semua Proyek
                        <ArrowUpRight strokeWidth={1.75} className="h-3.5 w-3.5" />
                    </Link>
                </div>
            )}
        </section>
    );
}
