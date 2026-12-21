import * as React from 'react';
import { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    CalendarCheck2,
    Check,
    CheckCircle2,
    Clock,
    FileText,
    HardHat,
    Lock,
    MapPin,
    PencilLine,
    Sparkles,
    Timer,
    X,
} from 'lucide-react';
import { AppShell } from '@/Components/dashboard/app-shell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type SiteVisitItem = {
    id: number;
    user_id: number;
    user_name: string;
    employee_code: string;
    position: string;
    date: string;
    mode: 'office' | 'site_visit' | 'wfh';
    is_weekend: boolean;
    compensation_type: 'none' | 'overtime' | 'day_off_exchange';
    exchange_date?: string | null;
    compensation_status: 'none' | 'pending' | 'approved' | 'rejected';
    check_in_time?: string | null;
    check_out_time?: string | null;
    site_visit_project_name?: string | null;
    site_visit_photo_url?: string | null;
    site_visit_status: 'none' | 'pending' | 'approved' | 'rejected';
    notes?: string | null;
};

type LeaveRequestItem = {
    id: number;
    user_id: number;
    user_name: string;
    employee_code: string;
    position: string;
    annual_leave_quota: number;
    type: 'izin' | 'cuti' | 'sakit' | 'wfh' | 'izin_terlambat';
    start_date: string;
    end_date: string;
    estimated_arrival_time?: string | null;
    late_compensation_mode?: 'accumulate' | 'excused' | null;
    total_days: number;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
};

type OvertimeItem = {
    id: number;
    user_id: number;
    user_name: string;
    employee_code: string;
    position: string;
    project_name: string;
    source: 'regular' | 'weekend' | 'manual';
    date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    task_description?: string | null;
    status: 'pending' | 'approved' | 'rejected';
};

type AdjustmentItem = {
    id: number;
    user_id: number;
    user_name: string;
    employee_code: string;
    position: string;
    date: string;
    mode: 'office' | 'site_visit' | 'wfh';
    adjustment_type: 'none' | 'check_in' | 'check_out' | 'full_day';
    adjustment_status: 'none' | 'pending' | 'approved' | 'rejected';
    check_in_time?: string | null;
    check_out_time?: string | null;
    adjusted_check_in_time?: string | null;
    adjusted_check_out_time?: string | null;
    adjustment_reason?: string | null;
};

interface Props {
    siteVisits: SiteVisitItem[];
    leaveRequests: LeaveRequestItem[];
    overtimes: OvertimeItem[];
    adjustments?: AdjustmentItem[];
    counts: {
        site_visit_pending: number;
        leave_pending: number;
        overtime_pending: number;
        adjustment_pending?: number;
    };
}

