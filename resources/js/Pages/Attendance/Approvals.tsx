import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarCheck2,
    Camera,
    Check,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Clock,
    ExternalLink,
    FileText,
    HardHat,
    Image as ImageIcon,
    LayoutGrid,
    List,
    Lock,
    MapPin,
    PencilLine,
    Search,
    Sparkles,
    Timer,
    X,
} from 'lucide-react';
import { AppShell } from '@/Components/dashboard/app-shell';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type SiteVisitItem = {
    id: number;
    user_id: number;
    user_name: string;
    user_photo_url?: string | null;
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
    check_in_lat?: number | null;
    check_in_lng?: number | null;
    site_visit_project_name?: string | null;
    site_visit_photo_url?: string | null;
    site_visit_status: 'none' | 'pending' | 'approved' | 'rejected';
    notes?: string | null;
};

type LeaveRequestItem = {
    id: number;
    user_id: number;
    user_name: string;
    user_photo_url?: string | null;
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
    user_photo_url?: string | null;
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
    user_photo_url?: string | null;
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

type TabId = 'site_visit' | 'leave' | 'overtime' | 'adjustment';
type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected';

const SHORT_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function formatDateId(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const dt = new Date(y, m - 1, d);
    const dayName = SHORT_DAYS[dt.getDay()] ?? '';
    const monName = SHORT_MONTHS[m - 1] ?? '';
    return `${dayName}, ${String(d).padStart(2, '0')} ${monName} ${y}`;
}

function resolveSiteVisitRowStatus(sv: SiteVisitItem): 'pending' | 'approved' | 'rejected' {
    if (sv.site_visit_status === 'pending' || sv.compensation_status === 'pending') {
        return 'pending';
    }
    if (sv.mode === 'site_visit') {
        if (sv.site_visit_status === 'rejected') return 'rejected';
        // Legacy manual admin site-visit entries had site_visit_status = 'none'
        return 'approved';
    }
    if (sv.compensation_status === 'rejected') return 'rejected';
    return 'approved';
}

function StatusPill({ status, isManual }: { status: 'pending' | 'approved' | 'rejected'; isManual?: boolean }) {
    if (status === 'pending') {
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                <span className="size-1.5 rounded-full bg-amber-500" />
                Menunggu
            </span>
        );
    }
    if (status === 'rejected') {
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200/80">
                <span className="size-1.5 rounded-full bg-rose-500" />
                Ditolak
            </span>
        );
    }
    return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {isManual ? 'Tercatat' : 'Disetujui'}
        </span>
    );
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
    const isSuperAdmin = auth?.user?.role === 'super_admin';
    const initialRole = isAdmin ? 'admin' : 'karyawan';

    const adjustmentPendingCount = counts.adjustment_pending ?? 0;
    const totalPending =
        counts.site_visit_pending + counts.leave_pending + counts.overtime_pending + adjustmentPendingCount;

    const initialTab: TabId =
        counts.site_visit_pending > 0
            ? 'site_visit'
            : counts.leave_pending > 0
              ? 'leave'
              : counts.overtime_pending > 0
                ? 'overtime'
                : adjustmentPendingCount > 0
                  ? 'adjustment'
                  : 'site_visit';

    const [activeTab, setActiveTab] = useState<TabId>(initialTab);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>(
        counts[
            initialTab === 'site_visit'
                ? 'site_visit_pending'
                : initialTab === 'leave'
                  ? 'leave_pending'
                  : initialTab === 'overtime'
                    ? 'overtime_pending'
                    : 'adjustment_pending'
        ]
            ? 'pending'
            : 'all',
    );
    const [svTypeFilter, setSvTypeFilter] = useState<'all' | 'site_visit' | 'weekend'>('all');
    const [svViewMode, setSvViewMode] = useState<'table' | 'gallery'>('table');
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState<8 | 15 | 30>(8);

    // Lightbox photo modal for Site Visit inspection
    const [photoPreview, setPhotoPreview] = useState<SiteVisitItem | null>(null);

    // Pending-only Weekend Compensation Editor Modal
    const [editingWeekend, setEditingWeekend] = useState<SiteVisitItem | null>(null);
    const [weekendOptionType, setWeekendOptionType] = useState<'overtime' | 'day_off_exchange' | 'none'>('overtime');
    const [weekendExchangeDate, setWeekendExchangeDate] = useState('');
    const [weekendOptionStatus, setWeekendOptionStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
    const [weekendOptionNote, setWeekendOptionNote] = useState('');
    const [savingWeekendOption, setSavingWeekendOption] = useState(false);

    const handleTabChange = (nextTab: TabId) => {
        setActiveTab(nextTab);
        const tabPending =
            nextTab === 'site_visit'
                ? counts.site_visit_pending
                : nextTab === 'leave'
                  ? counts.leave_pending
                  : nextTab === 'overtime'
                    ? counts.overtime_pending
                    : adjustmentPendingCount;
        setStatusFilter(tabPending > 0 ? 'pending' : 'all');
        setPage(1);
    };

    // Reset page when filters change
    useEffect(() => {
        setPage(1);
    }, [statusFilter, svTypeFilter, svViewMode, searchQuery, perPage]);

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

    // Filtered collections per tab
    const filteredSiteVisits = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return siteVisits.filter((sv) => {
            const st = resolveSiteVisitRowStatus(sv);
            if (statusFilter !== 'all' && st !== statusFilter) return false;
            if (svTypeFilter === 'site_visit' && sv.mode !== 'site_visit') return false;
            if (svTypeFilter === 'weekend' && !sv.is_weekend) return false;
            if (!q) return true;
            return (
                sv.user_name.toLowerCase().includes(q) ||
                sv.employee_code.toLowerCase().includes(q) ||
                (sv.site_visit_project_name || '').toLowerCase().includes(q) ||
                (sv.notes || '').toLowerCase().includes(q)
            );
        });
    }, [siteVisits, statusFilter, svTypeFilter, searchQuery]);

    const filteredLeaveRequests = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return leaveRequests.filter((lr) => {
            if (statusFilter !== 'all' && lr.status !== statusFilter) return false;
            if (!q) return true;
            return (
                lr.user_name.toLowerCase().includes(q) ||
                lr.employee_code.toLowerCase().includes(q) ||
                lr.type.toLowerCase().includes(q) ||
                lr.reason.toLowerCase().includes(q)
            );
        });
    }, [leaveRequests, statusFilter, searchQuery]);

    const filteredOvertimes = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return overtimes.filter((ot) => {
            if (statusFilter !== 'all' && ot.status !== statusFilter) return false;
            if (!q) return true;
            return (
                ot.user_name.toLowerCase().includes(q) ||
                ot.employee_code.toLowerCase().includes(q) ||
                ot.project_name.toLowerCase().includes(q) ||
                (ot.task_description || '').toLowerCase().includes(q)
            );
        });
    }, [overtimes, statusFilter, searchQuery]);

    const filteredAdjustments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return adjustments.filter((adj) => {
            if (statusFilter !== 'all' && adj.adjustment_status !== statusFilter) return false;
            if (!q) return true;
            return (
                adj.user_name.toLowerCase().includes(q) ||
                adj.employee_code.toLowerCase().includes(q) ||
                (adj.adjustment_reason || '').toLowerCase().includes(q)
            );
        });
    }, [adjustments, statusFilter, searchQuery]);

    const activeTotalFiltered =
        activeTab === 'site_visit'
            ? filteredSiteVisits.length
            : activeTab === 'leave'
              ? filteredLeaveRequests.length
              : activeTab === 'overtime'
                ? filteredOvertimes.length
                : filteredAdjustments.length;

    const totalPages = Math.max(1, Math.ceil(activeTotalFiltered / perPage));
    const safePage = Math.min(page, totalPages);
    const pageStart = (safePage - 1) * perPage;
    const pageEnd = pageStart + perPage;

    const pagedSiteVisits = useMemo(
        () => filteredSiteVisits.slice(pageStart, pageEnd),
        [filteredSiteVisits, pageStart, pageEnd],
    );
    const pagedLeaveRequests = useMemo(
        () => filteredLeaveRequests.slice(pageStart, pageEnd),
        [filteredLeaveRequests, pageStart, pageEnd],
    );
    const pagedOvertimes = useMemo(
        () => filteredOvertimes.slice(pageStart, pageEnd),
        [filteredOvertimes, pageStart, pageEnd],
    );
    const pagedAdjustments = useMemo(
        () => filteredAdjustments.slice(pageStart, pageEnd),
        [filteredAdjustments, pageStart, pageEnd],
    );

    const activeTabPendingCount =
        activeTab === 'site_visit'
            ? counts.site_visit_pending
            : activeTab === 'leave'
              ? counts.leave_pending
              : activeTab === 'overtime'
                ? counts.overtime_pending
                : adjustmentPendingCount;

    const summaryCards: Array<{
        id: TabId;
        label: string;
        pending: number;
        total: number;
        icon: typeof HardHat;
        pastel: string;
        iconCls: string;
        activeRing: string;
    }> = [
        {
            id: 'site_visit',
            label: 'Site Visit & Akhir Pekan',
            pending: counts.site_visit_pending,
            total: siteVisits.length,
            icon: HardHat,
            pastel: 'from-[#EDF7F6] via-white to-white',
            iconCls: 'bg-[#EAF2F3] text-[#2E5557] ring-1 ring-[#46797B]/20',
            activeRing: 'border-[#46797B] ring-1 ring-[#46797B]/25',
        },
        {
            id: 'leave',
            label: 'Izin, Cuti, WFH & Telat',
            pending: counts.leave_pending,
            total: leaveRequests.length,
            icon: CalendarCheck2,
            pastel: 'from-[#EFF6FF] via-white to-white',
            iconCls: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70',
            activeRing: 'border-sky-400 ring-1 ring-sky-400/25',
        },
        {
            id: 'overtime',
            label: 'Lembur Malam & Proyek',
            pending: counts.overtime_pending,
            total: overtimes.length,
            icon: Timer,
            pastel: 'from-[#FFF9EC] via-white to-white',
            iconCls: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
            activeRing: 'border-amber-400 ring-1 ring-amber-400/25',
        },
        {
            id: 'adjustment',
            label: 'Koreksi Jam & Lupa Absen',
            pending: adjustmentPendingCount,
            total: adjustments.length,
            icon: Clock,
            pastel: 'from-[#F5F2FF] via-white to-white',
            iconCls: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200/70',
            activeRing: 'border-violet-400 ring-1 ring-violet-400/25',
        },
    ];

    return (
        <>
            <Head title="Pusat Approval" />
            <AppShell initialRole={initialRole} initialActive="presensi-approval">
                <div className="mx-auto flex max-w-[1400px] flex-col gap-5">
                    {/* Executive Header */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-col gap-1">
                            <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#46797B] uppercase">
                                Verifikasi Operasional Tim Studio
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h1 className="text-[24px] font-bold tracking-tight text-[#151A1C] sm:text-[26px]">
                                    Pusat Approval
                                </h1>
                                <span
                                    className={cn(
                                        'font-num inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold shadow-2xs',
                                        totalPending > 0
                                            ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-200'
                                            : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
                                    )}
                                >
                                    {totalPending > 0
                                        ? `${totalPending} menunggu verifikasi`
                                        : 'Semua terverifikasi ✓'}
                                </span>
                            </div>
                        </div>

                        <Link
                            href={route('attendance.monitoring')}
                            className="inline-flex h-9 items-center gap-1.5 self-start rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#46797B]/40 hover:bg-[#EAF2F3] hover:text-[#24494B] sm:self-auto"
                        >
                            <PencilLine className="size-3.5 text-[#46797B]" />
                            <span>Buka Rekap &amp; Koreksi Absen</span>
                        </Link>
                    </div>

                    {flash?.success && (
                        <div className="flex items-center gap-2.5 rounded-[18px] border border-emerald-200/80 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-800 shadow-sm">
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                            <span>{flash.success}</span>
                        </div>
                    )}

                    {/* 4 Interactive Executive Summary Cards */}
                    <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                        {summaryCards.map((card) => {
                            const Icon = card.icon;
                            const isActive = activeTab === card.id;
                            return (
                                <button
                                    key={card.id}
                                    type="button"
                                    onClick={() => handleTabChange(card.id)}
                                    className={cn(
                                        'group flex flex-col gap-3 rounded-[20px] border bg-gradient-to-b p-4 text-left shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] transition-all duration-150 hover:-translate-y-0.5 sm:p-5',
                                        card.pastel,
                                        isActive
                                            ? card.activeRing
                                            : 'border-slate-200/75 hover:border-slate-300',
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[12px] font-semibold text-slate-600">
                                            {card.label}
                                        </span>
                                        <span
                                            className={cn(
                                                'flex size-8 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105',
                                                card.iconCls,
                                            )}
                                        >
                                            <Icon className="size-4" />
                                        </span>
                                    </div>
                                    <div className="flex items-baseline justify-between gap-2">
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="font-num text-[26px] leading-none font-bold tracking-tight text-[#151A1C]">
                                                {card.pending}
                                            </span>
                                            <span className="text-[11.5px] text-slate-400">
                                                pending
                                            </span>
                                        </div>
                                        <span className="font-num rounded-full bg-slate-100/90 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                            {card.total} total
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </section>

                    {/* Main Queue & History Card */}
                    <section className="flex flex-col overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)]">
                        {/* Top Bar: Category Tabs */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                            <div
                                role="tablist"
                                className="inline-flex flex-wrap gap-1 rounded-full bg-[#F6F8F9] p-1 ring-1 ring-slate-200/70"
                            >
                                {(
                                    [
                                        {
                                            id: 'site_visit',
                                            label: 'Site Visit & Weekend',
                                            icon: HardHat,
                                            pending: counts.site_visit_pending,
                                        },
                                        {
                                            id: 'leave',
                                            label: 'Izin, Cuti, WFH & Telat',
                                            icon: FileText,
                                            pending: counts.leave_pending,
                                        },
                                        {
                                            id: 'overtime',
                                            label: 'Lembur Malam',
                                            icon: Timer,
                                            pending: counts.overtime_pending,
                                        },
                                        {
                                            id: 'adjustment',
                                            label: 'Koreksi Presensi',
                                            icon: Clock,
                                            pending: adjustmentPendingCount,
                                        },
                                    ] as const
                                ).map((tab) => {
                                    const Icon = tab.icon;
                                    const isActive = activeTab === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => handleTabChange(tab.id)}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all',
                                                isActive
                                                    ? 'bg-[#162328] text-white shadow-xs'
                                                    : 'text-slate-500 hover:text-[#151A1C]',
                                            )}
                                        >
                                            <Icon className="size-3.5" />
                                            <span>{tab.label}</span>
                                            {tab.pending > 0 && (
                                                <span
                                                    className={cn(
                                                        'font-num rounded-full px-1.5 py-px text-[10px] font-bold',
                                                        isActive
                                                            ? 'bg-white/20 text-white'
                                                            : 'bg-[#46797B] text-white',
                                                    )}
                                                >
                                                    {tab.pending}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {activeTab === 'site_visit' && (
                                <div className="inline-flex items-center gap-1 rounded-full bg-[#F6F8F9] p-0.5 text-[11px] font-semibold ring-1 ring-slate-200/70">
                                    <button
                                        type="button"
                                        onClick={() => setSvViewMode('table')}
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full px-3 py-1 transition',
                                            svViewMode === 'table'
                                                ? 'bg-white text-[#151A1C] shadow-xs'
                                                : 'text-slate-500 hover:text-[#151A1C]',
                                        )}
                                    >
                                        <List className="size-3" />
                                        Tabel Ringkas
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSvViewMode('gallery')}
                                        className={cn(
                                            'inline-flex items-center gap-1 rounded-full px-3 py-1 transition',
                                            svViewMode === 'gallery'
                                                ? 'bg-white text-[#151A1C] shadow-xs'
                                                : 'text-slate-500 hover:text-[#151A1C]',
                                        )}
                                    >
                                        <LayoutGrid className="size-3" />
                                        Galeri Site Visit
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Secondary Filter Bar: Status + Type + Search (Prevents endless vertical sprawl) */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/55 px-5 py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="inline-flex rounded-full bg-white p-0.5 text-[11px] font-semibold ring-1 ring-slate-200/80">
                                    {(
                                        [
                                            { key: 'pending', label: 'Menunggu', count: activeTabPendingCount },
                                            { key: 'all', label: 'Semua' },
                                            { key: 'approved', label: 'Disetujui' },
                                            { key: 'rejected', label: 'Ditolak' },
                                        ] as Array<{ key: StatusFilter; label: string; count?: number }>
                                    ).map((pill) => (
                                        <button
                                            key={pill.key}
                                            type="button"
                                            onClick={() => setStatusFilter(pill.key)}
                                            className={cn(
                                                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition',
                                                statusFilter === pill.key
                                                    ? 'bg-[#46797B] text-white shadow-2xs'
                                                    : 'text-slate-500 hover:text-slate-900',
                                            )}
                                        >
                                            <span>{pill.label}</span>
                                            {pill.count !== undefined && pill.count > 0 && (
                                                <span className="font-num rounded-full bg-white/20 px-1.5 text-[10px]">
                                                    {pill.count}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>

                                {activeTab === 'site_visit' && (
                                    <div className="inline-flex rounded-full bg-white p-0.5 text-[11px] font-semibold ring-1 ring-slate-200/80">
                                        {(
                                            [
                                                { key: 'all', label: 'Semua Jenis' },
                                                { key: 'site_visit', label: 'Site Visit' },
                                                { key: 'weekend', label: 'Akhir Pekan' },
                                            ] as const
                                        ).map((t) => (
                                            <button
                                                key={t.key}
                                                type="button"
                                                onClick={() => setSvTypeFilter(t.key)}
                                                className={cn(
                                                    'rounded-full px-2.5 py-1 transition',
                                                    svTypeFilter === t.key
                                                        ? 'bg-[#162328] text-white'
                                                        : 'text-slate-500 hover:text-slate-900',
                                                )}
                                            >
                                                {t.label}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Cari nama, proyek, catatan..."
                                        className="h-8 w-52 rounded-full border border-slate-200/90 bg-white pr-3 pl-8 text-xs text-[#151A1C] outline-none placeholder:text-slate-400 focus:border-[#46797B]"
                                    />
                                </div>
                                <select
                                    value={perPage}
                                    onChange={(e) => setPerPage(Number(e.target.value) as 8 | 15 | 30)}
                                    className="font-num h-8 rounded-full border border-slate-200/90 bg-white px-2.5 text-[11px] font-semibold text-slate-600 outline-none focus:border-[#46797B]"
                                    aria-label="Baris per halaman"
                                >
                                    <option value={8}>8 / hal</option>
                                    <option value={15}>15 / hal</option>
                                    <option value={30}>30 / hal</option>
                                </select>
                            </div>
                        </div>

                        {/* Tab 1: Site Visit & Weekend Compensation */}
                        {activeTab === 'site_visit' && (
                            svViewMode === 'gallery' ? (
                                pagedSiteVisits.length === 0 ? (
                                    <div className="px-5 py-14 text-center text-xs text-slate-400">
                                        Tidak ada data Site Visit atau kerja akhir pekan pada filter ini.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
                                        {pagedSiteVisits.map((sv) => {
                                            const isPending =
                                                sv.site_visit_status === 'pending' ||
                                                sv.compensation_status === 'pending';
                                            const resolvedStatus = resolveSiteVisitRowStatus(sv);
                                            const isManualSiteVisit =
                                                sv.mode === 'site_visit' && sv.site_visit_status === 'none';

                                            return (
                                                <div
                                                    key={sv.id}
                                                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                                                >
                                                    <div>
                                                        {/* Photo Proof Area */}
                                                        <div className="relative h-36 w-full overflow-hidden bg-slate-100">
                                                            {sv.site_visit_photo_url ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPhotoPreview(sv)}
                                                                    className="relative h-full w-full text-left"
                                                                >
                                                                    <img
                                                                        src={sv.site_visit_photo_url}
                                                                        alt="Bukti Site Visit"
                                                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                                                    />
                                                                    <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-slate-900/75 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-xs">
                                                                        <Camera className="size-3" />
                                                                        Lihat Foto
                                                                    </span>
                                                                </button>
                                                            ) : (
                                                                <div className="flex h-full flex-col items-center justify-center gap-1 text-slate-400">
                                                                    {sv.is_weekend ? (
                                                                        <Sparkles className="size-5 text-amber-500" />
                                                                    ) : (
                                                                        <ImageIcon className="size-5 text-slate-300" />
                                                                    )}
                                                                    <span className="text-[11px] font-medium">
                                                                        {sv.is_weekend
                                                                            ? 'Kerja Akhir Pekan'
                                                                            : 'Tanpa foto bukti'}
                                                                    </span>
                                                                </div>
                                                            )}
                                                            <div className="absolute top-2.5 right-2.5">
                                                                <StatusPill
                                                                    status={resolvedStatus}
                                                                    isManual={isManualSiteVisit}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Card Info */}
                                                        <div className="p-3.5 text-xs">
                                                            <p className="font-num text-[10.5px] font-semibold text-slate-400">
                                                                {formatDateId(sv.date)} · {sv.check_in_time ?? '08:00'}–
                                                                {sv.check_out_time ?? 'Aktif'}
                                                            </p>
                                                            <div className="mt-1.5 flex items-center gap-2">
                                                                <MemberAvatar
                                                                    id={sv.user_id}
                                                                    name={sv.user_name}
                                                                    photoUrl={sv.user_photo_url}
                                                                    className={cn(
                                                                        'size-7',
                                                                        sv.is_weekend
                                                                            ? 'ring-1 ring-amber-200/80'
                                                                            : 'ring-1 ring-[#46797B]/20',
                                                                    )}
                                                                />
                                                                <div className="min-w-0">
                                                                    <p className="truncate text-[13px] font-semibold text-[#151A1C]">
                                                                        {sv.user_name}
                                                                    </p>
                                                                    <p className="truncate text-[11px] font-semibold text-[#46797B]">
                                                                        {sv.mode === 'site_visit'
                                                                            ? sv.site_visit_project_name || 'Proyek Lapangan'
                                                                            : 'Kerja Akhir Pekan'}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            {sv.notes && (
                                                                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                                                                    {sv.notes}
                                                                </p>
                                                            )}
                                                            {sv.is_weekend && (
                                                                <div className="mt-2">
                                                                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-medium text-amber-900 ring-1 ring-amber-200">
                                                                        <Lock className="size-2.5" />
                                                                        {sv.compensation_type === 'day_off_exchange'
                                                                            ? `Ganti Hari: ${sv.exchange_date || '—'}`
                                                                            : sv.compensation_type === 'none'
                                                                              ? 'Tanpa Kompensasi'
                                                                              : 'Uang Lembur Weekend'}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center justify-between gap-1.5 border-t border-slate-100 bg-slate-50/60 px-3.5 py-2.5">
                                                        {sv.check_in_lat != null && sv.check_in_lng != null ? (
                                                            <a
                                                                href={`https://www.google.com/maps?q=${sv.check_in_lat},${sv.check_in_lng}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#46797B] hover:underline"
                                                            >
                                                                <MapPin className="size-3" />
                                                                GPS
                                                            </a>
                                                        ) : (
                                                            <span className="text-[10.5px] text-slate-400">
                                                                {sv.employee_code}
                                                            </span>
                                                        )}

                                                        {isPending ? (
                                                            <div className="inline-flex items-center gap-1">
                                                                {sv.is_weekend && isSuperAdmin && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openWeekendOptionModal(sv)}
                                                                        className="rounded-full border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-50"
                                                                    >
                                                                        Opsi
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleSiteVisitAction(sv.id, 'approve')}
                                                                    className="rounded-full bg-emerald-600 px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-emerald-700"
                                                                >
                                                                    Setujui
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleSiteVisitAction(sv.id, 'reject')}
                                                                    className="rounded-full border border-rose-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-rose-600 hover:bg-rose-50"
                                                                >
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-400">
                                                                {sv.is_weekend && resolvedStatus === 'approved' && (
                                                                    <Lock className="size-2.5 text-emerald-600" />
                                                                )}
                                                                {resolvedStatus === 'approved' ? 'Terkunci' : 'Selesai'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-100 bg-slate-50/85 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                                                <th className="px-5 py-3">Karyawan</th>
                                                <th className="px-4 py-3">Tanggal &amp; Jam</th>
                                                <th className="px-4 py-3">Proyek / Jenis</th>
                                                <th className="px-4 py-3">Bukti / Kompensasi</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {pagedSiteVisits.length === 0 ? (
                                                <tr>
                                                    <td
                                                        colSpan={6}
                                                        className="px-5 py-12 text-center text-xs text-slate-400"
                                                    >
                                                        {statusFilter === 'pending'
                                                            ? 'Semua pengajuan Site Visit & Akhir Pekan sudah selesai diverifikasi ✓'
                                                            : 'Tidak ada data yang cocok dengan filter.'}
                                                    </td>
                                                </tr>
                                            ) : (
                                                pagedSiteVisits.map((sv) => {
                                                    const isPending =
                                                        sv.site_visit_status === 'pending' ||
                                                        sv.compensation_status === 'pending';
                                                    const resolvedStatus = resolveSiteVisitRowStatus(sv);
                                                    const isManualSiteVisit =
                                                        sv.mode === 'site_visit' && sv.site_visit_status === 'none';

                                                    return (
                                                        <tr
                                                            key={sv.id}
                                                            className="transition-colors hover:bg-[#F7FAFB]"
                                                        >
                                                            <td className="min-w-[215px] px-5 py-3.5">
                                                                <div className="flex items-center gap-3">
                                                                    <MemberAvatar
                                                                        id={sv.user_id}
                                                                        name={sv.user_name}
                                                                        photoUrl={sv.user_photo_url}
                                                                        className={cn(
                                                                            'size-8 text-[10.5px] font-bold',
                                                                            sv.is_weekend
                                                                                ? 'ring-1 ring-amber-200/80'
                                                                                : 'ring-1 ring-[#46797B]/20',
                                                                        )}
                                                                    />
                                                                    <div className="min-w-0">
                                                                        <p className="truncate text-[13px] font-semibold text-[#151A1C]">
                                                                            {sv.user_name}
                                                                        </p>
                                                                        <p className="truncate text-[11px] text-slate-400">
                                                                            <span className="font-mono font-semibold text-[#46797B]">
                                                                                {sv.employee_code}
                                                                            </span>{' '}
                                                                            · {sv.position}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="font-num whitespace-nowrap px-4 py-3.5">
                                                                <p className="font-semibold text-[#151A1C]">
                                                                    {formatDateId(sv.date)}
                                                                </p>
                                                                <p className="mt-0.5 text-[11px] text-slate-400">
                                                                    {sv.check_in_time ?? '08:00'} –{' '}
                                                                    {sv.check_out_time ?? 'Aktif'} WIB
                                                                </p>
                                                            </td>
                                                            <td className="max-w-md px-4 py-3.5">
                                                                <div className="flex flex-col gap-0.5">
                                                                    {sv.mode === 'site_visit' && (
                                                                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E5557]">
                                                                            <MapPin className="size-3.5 shrink-0 text-[#46797B]" />
                                                                            {sv.site_visit_project_name || 'Proyek Lapangan'}
                                                                        </span>
                                                                    )}
                                                                    {sv.is_weekend && (
                                                                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                                                                            <Sparkles className="size-3.5 shrink-0 text-amber-600" />
                                                                            Kerja Akhir Pekan
                                                                        </span>
                                                                    )}
                                                                    <span className="line-clamp-2 text-[11.5px] text-slate-500">
                                                                        {sv.notes || 'Kunjungan teknis lapangan'}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="px-4 py-3.5">
                                                                <div className="flex flex-col items-start gap-1.5">
                                                                    {sv.site_visit_photo_url && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setPhotoPreview(sv)}
                                                                            className="group/img relative overflow-hidden rounded-lg border border-slate-200 shadow-2xs"
                                                                            title="Klik untuk memperbesar foto"
                                                                        >
                                                                            <img
                                                                                src={sv.site_visit_photo_url}
                                                                                alt="Bukti Site Visit"
                                                                                className="h-11 w-20 object-cover transition group-hover/img:scale-105"
                                                                            />
                                                                        </button>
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
                                                                            {isPending && isSuperAdmin && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => openWeekendOptionModal(sv)}
                                                                                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-700 transition hover:border-[#46797B]/50 hover:bg-[#EAF2F3] hover:text-[#24494B]"
                                                                                >
                                                                                    <PencilLine className="size-2.5" />
                                                                                    Ubah Opsi
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                    {!sv.site_visit_photo_url && !sv.is_weekend && (
                                                                        <span className="text-[11px] text-slate-300">
                                                                            —
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="whitespace-nowrap px-4 py-3.5">
                                                                <StatusPill
                                                                    status={resolvedStatus}
                                                                    isManual={isManualSiteVisit}
                                                                />
                                                            </td>
                                                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                                {isPending ? (
                                                                    <div className="inline-flex items-center gap-1.5">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleSiteVisitAction(sv.id, 'approve')
                                                                            }
                                                                            className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white shadow-2xs transition hover:bg-emerald-700"
                                                                        >
                                                                            <Check className="size-3.5" />
                                                                            Setujui
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleSiteVisitAction(sv.id, 'reject')
                                                                            }
                                                                            className="inline-flex h-8 items-center gap-1 rounded-full border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                                                                        >
                                                                            <X className="size-3.5" />
                                                                            Tolak
                                                                        </button>
                                                                    </div>
                                                                ) : sv.is_weekend && resolvedStatus === 'approved' ? (
                                                                    <span
                                                                        title="Sudah disetujui & terkunci otomatis. Revisi darurat hanya lewat Rekap & Monitoring → Koreksi Absen."
                                                                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-500"
                                                                    >
                                                                        <Lock className="size-3 text-emerald-600" />
                                                                        Terkunci · Final
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-[11px] font-medium text-slate-400">
                                                                        Selesai diverifikasi
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )
                        )}

                        {/* Tab 2: Leave Requests (Izin / Cuti / Sakit / WFH / Terlambat) */}
                        {activeTab === 'leave' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/85 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Tipe</th>
                                            <th className="px-4 py-3">Rentang Tanggal</th>
                                            <th className="px-4 py-3">Durasi &amp; Skema</th>
                                            <th className="px-4 py-3">Alasan</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedLeaveRequests.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-5 py-12 text-center text-xs text-slate-400"
                                                >
                                                    {statusFilter === 'pending'
                                                        ? 'Tidak ada permohonan izin, cuti, WFH, atau terlambat yang menunggu ✓'
                                                        : 'Tidak ada data yang cocok dengan filter.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedLeaveRequests.map((lr) => (
                                                <tr key={lr.id} className="transition-colors hover:bg-[#F7FAFB]">
                                                    <td className="min-w-[205px] px-5 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <MemberAvatar
                                                                id={lr.user_id}
                                                                name={lr.user_name}
                                                                photoUrl={lr.user_photo_url}
                                                                className="size-8 text-[10.5px] font-bold ring-1 ring-[#46797B]/20"
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="truncate text-[13px] font-semibold text-[#151A1C]">
                                                                    {lr.user_name}
                                                                </p>
                                                                <p className="truncate text-[11px] text-slate-400">
                                                                    <span className="font-mono font-semibold text-[#46797B]">
                                                                        {lr.employee_code}
                                                                    </span>{' '}
                                                                    · {lr.position}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5">
                                                        {lr.type === 'wfh' ? (
                                                            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-200/80">
                                                                Izin WFH
                                                            </span>
                                                        ) : lr.type === 'izin_terlambat' ? (
                                                            <div className="flex flex-col items-start gap-1">
                                                                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
                                                                    Izin Terlambat
                                                                </span>
                                                                {lr.estimated_arrival_time && (
                                                                    <span className="font-num text-[10.5px] font-semibold text-amber-700">
                                                                        Est. {lr.estimated_arrival_time} WIB
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-purple-800 ring-1 ring-purple-200/80">
                                                                {lr.type}
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="font-num whitespace-nowrap px-4 py-3.5 font-medium text-slate-700">
                                                        {lr.type === 'izin_terlambat'
                                                            ? formatDateId(lr.start_date)
                                                            : `${formatDateId(lr.start_date)} – ${formatDateId(lr.end_date)}`}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        {lr.type === 'izin_terlambat' ? (
                                                            <>
                                                                <p className="font-semibold text-slate-800">
                                                                    {lr.late_compensation_mode === 'excused'
                                                                        ? 'Pulang Normal (Dimaafkan)'
                                                                        : lr.late_compensation_mode === 'accumulate'
                                                                          ? 'Ganti / Akumulasi Bulanan'
                                                                          : 'Pilih skema saat ACC'}
                                                                </p>
                                                                <p className="text-[11px] text-slate-400">
                                                                    Tidak memotong kuota cuti
                                                                </p>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <p className="font-num font-semibold text-slate-800">
                                                                    {lr.total_days} hari kerja
                                                                </p>
                                                                <p className="text-[11px] text-slate-400">
                                                                    {lr.type === 'wfh'
                                                                        ? 'Check-in WFH 9 jam'
                                                                        : `Kuota: ${lr.annual_leave_quota} hari/thn`}
                                                                </p>
                                                            </>
                                                        )}
                                                    </td>
                                                    <td className="max-w-xs px-4 py-3.5 text-slate-500">
                                                        {lr.reason}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5">
                                                        <StatusPill status={lr.status} />
                                                    </td>
                                                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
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
                                                                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[#162328] px-3 text-[11px] font-semibold text-white hover:bg-[#1E3B42]"
                                                                    >
                                                                        <Check className="size-3" />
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
                                                                        className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                                                    >
                                                                        <Check className="size-3" />
                                                                        ACC · Pulang Normal
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(lr.id, 'reject')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-full border border-rose-200 bg-white px-2.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                                                                    >
                                                                        <X className="size-3" />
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
                                                                        className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                                                                    >
                                                                        <Check className="size-3.5" />
                                                                        Setujui
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            handleLeaveAction(lr.id, 'reject')
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-full border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                                                    >
                                                                        <X className="size-3.5" />
                                                                        Tolak
                                                                    </button>
                                                                </div>
                                                            )
                                                        ) : (
                                                            <span className="text-[11px] font-medium text-slate-400">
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

                        {/* Tab 3: Overtime Approvals */}
                        {activeTab === 'overtime' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/85 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Proyek &amp; Tugas</th>
                                            <th className="px-4 py-3">Waktu Lembur</th>
                                            <th className="px-4 py-3">Durasi</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedOvertimes.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="px-5 py-12 text-center text-xs text-slate-400"
                                                >
                                                    {statusFilter === 'pending'
                                                        ? 'Tidak ada catatan lembur yang menunggu approval ✓'
                                                        : 'Tidak ada data lembur yang cocok dengan filter.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedOvertimes.map((ot) => (
                                                <tr key={ot.id} className="transition-colors hover:bg-[#F7FAFB]">
                                                    <td className="min-w-[205px] px-5 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <MemberAvatar
                                                                id={ot.user_id}
                                                                name={ot.user_name}
                                                                photoUrl={ot.user_photo_url}
                                                                className="size-8 text-[10.5px] font-bold ring-1 ring-amber-200/80"
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="truncate text-[13px] font-semibold text-[#151A1C]">
                                                                    {ot.user_name}
                                                                </p>
                                                                <p className="truncate text-[11px] text-slate-400">
                                                                    <span className="font-mono font-semibold text-[#46797B]">
                                                                        {ot.employee_code}
                                                                    </span>{' '}
                                                                    · {ot.position}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="max-w-md px-4 py-3.5">
                                                        <p className="font-semibold text-[#151A1C]">
                                                            {ot.project_name}
                                                        </p>
                                                        <p className="line-clamp-2 text-[11.5px] text-slate-500">
                                                            {ot.task_description || '—'}
                                                        </p>
                                                    </td>
                                                    <td className="font-num whitespace-nowrap px-4 py-3.5">
                                                        <p className="font-semibold text-[#151A1C]">
                                                            {formatDateId(ot.date)}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400">
                                                            {ot.start_time} – {ot.end_time} WIB
                                                        </p>
                                                    </td>
                                                    <td className="font-num whitespace-nowrap px-4 py-3.5">
                                                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                                                            +{Math.round((ot.duration_minutes / 60) * 10) / 10} jam
                                                        </span>
                                                        <p className="mt-1 text-[10.5px] text-slate-400">
                                                            {ot.duration_minutes} menit · {ot.source}
                                                        </p>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5">
                                                        <StatusPill status={ot.status} />
                                                    </td>
                                                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                        {ot.status === 'pending' ? (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleOvertimeAction(ot.id, 'approve')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                                                                >
                                                                    <Check className="size-3.5" />
                                                                    Setujui
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleOvertimeAction(ot.id, 'reject')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-full border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                                                >
                                                                    <X className="size-3.5" />
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-[11px] font-medium text-slate-400">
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

                        {/* Tab 4: Koreksi Presensi */}
                        {activeTab === 'adjustment' && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/85 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                                            <th className="px-5 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Tanggal &amp; Jenis</th>
                                            <th className="px-4 py-3">Jam Asli vs Koreksi</th>
                                            <th className="px-4 py-3">Alasan Pengajuan</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-5 py-3 text-right">Keputusan Admin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedAdjustments.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={6}
                                                    className="px-5 py-12 text-center text-xs text-slate-400"
                                                >
                                                    {statusFilter === 'pending'
                                                        ? 'Tidak ada pengajuan koreksi jam yang menunggu ✓'
                                                        : 'Belum ada pengajuan koreksi presensi.'}
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedAdjustments.map((adj) => (
                                                <tr key={adj.id} className="transition-colors hover:bg-[#F7FAFB]">
                                                    <td className="min-w-[205px] px-5 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <MemberAvatar
                                                                id={adj.user_id}
                                                                name={adj.user_name}
                                                                photoUrl={adj.user_photo_url}
                                                                className="size-8 text-[10.5px] font-bold ring-1 ring-violet-200/80"
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="truncate text-[13px] font-semibold text-[#151A1C]">
                                                                    {adj.user_name}
                                                                </p>
                                                                <p className="truncate text-[11px] text-slate-400">
                                                                    <span className="font-mono font-semibold text-[#46797B]">
                                                                        {adj.employee_code}
                                                                    </span>{' '}
                                                                    · {adj.position}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5">
                                                        <p className="font-num font-semibold text-[#151A1C]">
                                                            {formatDateId(adj.date)}
                                                        </p>
                                                        <span className="mt-1 inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                            {adj.adjustment_type === 'check_in'
                                                                ? 'Koreksi Jam Masuk'
                                                                : adj.adjustment_type === 'check_out'
                                                                  ? 'Koreksi Jam Pulang'
                                                                  : 'Absen Susulan Seharian'}
                                                        </span>
                                                    </td>
                                                    <td className="font-num whitespace-nowrap px-4 py-3.5">
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="text-slate-400">
                                                                Asli: {adj.check_in_time ?? '—'} – {adj.check_out_time ?? '—'}
                                                            </span>
                                                            <span className="font-semibold text-[#2E5557]">
                                                                Koreksi: {adj.adjusted_check_in_time ?? adj.check_in_time ?? '—'} –{' '}
                                                                {adj.adjusted_check_out_time ?? adj.check_out_time ?? '—'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="max-w-xs px-4 py-3.5 text-slate-500">
                                                        {adj.adjustment_reason || '—'}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3.5">
                                                        <StatusPill
                                                            status={
                                                                adj.adjustment_status === 'rejected'
                                                                    ? 'rejected'
                                                                    : adj.adjustment_status === 'approved'
                                                                      ? 'approved'
                                                                      : 'pending'
                                                            }
                                                        />
                                                    </td>
                                                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                        {adj.adjustment_status === 'pending' ? (
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleAdjustmentAction(adj.id, 'approve')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                                                                >
                                                                    <Check className="size-3.5" />
                                                                    Setujui
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleAdjustmentAction(adj.id, 'reject')
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1 rounded-full border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                                                >
                                                                    <X className="size-3.5" />
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <span className="text-[11px] font-medium text-slate-400">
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

                        {/* Clean Pagination Footer */}
                        {activeTotalFiltered > 0 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs">
                                <p className="font-num text-slate-500">
                                    Menampilkan{' '}
                                    <strong className="font-semibold text-[#151A1C]">
                                        {pageStart + 1}–{Math.min(pageEnd, activeTotalFiltered)}
                                    </strong>{' '}
                                    dari <strong className="font-semibold text-[#151A1C]">{activeTotalFiltered}</strong>{' '}
                                    data
                                </p>

                                {totalPages > 1 && (
                                    <div className="inline-flex items-center gap-1">
                                        <button
                                            type="button"
                                            disabled={safePage <= 1}
                                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                                            aria-label="Halaman sebelumnya"
                                        >
                                            <ChevronLeft className="size-3.5" />
                                        </button>
                                        <span className="font-num px-2.5 text-[11.5px] font-semibold text-slate-700">
                                            Hal {safePage} / {totalPages}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={safePage >= totalPages}
                                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                                            aria-label="Halaman berikutnya"
                                        >
                                            <ChevronRight className="size-3.5" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </section>
                </div>

                {/* Lightbox Modal: Site Visit Photo Proof Inspection */}
                {photoPreview && (
                    <div
                        onClick={() => setPhotoPreview(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                        >
                            <div className="flex items-start justify-between border-b border-slate-100 px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                    <MemberAvatar
                                        id={photoPreview.user_id}
                                        name={photoPreview.user_name}
                                        photoUrl={photoPreview.user_photo_url}
                                        className="size-9 ring-1 ring-[#46797B]/20"
                                    />
                                    <div>
                                        <p className="text-[10.5px] font-semibold tracking-[0.12em] text-[#46797B] uppercase">
                                            Bukti Foto Site Visit
                                        </p>
                                        <h3 className="mt-0.5 text-sm font-bold text-[#151A1C]">
                                            {photoPreview.user_name} ·{' '}
                                            {photoPreview.site_visit_project_name || 'Proyek Lapangan'}
                                        </h3>
                                        <p className="font-num text-[11px] text-slate-500">
                                            {formatDateId(photoPreview.date)} ({photoPreview.check_in_time ?? '—'} –{' '}
                                            {photoPreview.check_out_time ?? 'Aktif'} WIB)
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setPhotoPreview(null)}
                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            {photoPreview.site_visit_photo_url && (
                                <div className="bg-slate-950">
                                    <img
                                        src={photoPreview.site_visit_photo_url}
                                        alt="Foto Site Visit"
                                        className="max-h-[60vh] w-full object-contain"
                                    />
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs">
                                <p className="max-w-xs truncate text-slate-500">
                                    {photoPreview.notes || 'Kunjungan teknis lapangan'}
                                </p>
                                <div className="flex items-center gap-2">
                                    {photoPreview.check_in_lat != null && photoPreview.check_in_lng != null && (
                                        <a
                                            href={`https://www.google.com/maps?q=${photoPreview.check_in_lat},${photoPreview.check_in_lng}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex h-8 items-center gap-1 rounded-full border border-[#46797B]/30 bg-[#EAF2F3] px-3 font-semibold text-[#24494B] hover:brightness-95"
                                        >
                                            <MapPin className="size-3.5" />
                                            Buka Google Maps
                                            <ExternalLink className="size-3" />
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => setPhotoPreview(null)}
                                        className="h-8 rounded-full border border-slate-200 px-3.5 font-semibold text-slate-600 hover:bg-slate-50"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Modal: Koreksi Opsi Lembur Weekend (Pending Queue · Super Admin Only) */}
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
                                            <option value="approved">Approved (Langsung Setujui &amp; Terkunci)</option>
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