export default function AttendanceApprovals({
    siteVisits,
    leaveRequests,
    overtimes,
    adjustments = [],
    counts,
}: Props) {
    const { auth, flash } = usePage<PageProps>().props;
    const isAdmin = auth?.user?.role === 'super_admin' || auth?.user?.role === 'admin';
    const initialRole = isAdmin ? 'admin' : 'karyawan';

    const [activeTab, setActiveTab] = useState<'site_visit' | 'leave' | 'overtime' | 'adjustment'>('site_visit');
    const [editingWeekend, setEditingWeekend] = useState<SiteVisitItem | null>(null);
    const [weekendOptionType, setWeekendOptionType] = useState<'overtime' | 'day_off_exchange' | 'none'>('overtime');
    const [weekendExchangeDate, setWeekendExchangeDate] = useState('');
    const [weekendOptionStatus, setWeekendOptionStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
    const [weekendOptionNote, setWeekendOptionNote] = useState('');
    const [savingWeekendOption, setSavingWeekendOption] = useState(false);

    const openWeekendOptionModal = (sv: SiteVisitItem) => {
        setEditingWeekend(sv);
        setWeekendOptionType(sv.compensation_type || 'overtime');
        setWeekendExchangeDate(sv.exchange_date || '');
        setWeekendOptionStatus(
            sv.compensation_status === 'approved' || sv.compensation_status === 'rejected'
                ? sv.compensation_status
                : 'pending',
        );
        setWeekendOptionNote('');
    };

    const handleSaveWeekendOption = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingWeekend) return;
        setSavingWeekendOption(true);
        router.patch(
            route('attendance.approvals.weekend-option', editingWeekend.id),
            {
                compensation_type: weekendOptionType,
                exchange_date: weekendOptionType === 'day_off_exchange' ? weekendExchangeDate : null,
                compensation_status: weekendOptionType === 'none' ? 'none' : weekendOptionStatus,
                notes: weekendOptionNote.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => setEditingWeekend(null),
                onFinish: () => setSavingWeekendOption(false),
            },
        );
    };

    const handleSiteVisitAction = (id: number, action: 'approve' | 'reject') => {
        router.patch(
            route('attendance.approvals.site-visit', id),
            { action },
            { preserveScroll: true },
        );
    };

    const handleLeaveAction = (
        id: number,
        action: 'approve' | 'reject',
        lateCompensationMode?: 'accumulate' | 'excused',
    ) => {
        router.patch(
            route('attendance.approvals.leave', id),
            {
                action,
                ...(lateCompensationMode ? { late_compensation_mode: lateCompensationMode } : {}),
            },
            { preserveScroll: true },
        );
    };

    const handleOvertimeAction = (id: number, action: 'approve' | 'reject') => {
        router.patch(
            route('attendance.approvals.overtime', id),
            { action },
            { preserveScroll: true },
        );
    };

    const handleAdjustmentAction = (id: number, action: 'approve' | 'reject') => {
        router.patch(
            route('attendance.approvals.adjustment', id),
            { action },
            { preserveScroll: true },
        );
    };

    const adjustmentPendingCount = counts.adjustment_pending ?? 0;
    const totalPending =
        counts.site_visit_pending + counts.leave_pending + counts.overtime_pending + adjustmentPendingCount;

    return (
        <>
            <Head title="Pusat Approval" />
            <AppShell initialRole={initialRole} initialActive="presensi-approval">
                <div className="mx-auto flex max-w-[1400px] flex-col gap-5">
                    {/* Editorial Header */}
                    <div className="flex flex-col gap-1">
                        <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#46797B] uppercase">
                            Verifikasi Operasional Tim Studio
                        </p>
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="text-[24px] font-medium tracking-tight text-[#151A1C] sm:text-[28px]">
                                Pusat Approval
                            </h1>
                            <span className="inline-flex items-center rounded-full border border-slate-200/80 bg-white px-3 py-1 text-[12px] font-medium text-slate-600 shadow-sm">
                                {totalPending} menunggu verifikasi
                            </span>
                        </div>
                    </div>

                    {flash?.success && (
                        <div className="flex items-center gap-2.5 rounded-[18px] border border-emerald-200/80 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-800 shadow-sm">
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                            <span>{flash.success}</span>
                        </div>
                    )}

                    {/* 4 Summary Cards */}
                    <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                        <button
                            type="button"
                            onClick={() => setActiveTab('site_visit')}
                            className={cn(
                                'flex flex-col gap-2.5 rounded-[20px] border bg-white p-4 text-left shadow-sm transition-all sm:p-5',
                                activeTab === 'site_visit'
                                    ? 'border-[#46797B] ring-1 ring-[#46797B]/30'
                                    : 'border-slate-200/70 hover:border-slate-300',
                            )}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-[12px] font-medium text-slate-500">
                                    Site Visit &amp; Ganti Hari
                                </span>
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                                    <HardHat className="size-4" />
                                </span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-[26px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {counts.site_visit_pending}
                                </span>
                                <span className="text-xs text-slate-400">
                                    menunggu dari {siteVisits.length}
                                </span>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('leave')}
                            className={cn(
                                'flex flex-col gap-2.5 rounded-[20px] border bg-white p-4 text-left shadow-sm transition-all sm:p-5',
                                activeTab === 'leave'
                                    ? 'border-[#46797B] ring-1 ring-[#46797B]/30'
                                    : 'border-slate-200/70 hover:border-slate-300',
                            )}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-[12px] font-medium text-slate-500">
                                    Izin, Cuti, WFH &amp; Telat
                                </span>
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                                    <CalendarCheck2 className="size-4" />
                                </span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-[26px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {counts.leave_pending}
                                </span>
                                <span className="text-xs text-slate-400">
                                    menunggu dari {leaveRequests.length}
                                </span>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('overtime')}
                            className={cn(
                                'flex flex-col gap-2.5 rounded-[20px] border bg-white p-4 text-left shadow-sm transition-all sm:p-5',
                                activeTab === 'overtime'
                                    ? 'border-[#46797B] ring-1 ring-[#46797B]/30'
                                    : 'border-slate-200/70 hover:border-slate-300',
                            )}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-[12px] font-medium text-slate-500">
                                    Lembur Malam &amp; Proyek
                                </span>
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                                    <Timer className="size-4" />
                                </span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-[26px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {counts.overtime_pending}
                                </span>
                                <span className="text-xs text-slate-400">
                                    menunggu dari {overtimes.length}
                                </span>
                            </div>
                        </button>

                        <button
                            type="button"
                            onClick={() => setActiveTab('adjustment')}
                            className={cn(
                                'flex flex-col gap-2.5 rounded-[20px] border bg-white p-4 text-left shadow-sm transition-all sm:p-5',
                                activeTab === 'adjustment'
                                    ? 'border-[#46797B] ring-1 ring-[#46797B]/30'
                                    : 'border-slate-200/70 hover:border-slate-300',
                            )}
                        >
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-[12px] font-medium text-slate-500">
                                    Koreksi Jam &amp; Lupa Absen
                                </span>
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-violet-50 text-violet-600">
                                    <Clock className="size-4" />
                                </span>
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-[26px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {adjustmentPendingCount}
                                </span>
                                <span className="text-xs text-slate-400">
                                    menunggu dari {adjustments.length}
                                </span>
                            </div>
                        </button>
                    </section>

                    {/* Main Tab Card */}
                    <section className="flex flex-col overflow-hidden rounded-[22px] border border-slate-200/70 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                            <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-full border border-slate-200/80 bg-[#F6F8F9] p-1">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'site_visit'}
                                    onClick={() => setActiveTab('site_visit')}
                                    className={cn(
                                        'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                        activeTab === 'site_visit'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <HardHat className="size-3.5" />
                                    Site Visit &amp; Weekend
                                    {counts.site_visit_pending > 0 && (
                                        <span className={cn(
                                            'rounded-full px-1.5 py-px text-[10px] font-semibold',
                                            activeTab === 'site_visit' ? 'bg-white/20 text-white' : 'bg-[#46797B] text-white',
                                        )}>
                                            {counts.site_visit_pending}
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'leave'}
                                    onClick={() => setActiveTab('leave')}
                                    className={cn(
                                        'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                        activeTab === 'leave'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <FileText className="size-3.5" />
                                    Izin, Cuti, WFH &amp; Terlambat
                                    {counts.leave_pending > 0 && (
                                        <span className={cn(
                                            'rounded-full px-1.5 py-px text-[10px] font-semibold',
                                            activeTab === 'leave' ? 'bg-white/20 text-white' : 'bg-[#46797B] text-white',
                                        )}>
                                            {counts.leave_pending}
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'overtime'}
                                    onClick={() => setActiveTab('overtime')}
                                    className={cn(
                                        'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                        activeTab === 'overtime'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <Timer className="size-3.5" />
                                    Lembur Malam
                                    {counts.overtime_pending > 0 && (
                                        <span className={cn(
                                            'rounded-full px-1.5 py-px text-[10px] font-semibold',
                                            activeTab === 'overtime' ? 'bg-white/20 text-white' : 'bg-[#46797B] text-white',
                                        )}>
                                            {counts.overtime_pending}
                                        </span>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === 'adjustment'}
                                    onClick={() => setActiveTab('adjustment')}
                                    className={cn(
                                        'inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                        activeTab === 'adjustment'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <Clock className="size-3.5" />
                                    Koreksi Presensi
                                    {adjustmentPendingCount > 0 && (
                                        <span className={cn(
                                            'rounded-full px-1.5 py-px text-[10px] font-semibold',
                                            activeTab === 'adjustment' ? 'bg-white/20 text-white' : 'bg-[#46797B] text-white',
                                        )}>
                                            {adjustmentPendingCount}
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Tab 1: Site Visit & Weekend Compensation */}
                        {activeTab === 'site_visit' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Tanggal & Jam</th>
                                            <th className="px-4 py-3">Proyek / Jenis</th>
                                            <th className="px-4 py-3">Bukti / Kompensasi</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {siteVisits.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="px-5 py-12 text-center text-sm text-muted-foreground"
                                                >
                                                    Tidak ada antrean verifikasi Site Visit atau kompensasi akhir pekan.
                                                </td>
                                            </tr>
                                        ) : (
                                            siteVisits.map((sv) => {
                                                const isPending =
                                                    sv.site_visit_status === 'pending' ||
                                                    sv.compensation_status === 'pending';
                                                const currentStatus =
                                                    sv.mode === 'site_visit'
                                                        ? sv.site_visit_status
                                                        : sv.compensation_status;

                                                return (
                                                    <tr key={sv.id} className="hover:bg-muted/30">
                                                        <td className="px-5 py-3.5">
                                                            <p className="font-medium">{sv.user_name}</p>
                                                            <p className="text-xs text-muted-foreground">
                                                                <span className="font-mono">{sv.employee_code}</span> ·{' '}
                                                                {sv.position}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3.5 font-mono text-xs">
                                                            <p className="font-medium">{sv.date}</p>
                                                            <p className="text-muted-foreground">
                                                                {sv.check_in_time ?? '08:30'} –{' '}
                                                                {sv.check_out_time ?? ' Aktif'}
                                                            </p>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <div className="flex flex-col gap-0.5">
                                                                {sv.mode === 'site_visit' && (
                                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                                                                        <MapPin className="size-3.5" />
                                                                        {sv.site_visit_project_name || 'Proyek Lapangan'}
                                                                    </span>
                                                                )}
                                                                {sv.is_weekend && (
                                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                                                                        <Sparkles className="size-3.5" />
                                                                        Kerja Akhir Pekan
                                                                    </span>
                                                                )}
                                                                <span className="text-xs text-muted-foreground">
                                                                    {sv.notes || 'Kunjungan teknis lapangan'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <div className="flex flex-col gap-1.5">
                                                                {sv.site_visit_photo_url && (
                                                                    <img
                                                                        src={sv.site_visit_photo_url}
                                                                        alt="Bukti Site Visit"
                                                                        className="h-12 w-20 rounded-md border object-cover"
                                                                    />
                                                                )}
                                                                {sv.is_weekend && (
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        <span
                                                                            className={cn(
                                                                                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset',
                                                                                sv.compensation_type === 'day_off_exchange'
                                                                                    ? 'bg-indigo-50 text-indigo-800 ring-indigo-200'
                                                                                    : sv.compensation_type === 'none'
                                                                                      ? 'bg-slate-100 text-slate-600 ring-slate-200'
                                                                                      : 'bg-amber-50 text-amber-900 ring-amber-200',
                                                                            )}
                                                                        >
                                                                            <Lock className="size-3" />
                                                                            {sv.compensation_type === 'day_off_exchange'
                                                                                ? `Ganti Hari: ${sv.exchange_date || '—'}`
                                                                                : sv.compensation_type === 'none'
                                                                                  ? 'Tanpa Kompensasi'
                                                                                  : 'Opsi: Uang Lembur Weekend'}
                                                                        </span>
                                                                        {auth?.user?.role === 'super_admin' && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => openWeekendOptionModal(sv)}
                                                                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10.5px] font-semibold text-slate-700 transition hover:border-[#46797B]/50 hover:bg-[#EAF2F3] hover:text-[#24494B]"
                                                                            >
                                                                                <PencilLine className="size-2.5" />
                                                                                Ubah Opsi
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize',
                                                                    currentStatus === 'approved'
                                                                        ? 'bg-success/15 text-success'
                                                                        : currentStatus === 'rejected'
                                                                        ? 'bg-destructive/15 text-destructive'
                                                                        : 'bg-warning/20 text-amber-800',
                                                                )}
                                                            >
                                                                {currentStatus}
                                                            </span>
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right">
                                                            {isPending ? (
                                                                <div className="inline-flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleSiteVisitAction(sv.id, 'approve')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md bg-success px-2.5 text-xs font-medium text-success-foreground hover:bg-success/90"
                                                                    >
                                                                        <Check className="size-3.5" />
                                                                        Setujui
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleSiteVisitAction(sv.id, 'reject')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                                                                    >
                                                                        <X className="size-3.5" />
                                                                        Tolak
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <div className="inline-flex items-center gap-2">
                                                                    <span className="text-xs text-muted-foreground">
                                                                        Selesai diverifikasi
                                                                    </span>
                                                                    {sv.is_weekend && auth?.user?.role === 'super_admin' && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => openWeekendOptionModal(sv)}
                                                                            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 transition hover:border-[#46797B]/50 hover:bg-[#EAF2F3] hover:text-[#24494B]"
                                                                        >
                                                                            <PencilLine className="size-3" />
                                                                            Koreksi
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Tab 2: Leave Requests (Izin / Cuti / Sakit) */}
                        {activeTab === 'leave' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Tipe</th>
                                            <th className="px-4 py-3">Rentang Tanggal</th>
                                            <th className="px-4 py-3">Durasi & Kuota</th>
                                            <th className="px-4 py-3">Alasan</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {leaveRequests.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-5 py-12 text-center text-sm text-muted-foreground"
                                                >
                                                    Tidak ada permohonan izin, cuti, atau sakit.
                                                </td>
                                            </tr>
                                        ) : (
                                            leaveRequests.map((lr) => (
                                                <tr key={lr.id} className="hover:bg-muted/30">
                                                    <td className="px-5 py-3.5">
                                                        <p className="font-medium">{lr.user_name}</p>
                                                        <p className="text-xs text-muted-foreground">
                                                            <span className="font-mono">{lr.employee_code}</span> ·{' '}
                                                            {lr.position}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        {lr.type === 'wfh' ? (
                                                            <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-900">
                                                                Izin WFH (Remote)
                                                            </span>
                                                        ) : lr.type === 'izin_terlambat' ? (
                                                            <div className="flex flex-col items-start gap-1">
                                                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                                                                    Izin Terlambat
                                                                </span>
                                                                {lr.estimated_arrival_time && (
                                                                    <span className="font-mono text-[11px] text-amber-800">
                                                                        Est. tiba {lr.estimated_arrival_time} WIB
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium capitalize text-accent-foreground">
                                                                {lr.type}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 font-mono text-xs">
                                                        {lr.type === 'izin_terlambat'
                                                            ? lr.start_date
                                                            : `${lr.start_date} s/d ${lr.end_date}`}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-xs">
                                                        {lr.type === 'izin_terlambat' ? (
                                                            <>
                                                                <p className="font-medium">
                                                                    {lr.late_compensation_mode === 'excused'
                                                                        ? 'Pulang Normal (Dimaafkan)'
                                                                        : lr.late_compensation_mode === 'accumulate'
                                                                        ? 'Ganti / Akumulasi Bulanan'
                                                                        : 'Pilih skema saat ACC'}
                                                                </p>
                                                                <p className="text-muted-foreground">
                                                                    Tidak memotong kuota cuti
                                                                </p>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <p className="font-medium">{lr.total_days} hari kerja</p>
                                                                <p className="text-muted-foreground">
                                                                    {lr.type === 'wfh'
                                                                        ? 'Membuka akses Check-in WFH 9 jam'
                                                                        : `Kuota tahunan: ${lr.annual_leave_quota} hari`}
                                                                </p>
                                                            </>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                                                        {lr.reason}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize',
                                                                lr.status === 'approved'
                                                                    ? 'bg-success/15 text-success'
                                                                    : lr.status === 'rejected'
                                                                    ? 'bg-destructive/15 text-destructive'
                                                                    : 'bg-warning/20 text-amber-800',
                                                            )}
                                                        >
                                                            {lr.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        {lr.status === 'pending' ? (
                                                            lr.type === 'izin_terlambat' ? (
                                                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(
                                                                                lr.id,
                                                                                'approve',
                                                                                'accumulate',
                                                                            )
                                                                        }
                                                                        title="Target jam kerja tetap penuh. Kekurangan jam dapat diganti hari ini atau masuk akumulasi bulanan."
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                                                    >
                                                                        <Check className="size-3.5" />
                                                                        ACC · Akumulasi
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(
                                                                                lr.id,
                                                                                'approve',
                                                                                'excused',
                                                                            )
                                                                        }
                                                                        title="Keterlambatan dimaafkan (darurat/medis). Jam kerja dihitung dari 08:00 WIB sehingga bisa pulang normal."
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md bg-success px-2.5 text-xs font-medium text-success-foreground hover:bg-success/90"
                                                                    >
                                                                        <Check className="size-3.5" />
                                                                        ACC · Pulang Normal
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(lr.id, 'reject')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                                                                    >
                                                                        <X className="size-3.5" />
                                                                        Tolak
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <div className="inline-flex items-center gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(lr.id, 'approve')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md bg-success px-2.5 text-xs font-medium text-success-foreground hover:bg-success/90"
                                                                    >
                                                                        <Check className="size-3.5" />
                                                                        Setujui
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(lr.id, 'reject')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                                                                    >
                                                                        <X className="size-3.5" />
                                                                        Tolak
                                                                    </button>
                                                                </div>
                                                            )
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                {lr.type === 'izin_terlambat' &&
                                                                lr.status === 'approved'
                                                                    ? lr.late_compensation_mode === 'excused'
                                                                        ? 'Disetujui · Pulang Normal'
                                                                        : 'Disetujui · Akumulasi'
                                                                    : 'Selesai diverifikasi'}
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Tab 3: Overtime Submissions */}
                        {activeTab === 'overtime' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Proyek & Uraian Tugas</th>
                                            <th className="px-4 py-3">Tanggal & Jam</th>
                                            <th className="px-4 py-3">Durasi Lembur</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {overtimes.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="px-5 py-12 text-center text-sm text-muted-foreground"
                                                >
                                                    Tidak ada pengajuan lembur malam atau lembur akhir pekan.
                                                </td>
                                            </tr>
                                        ) : (
                                            overtimes.map((ot) => (
                                                <tr key={ot.id} className="hover:bg-muted/30">
                                                    <td className="px-5 py-3.5">
                                                        <p className="font-medium">{ot.user_name}</p>
                                                        <p className="text-xs text-muted-foreground">
                                                            <span className="font-mono">{ot.employee_code}</span> ·{' '}
                                                            {ot.position}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-medium text-primary">
                                                            {ot.project_name}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {ot.task_description || 'Lembur penyelesaian gambar'}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5 font-mono text-xs">
                                                        <p>{ot.date}</p>
                                                        <p className="text-muted-foreground">
                                                            {ot.start_time} – {ot.end_time} WIB
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5 font-mono text-xs font-semibold">
                                                        {Math.round((ot.duration_minutes / 60) * 10) / 10} jam ({ot.duration_minutes} mnt)
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize',
                                                                ot.status === 'approved'
                                                                    ? 'bg-success/15 text-success'
                                                                    : ot.status === 'rejected'
                                                                    ? 'bg-destructive/15 text-destructive'
                                                                    : 'bg-warning/20 text-amber-800',
                                                            )}
                                                        >
                                                            {ot.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        {ot.status === 'pending' ? (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleOvertimeAction(ot.id, 'approve')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-md bg-success px-2.5 text-xs font-medium text-success-foreground hover:bg-success/90"
                                                                >
                                                                    <Check className="size-3.5" />
                                                                    Setujui
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleOvertimeAction(ot.id, 'reject')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                                                                >
                                                                    <X className="size-3.5" />
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                Selesai diverifikasi
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Tab 4: Koreksi Presensi (Lupa Absen Masuk / Pulang / Seharian) */}
                        {activeTab === 'adjustment' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Tanggal & Jenis</th>
                                            <th className="px-4 py-3">Jam Asli vs Koreksi</th>
                                            <th className="px-4 py-3">Alasan Pengajuan</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {adjustments.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="px-5 py-10 text-center text-sm text-muted-foreground"
                                                >
                                                    Belum ada pengajuan koreksi presensi dari karyawan.
                                                </td>
                                            </tr>
                                        ) : (
                                            adjustments.map((adj) => (
                                                <tr key={adj.id} className="hover:bg-muted/30">
                                                    <td className="px-5 py-3.5">
                                                        <p className="font-medium">{adj.user_name}</p>
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {adj.employee_code} · {adj.position}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-mono text-xs">{adj.date}</p>
                                                        <span className="mt-1 inline-flex rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                                                            {adj.adjustment_type === 'check_in'
                                                                ? 'Koreksi Jam Masuk'
                                                                : adj.adjustment_type === 'check_out'
                                                                ? 'Koreksi Jam Pulang'
                                                                : 'Absen Susulan Seharian'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-xs">
                                                        <div className="flex flex-col gap-0.5 font-mono">
                                                            <span className="text-muted-foreground">
                                                                Asli: {adj.check_in_time ?? '—'} s/d {adj.check_out_time ?? '—'}
                                                            </span>
                                                            <span className="font-semibold text-primary">
                                                                Koreksi: {adj.adjusted_check_in_time ?? adj.check_in_time ?? '—'} s/d{' '}
                                                                {adj.adjusted_check_out_time ?? adj.check_out_time ?? '—'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-xs text-muted-foreground max-w-xs">
                                                        {adj.adjustment_reason || '—'}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize',
                                                                adj.adjustment_status === 'approved'
                                                                    ? 'bg-success/15 text-success'
                                                                    : adj.adjustment_status === 'rejected'
                                                                    ? 'bg-destructive/15 text-destructive'
                                                                    : 'bg-warning/20 text-amber-800',
                                                            )}
                                                        >
                                                            {adj.adjustment_status}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        {adj.adjustment_status === 'pending' ? (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleAdjustmentAction(adj.id, 'approve')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-md bg-success px-2.5 text-xs font-medium text-success-foreground hover:bg-success/90"
                                                                >
                                                                    <Check className="size-3.5" />
                                                                    Setujui
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleAdjustmentAction(adj.id, 'reject')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                                                                >
                                                                    <X className="size-3.5" />
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">
                                                                Selesai diverifikasi
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>

                {/* Modal: Koreksi Opsi Lembur Weekend (Super Admin Only) */}
                {editingWeekend && (
                    <div
                        onClick={() => setEditingWeekend(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                        >
                            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
                                <div>
                                    <p className="text-[10.5px] font-semibold tracking-[0.12em] text-[#46797B] uppercase">
                                        Koreksi Opsi Akhir Pekan
                                    </p>
                                    <h3 className="mt-0.5 text-base font-bold text-[#151A1C]">
                                        {editingWeekend.user_name}
                                    </h3>
                                    <p className="font-num text-xs text-slate-500">
                                        {editingWeekend.employee_code} · {editingWeekend.date} (
                                        {editingWeekend.check_in_time ?? '—'} –{' '}
                                        {editingWeekend.check_out_time ?? 'Aktif'})
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingWeekend(null)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            <form onSubmit={handleSaveWeekendOption} className="space-y-4 p-5 text-xs">
                                <div className="space-y-2">
                                    <label className="block font-semibold text-slate-700">
                                        Pilih Opsi Kompensasi Weekend
                                    </label>
                                    <div className="grid grid-cols-1 gap-2">
                                        {(
                                            [
                                                {
                                                    value: 'overtime',
                                                    title: 'Uang Lembur Weekend',
                                                    desc: 'Masuk ke rekap jam lembur & dihitung ke Payroll (otomatis menghapus kunci ganti hari lama).',
                                                },
                                                {
                                                    value: 'day_off_exchange',
                                                    title: 'Ganti Hari Libur',
                                                    desc: 'Mengunci tanggal hari kerja pilihan sebagai libur pengganti (otomatis menghapus lembur weekend lama).',
                                                },
                                                {
                                                    value: 'none',
                                                    title: 'Tanpa Kompensasi Weekend',
                                                    desc: 'Menghapus lembur weekend & kunci ganti hari terkait.',
                                                },
                                            ] as const
                                        ).map((opt) => (
                                            <label
                                                key={opt.value}
                                                className={cn(
                                                    'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition',
                                                    weekendOptionType === opt.value
                                                        ? 'border-[#46797B] bg-[#EAF2F3]/60 ring-1 ring-[#46797B]/25'
                                                        : 'border-slate-200 hover:bg-slate-50',
                                                )}
                                            >
                                                <input
                                                    type="radio"
                                                    name="weekend_option"
                                                    value={opt.value}
                                                    checked={weekendOptionType === opt.value}
                                                    onChange={() => setWeekendOptionType(opt.value)}
                                                    className="mt-0.5 text-[#46797B] focus:ring-[#46797B]"
                                                />
                                                <div>
                                                    <p className="font-semibold text-slate-900">{opt.title}</p>
                                                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                                        {opt.desc}
                                                    </p>
                                                </div>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                {weekendOptionType === 'day_off_exchange' && (
                                    <div>
                                        <label className="mb-1 block font-semibold text-slate-700">
                                            Tanggal Libur Pengganti (Auto-Lock) *
                                        </label>
                                        <input
                                            type="date"
                                            required
                                            value={weekendExchangeDate}
                                            onChange={(e) => setWeekendExchangeDate(e.target.value)}
                                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#46797B]"
                                        />
                                    </div>
                                )}

                                {weekendOptionType !== 'none' && (
                                    <div>
                                        <label className="mb-1 block font-semibold text-slate-700">
                                            Status Kompensasi
                                        </label>
                                        <select
                                            value={weekendOptionStatus}
                                            onChange={(e) =>
                                                setWeekendOptionStatus(
                                                    e.target.value as 'pending' | 'approved' | 'rejected',
                                                )
                                            }
                                            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#46797B]"
                                        >
                                            <option value="pending">Pending (Menunggu Keputusan)</option>
                                            <option value="approved">Approved (Langsung Setujui &amp; Sinkron)</option>
                                            <option value="rejected">Rejected (Ditolak)</option>
                                        </select>
                                    </div>
                                )}

                                <div>
                                    <label className="mb-1 block font-semibold text-slate-700">
                                        Catatan Koreksi (Opsional)
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={weekendOptionNote}
                                        onChange={(e) => setWeekendOptionNote(e.target.value)}
                                        placeholder="Contoh: Disepakati ganti hari di hari Selasa atas izin owner"
                                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs outline-none focus:border-[#46797B]"
                                    />
                                </div>

                                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                                    <button
                                        type="button"
                                        onClick={() => setEditingWeekend(null)}
                                        className="h-9 rounded-full border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={savingWeekendOption}
                                        className="h-9 rounded-full bg-[#162328] px-5 text-xs font-semibold text-white hover:bg-[#1E3B42] disabled:opacity-50"
                                    >
                                        {savingWeekendOption ? 'Menyimpan...' : 'Simpan Opsi Weekend'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </AppShell>
        </>
    );
}
