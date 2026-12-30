import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Banknote,
    Building2,
    CalendarCheck,
    CalendarDays,
    Check,
    CheckCircle2,
    ChevronDown,
    ClockAlert,
    Copy,
    Download,
    HardHat,
    List,
    Lock,
    MessageCircle,
    PencilLine,
    Plus,
    Search,
    Send,
    SlidersHorizontal,
    Timer,
    Trash2,
    X,
} from 'lucide-react';
import { AppShell } from '@/Components/dashboard/app-shell';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type TodayLatePermit = {
    id: number;
    user_id: number;
    user_name: string;
    user_photo_url?: string | null;
    employee_code: string;
    estimated_arrival_time?: string | null;
    late_compensation_mode?: 'accumulate' | 'excused' | null;
    status: 'pending' | 'approved';
    reason: string;
};

type RecapRow = {
    user_id: number;
    name: string;
    photo_url?: string | null;
    employee_code: string;
    position: string;
    department: string;
    work_type?: 'kantor' | 'lapangan';
    join_date?: string | null;
    join_date_formatted?: string | null;
    payday_day?: number | null;
    payday_date?: string | null;
    payday_date_formatted?: string | null;
    payday_days_remaining?: number | null;
    payday_status?: 'today' | 'soon' | 'upcoming' | 'passed' | 'unset';
    tenure_label?: string;
    present_days: number;
    site_visit_days: number;
    kurang_jam_days: number;
    shortage_minutes: number;
    raw_shortage_minutes?: number;
    surplus_minutes?: number;
    offset_minutes?: number;
    net_shortage_minutes?: number;
    late_permit_count?: number;
    today_late_permit?: {
        id: number;
        estimated_arrival_time?: string | null;
        late_compensation_mode?: 'accumulate' | 'excused' | null;
        status: 'pending' | 'approved';
        reason: string;
    } | null;
    leave_days: number;
    ganti_hari_days: number;
    alpha_days: number;
    overtime_minutes?: number;
    overtime_hours: number;
    overtime_rate_per_hour?: number;
    overtime_amount?: number;
};

type PaydayScheduleRow = {
    user_id: number;
    name: string;
    photo_url?: string | null;
    employee_code: string;
    position: string;
    department: string;
    work_type?: 'kantor' | 'lapangan';
    join_date?: string | null;
    join_date_formatted?: string | null;
    payday_day?: number | null;
    payday_date?: string | null;
    payday_date_formatted?: string | null;
    payday_days_remaining?: number | null;
    payday_status?: 'today' | 'soon' | 'upcoming' | 'passed' | 'unset';
    tenure_label?: string;
    present_days?: number;
    site_visit_days?: number;
    net_shortage_minutes?: number;
    leave_days?: number;
    overtime_minutes?: number;
    overtime_hours?: number;
    overtime_rate_per_hour?: number;
    overtime_amount?: number;
};

type RecentLog = {
    id: number;
    user_id: number;
    user_name: string;
    user_photo_url?: string | null;
    employee_code: string;
    date: string;
    mode: 'office' | 'site_visit' | 'wfh';
    is_weekend?: boolean;
    compensation_type?: 'none' | 'overtime' | 'day_off_exchange';
    exchange_date?: string | null;
    compensation_status?: 'none' | 'pending' | 'approved' | 'rejected';
    check_in_time?: string | null;
    check_out_time?: string | null;
    actual_work_minutes?: number | null;
    shortage_minutes: number;
    status: string;
    notes?: string | null;
    site_visit_project_name?: string | null;
    site_visit_photo_url?: string | null;
    site_visit_status?: 'none' | 'pending' | 'approved' | 'rejected';
    check_in_lat?: number | null;
    check_in_lng?: number | null;
};

type OvertimeLog = {
    id: number;
    user_id: number;
    user_name: string;
    user_photo_url?: string | null;
    employee_code: string;
    project_id?: number | null;
    project_name: string;
    source: 'regular' | 'weekend' | 'manual';
    date: string;
    start_time: string;
    end_time: string;
    duration_minutes: number;
    task_description: string;
    status: 'approved' | 'pending' | 'rejected';
};

type MonthHolidayItem = {
    date: string;
    name: string;
    kind: 'national' | 'studio';
    source_label: string;
    event_id?: number;
};

type CustomHolidayItem = {
    id: number;
    title: string;
    description?: string | null;
    start_date: string;
    end_date: string;
    in_viewed_month: boolean;
};

interface Props {
    todayTracker: {
        office_present: number;
        site_visit: number;
        leave_or_exchange: number;
        not_yet_present: number;
        total_team: number;
    };
    todayHoliday?: MonthHolidayItem | null;
    monthHolidays?: Record<string, MonthHolidayItem>;
    customHolidays?: CustomHolidayItem[];
    todayLatePermits?: TodayLatePermit[];
    monthlyRecap: RecapRow[];
    paydaySchedule?: PaydayScheduleRow[];
    recentLogs: RecentLog[];
    overtimeLogs: OvertimeLog[];
    projects: Array<{ id: number; name: string }>;
    employees: Array<{ id: number; name: string; photo_url?: string | null; employee_code: string }>;
    filters: {
        month: number;
        year: number;
    };
}

const monthNames = [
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

const shortMonthNames = [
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

const shortDayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function formatRupiah(amount: number): string {
    return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(amount))}`;
}

function formatHoursId(minutes: number): string {
    const hrs = Math.round((minutes / 60) * 100) / 100;
    return hrs.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function formatOvertimeDateId(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const dt = new Date(y, m - 1, d);
    const dayName = shortDayNames[dt.getDay()] ?? '';
    const monName = shortMonthNames[m - 1] ?? '';
    return `${dayName}, ${String(d).padStart(2, '0')} ${monName} ${y}`;
}

function formatOvertimeDateShort(dateStr: string): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return dateStr;
    const monName = shortMonthNames[m - 1] ?? '';
    return `${String(d).padStart(2, '0')} ${monName}`;
}

function isIsoWeekend(dateStr: string): boolean {
    if (!dateStr) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return false;
    const dow = new Date(y, m - 1, d).getDay();
    return dow === 0 || dow === 6;
}

export default function AttendanceMonitoring({
    todayTracker,
    todayHoliday = null,
    monthHolidays = {},
    customHolidays = [],
    todayLatePermits = [],
    monthlyRecap,
    paydaySchedule = [],
    recentLogs,
    overtimeLogs = [],
    projects = [],
    employees,
    filters,
}: Props) {
    const { auth, flash } = usePage<PageProps>().props;
    const isAdmin = auth?.user?.role === 'super_admin' || auth?.user?.role === 'admin';
    const initialRole = isAdmin ? 'admin' : 'karyawan';

    const [adjustModalOpen, setAdjustModalOpen] = useState(false);
    const [adjustTab, setAdjustTab] = useState<'attendance' | 'overtime'>('attendance');
    const [logTab, setLogTab] = useState<'attendance' | 'overtime'>('attendance');
    const [attendanceView, setAttendanceView] = useState<'calendar' | 'table'>('calendar');
    const [recapSearch, setRecapSearch] = useState('');
    const [recapWorkType, setRecapWorkType] = useState<'all' | 'kantor' | 'lapangan'>('all');
    const [showPaydayDetail, setShowPaydayDetail] = useState(true);
    const [selectedCell, setSelectedCell] = useState<{
        employee: RecapRow;
        dateStr: string;
        dayLabel: string;
        log: RecentLog | null;
    } | null>(null);
    const [holidayModalOpen, setHolidayModalOpen] = useState(false);

    const todayStr = new Date().toISOString().slice(0, 10);

    const holidayForm = useForm({
        title: '',
        start_date: todayStr,
        end_date: '',
        description: '',
    });

    const monthHolidaysList = useMemo(
        () => Object.values(monthHolidays).sort((a, b) => a.date.localeCompare(b.date)),
        [monthHolidays],
    );

    const monthNationalHolidays = useMemo(
        () => monthHolidaysList.filter((h) => h.kind === 'national'),
        [monthHolidaysList],
    );

    const handleHolidaySubmit = (e: React.FormEvent) => {
        e.preventDefault();
        holidayForm.post(route('attendance.monitoring.holidays.store'), {
            preserveScroll: true,
            onSuccess: () => {
                holidayForm.reset('title', 'end_date', 'description');
            },
        });
    };

    const handleDeleteHoliday = (item: CustomHolidayItem) => {
        if (!window.confirm(`Hapus libur dadakan "${item.title}" (${item.start_date})?`)) {
            return;
        }
        router.delete(route('attendance.monitoring.holidays.destroy', item.id), {
            preserveScroll: true,
        });
    };

    const weekdayShorts = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];
    const daysInMonth = useMemo(() => {
        const count = new Date(filters.year, filters.month, 0).getDate();
        return Array.from({ length: count }, (_, idx) => {
            const day = idx + 1;
            const dateObj = new Date(filters.year, filters.month - 1, day);
            const dateStr = `${filters.year}-${String(filters.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dow = dateObj.getDay();
            return {
                day,
                dateStr,
                dow,
                shortDay: weekdayShorts[dow],
                isToday: dateStr === todayStr,
            };
        });
    }, [filters.year, filters.month, todayStr]);

    const attendanceLookup = useMemo(() => {
        const map = new Map<string, RecentLog>();
        for (const log of recentLogs) {
            map.set(`${log.user_id}-${log.date}`, log);
        }
        return map;
    }, [recentLogs]);

    const getCellBadge = (log: RecentLog) => {
        if (log.status === 'alpha') {
            return { code: 'A', label: 'Alpha', cls: 'bg-rose-100 text-rose-800 ring-rose-300' };
        }
        if (log.status === 'izin') {
            return { code: 'I', label: 'Izin', cls: 'bg-purple-100 text-purple-800 ring-purple-300' };
        }
        if (log.status === 'sakit') {
            return { code: 'S', label: 'Sakit', cls: 'bg-purple-100 text-purple-800 ring-purple-300' };
        }
        if (log.status === 'cuti') {
            return { code: 'C', label: 'Cuti', cls: 'bg-purple-100 text-purple-800 ring-purple-300' };
        }
        if (log.status === 'ganti_hari') {
            return { code: 'GH', label: 'Ganti Hari', cls: 'bg-indigo-100 text-indigo-800 ring-indigo-300' };
        }
        if (log.status === 'kurang_jam') {
            return { code: 'KJ', label: 'Kurang Jam', cls: 'bg-orange-100 text-orange-800 ring-orange-300' };
        }
        if (log.mode === 'site_visit' || log.status === 'site_visit') {
            return { code: 'SV', label: 'Site Visit', cls: 'bg-amber-100 text-amber-900 ring-amber-300' };
        }
        if (log.mode === 'wfh') {
            return { code: 'WFH', label: 'WFH', cls: 'bg-sky-100 text-sky-800 ring-sky-300' };
        }
        return { code: 'H', label: 'Hadir', cls: 'bg-emerald-100 text-emerald-800 ring-emerald-300' };
    };

    // WA Overtime Recap Modal state
    const [waModalOpen, setWaModalOpen] = useState(false);
    const [waTargetUserId, setWaTargetUserId] = useState<string>('all');
    const [waIncludePending, setWaIncludePending] = useState(false);
    const [waIncludeNominal, setWaIncludeNominal] = useState(true);
    const [waIncludeAttendance, setWaIncludeAttendance] = useState(false);
    const [waDraftText, setWaDraftText] = useState('');
    const [waCopied, setWaCopied] = useState(false);

    const employeesWithAnyOvertime = useMemo(() => {
        const set = new Set<number>();
        overtimeLogs.forEach((ot) => {
            if (ot.status !== 'rejected') {
                set.add(ot.user_id);
            }
        });
        return set;
    }, [overtimeLogs]);

    const waComputedRecap = useMemo(() => {
        const periodLabel = `${monthNames[filters.month - 1]} ${filters.year}`;
        const allowedStatuses = waIncludePending ? ['approved', 'pending'] : ['approved'];

        const filteredLogs = overtimeLogs
            .filter((ot) => allowedStatuses.includes(ot.status))
            .slice()
            .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));

        if (waTargetUserId === 'all') {
            const perEmployee = monthlyRecap
                .map((emp) => {
                    const logs = filteredLogs.filter((ot) => ot.user_id === emp.user_id);
                    const totalMinutes = logs.reduce((sum, l) => sum + (l.duration_minutes || 0), 0);
                    const rate = emp.overtime_rate_per_hour ?? 25000;
                    const hoursExact = Math.round((totalMinutes / 60) * 100) / 100;
                    const amount = Math.round(hoursExact * rate);
                    return { emp, logs, totalMinutes, rate, amount };
                })
                .filter((item) => item.logs.length > 0);

            const grandMinutes = perEmployee.reduce((sum, i) => sum + i.totalMinutes, 0);
            const grandSessions = perEmployee.reduce((sum, i) => sum + i.logs.length, 0);
            const grandAmount = perEmployee.reduce((sum, i) => sum + i.amount, 0);

            const statusNote = waIncludePending ? 'Approved & Pending' : 'Disetujui / Approved';
            const lines: string[] = [
                `*REKAP LEMBUR TIM — ${periodLabel.toUpperCase()}*`,
                `*RIM Projects* (${statusNote})`,
                '',
            ];

            if (perEmployee.length === 0) {
                lines.push(`Belum ada data lembur (${statusNote}) pada periode ${periodLabel}.`);
            } else {
                perEmployee.forEach((item, idx) => {
                    const nominalPart = waIncludeNominal ? ` | *${formatRupiah(item.amount)}*` : '';
                    const paydayPart =
                        waIncludeAttendance && item.emp.payday_day
                            ? ` · Gajian Tgl ${String(item.emp.payday_day).padStart(2, '0')} · Hadir ${item.emp.present_days} hr`
                            : waIncludeAttendance
                              ? ` · Hadir ${item.emp.present_days} hr`
                              : '';
                    lines.push(
                        `${idx + 1}. *${item.emp.name}* (${item.emp.position})${paydayPart}`,
                        `   Total: *${formatHoursId(item.totalMinutes)} jam* (${item.logs.length}x lembur)${nominalPart}`,
                    );
                    item.logs.forEach((l) => {
                        const pendingTag = l.status === 'pending' ? ' [Pending]' : '';
                        const desc = l.task_description ? ` — ${l.task_description}` : '';
                        lines.push(
                            `   • ${formatOvertimeDateShort(l.date)} (${l.start_time}–${l.end_time} · ${formatHoursId(l.duration_minutes)} jam)${pendingTag}: ${l.project_name}${desc}`,
                        );
                    });
                    lines.push('');
                });

                lines.push(
                    '----------------------------------------',
                    `Total Karyawan : ${perEmployee.length} orang (${grandSessions}x lembur)`,
                    `Total Durasi   : *${formatHoursId(grandMinutes)} jam* (${grandMinutes} mnt)`,
                );
                if (waIncludeNominal) {
                    lines.push(`*Grand Total   : ${formatRupiah(grandAmount)}*`);
                }
            }

            return {
                sessions: grandSessions,
                totalMinutes: grandMinutes,
                totalAmount: grandAmount,
                text: lines.join('\n'),
            };
        }

        const emp = monthlyRecap.find((r) => String(r.user_id) === waTargetUserId);
        if (!emp) {
            return { sessions: 0, totalMinutes: 0, totalAmount: 0, text: '' };
        }

        const logs = filteredLogs.filter((ot) => ot.user_id === emp.user_id);
        const totalMinutes = logs.reduce((sum, l) => sum + (l.duration_minutes || 0), 0);
        const rate = emp.overtime_rate_per_hour ?? 25000;
        const hoursExact = Math.round((totalMinutes / 60) * 100) / 100;
        const totalAmount = Math.round(hoursExact * rate);
        const statusNote = waIncludePending ? 'Approved & Pending' : 'Disetujui';
        const netShortage = emp.net_shortage_minutes ?? emp.shortage_minutes ?? 0;

        const lines: string[] = [
            `*REKAP LEMBUR KARYAWAN — ${periodLabel.toUpperCase()}*`,
            '*RIM Projects*',
            '',
            `Nama    : *${emp.name}* (${emp.employee_code})`,
            `Jabatan : ${emp.position} — ${emp.department}`,
        ];

        if (waIncludeAttendance) {
            if (emp.payday_date_formatted) {
                lines.push(`Gajian  : *${emp.payday_date_formatted}* (Tgl ${String(emp.payday_day).padStart(2, '0')})`);
            }
            lines.push(
                `Hadir   : ${emp.present_days} hari (${emp.site_visit_days} site visit · ${emp.leave_days} izin/cuti · Sisa kurang jam: ${netShortage} mnt)`,
            );
        }

        lines.push('', `*Rincian Lembur (${statusNote}):*`);

        if (logs.length === 0) {
            lines.push(`Belum ada data lembur (${statusNote}) pada periode ${periodLabel}.`);
        } else {
            logs.forEach((l, idx) => {
                const pendingTag = l.status === 'pending' ? ' [Pending]' : '';
                lines.push(
                    `${idx + 1}. ${formatOvertimeDateId(l.date)} (${l.start_time}–${l.end_time} WIB)${pendingTag}`,
                    `   • Durasi    : ${formatHoursId(l.duration_minutes)} jam (${l.duration_minutes} mnt)`,
                    `   • Proyek    : ${l.project_name}`,
                );
                if (l.task_description) {
                    lines.push(`   • Pekerjaan : ${l.task_description}`);
                }
            });

            lines.push(
                '',
                '----------------------------------------',
                `Total Sesi   : ${logs.length}x lembur`,
                `Total Durasi : *${formatHoursId(totalMinutes)} jam* (${totalMinutes} mnt)`,
            );
            if (waIncludeNominal) {
                lines.push(
                    `Tarif Lembur : ${formatRupiah(rate)} / jam`,
                    `*Total Lembur: ${formatRupiah(totalAmount)}*`,
                );
            }
        }

        return {
            sessions: logs.length,
            totalMinutes,
            totalAmount,
            text: lines.join('\n'),
        };
    }, [
        filters.month,
        filters.year,
        monthlyRecap,
        overtimeLogs,
        waIncludeAttendance,
        waIncludeNominal,
        waIncludePending,
        waTargetUserId,
    ]);

    useEffect(() => {
        if (waModalOpen) {
            setWaDraftText(waComputedRecap.text);
            setWaCopied(false);
        }
    }, [waModalOpen, waComputedRecap.text]);

    const openWaOvertimeModal = (
        userId?: number,
        options?: { forceAll?: boolean; includeAttendance?: boolean },
    ) => {
        if (userId) {
            setWaTargetUserId(String(userId));
        } else if (options?.forceAll) {
            setWaTargetUserId('all');
        } else {
            const firstWithOt = monthlyRecap.find((r) => employeesWithAnyOvertime.has(r.user_id));
            setWaTargetUserId(firstWithOt ? String(firstWithOt.user_id) : 'all');
        }
        setWaIncludeAttendance(Boolean(options?.includeAttendance));
        setWaCopied(false);
        setWaModalOpen(true);
    };

    const handleCopyWaText = async () => {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(waDraftText);
            } else {
                const ta = document.createElement('textarea');
                ta.value = waDraftText;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            setWaCopied(true);
            setTimeout(() => setWaCopied(false), 2500);
        } catch {
            // ignore clipboard failure
        }
    };

    const handleOpenWhatsAppRecap = () => {
        const url = `https://wa.me/?text=${encodeURIComponent(waDraftText)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    // Form 1: Attendance Adjustment (with optional overtime minutes)
    const adjustForm = useForm({
        adjust_type: 'attendance',
        user_id: employees[0]?.id ?? 1,
        date: todayStr,
        mode: 'office' as 'office' | 'site_visit' | 'wfh',
        status: 'hadir' as
            | 'hadir'
            | 'kurang_jam'
            | 'izin'
            | 'sakit'
            | 'cuti'
            | 'alpha'
            | 'site_visit'
            | 'ganti_hari',
        check_in_time: '08:00',
        check_out_time: '17:00',
        overtime_minutes: 0,
        overtime_project_id: projects[0]?.id ?? '',
        is_weekend: isIsoWeekend(todayStr),
        compensation_type: 'overtime' as 'none' | 'overtime' | 'day_off_exchange',
        exchange_date: '',
        compensation_status: 'approved' as 'none' | 'pending' | 'approved' | 'rejected',
        notes: '',
    });

    // Form 2: Dedicated Overtime Manual Input / Correction
    const overtimeAdjustForm = useForm({
        adjust_type: 'overtime',
        overtime_id: null as number | null,
        user_id: employees[0]?.id ?? 1,
        date: todayStr,
        project_id: projects[0]?.id ?? '',
        start_time: '19:00',
        duration_minutes: 120,
        status: 'approved' as 'approved' | 'pending' | 'rejected',
        task_description: '',
    });

    const openAttendanceAdjust = (
        userId?: number,
        presetDate?: string,
        existingLog?: RecentLog | null,
    ) => {
        if (existingLog) {
            const logIsWeekend = Boolean(existingLog.is_weekend) || isIsoWeekend(existingLog.date);
            adjustForm.setData({
                adjust_type: 'attendance',
                user_id: existingLog.user_id,
                date: existingLog.date,
                mode: existingLog.mode,
                status: existingLog.status as typeof adjustForm.data.status,
                check_in_time: existingLog.check_in_time || '08:00',
                check_out_time: existingLog.check_out_time || '17:00',
                overtime_minutes: 0,
                overtime_project_id: projects[0]?.id ?? '',
                is_weekend: logIsWeekend,
                compensation_type: existingLog.compensation_type || (logIsWeekend ? 'overtime' : 'none'),
                exchange_date: existingLog.exchange_date || '',
                compensation_status:
                    existingLog.compensation_status && existingLog.compensation_status !== 'none'
                        ? existingLog.compensation_status
                        : 'approved',
                notes: existingLog.notes || '',
            });
        } else {
            const targetDate = presetDate || adjustForm.data.date || todayStr;
            const dateIsWeekend = isIsoWeekend(targetDate);
            adjustForm.setData((prev) => ({
                ...prev,
                user_id: userId ?? prev.user_id,
                date: targetDate,
                is_weekend: dateIsWeekend,
                compensation_type: dateIsWeekend ? (prev.compensation_type === 'none' ? 'overtime' : prev.compensation_type) : 'none',
                compensation_status: dateIsWeekend ? 'approved' : 'none',
            }));
        }
        setAdjustTab('attendance');
        setAdjustModalOpen(true);
    };

    const filteredRecap = useMemo(() => {
        const q = recapSearch.trim().toLowerCase();
        return monthlyRecap.filter((row) => {
            if (recapWorkType !== 'all' && (row.work_type ?? 'kantor') !== recapWorkType) {
                return false;
            }
            if (!q) return true;
            return (
                row.name.toLowerCase().includes(q) ||
                row.employee_code.toLowerCase().includes(q) ||
                row.position.toLowerCase().includes(q) ||
                row.department.toLowerCase().includes(q)
            );
        });
    }, [monthlyRecap, recapSearch, recapWorkType]);

    const recapTotals = useMemo(() => {
        return filteredRecap.reduce(
            (acc, row) => {
                acc.present += row.present_days;
                acc.siteVisit += row.site_visit_days;
                acc.netShortage += row.net_shortage_minutes ?? row.shortage_minutes;
                acc.leave += row.leave_days;
                acc.gantiHari += row.ganti_hari_days;
                acc.overtimeMinutes += row.overtime_minutes ?? Math.round(row.overtime_hours * 60);
                acc.overtimeAmount += row.overtime_amount ?? 0;
                return acc;
            },
            {
                present: 0,
                siteVisit: 0,
                netShortage: 0,
                leave: 0,
                gantiHari: 0,
                overtimeMinutes: 0,
                overtimeAmount: 0,
            },
        );
    }, [filteredRecap]);

    const effectivePaydaySchedule = useMemo(() => {
        if (paydaySchedule.length > 0) return paydaySchedule;
        return [...monthlyRecap]
            .sort((a, b) => (a.payday_day ?? 99) - (b.payday_day ?? 99))
            .map((r) => ({
                user_id: r.user_id,
                name: r.name,
                photo_url: r.photo_url,
                employee_code: r.employee_code,
                position: r.position,
                department: r.department,
                work_type: r.work_type,
                join_date: r.join_date,
                join_date_formatted: r.join_date_formatted,
                payday_day: r.payday_day,
                payday_date: r.payday_date,
                payday_date_formatted: r.payday_date_formatted,
                payday_days_remaining: r.payday_days_remaining,
                payday_status: r.payday_status,
                tenure_label: r.tenure_label,
                present_days: r.present_days,
                site_visit_days: r.site_visit_days,
                net_shortage_minutes: r.net_shortage_minutes ?? r.shortage_minutes,
                leave_days: r.leave_days,
                overtime_minutes: r.overtime_minutes,
                overtime_hours: r.overtime_hours,
                overtime_rate_per_hour: r.overtime_rate_per_hour,
                overtime_amount: r.overtime_amount,
            }));
    }, [paydaySchedule, monthlyRecap]);

    const upcomingPaydayCount = useMemo(
        () => effectivePaydaySchedule.filter((p) => p.payday_status === 'today' || p.payday_status === 'soon').length,
        [effectivePaydaySchedule],
    );

    const openOvertimeAdjust = (userId?: number, existingOt?: OvertimeLog) => {
        if (existingOt) {
            overtimeAdjustForm.setData({
                adjust_type: 'overtime',
                overtime_id: existingOt.id,
                user_id: existingOt.user_id,
                date: existingOt.date,
                project_id: existingOt.project_id ?? projects[0]?.id ?? '',
                start_time: existingOt.start_time || '19:00',
                duration_minutes: existingOt.duration_minutes,
                status: existingOt.status,
                task_description: existingOt.task_description.replace(/^\[Koreksi Admin\]\s*/, ''),
            });
        } else {
            overtimeAdjustForm.setData({
                adjust_type: 'overtime',
                overtime_id: null,
                user_id: userId ?? employees[0]?.id ?? 1,
                date: todayStr,
                project_id: projects[0]?.id ?? '',
                start_time: '19:00',
                duration_minutes: 120,
                status: 'approved',
                task_description: '',
            });
        }
        setAdjustTab('overtime');
        setAdjustModalOpen(true);
    };

    const handleFilterChange = (nextMonth: number, nextYear: number) => {
        router.get(
            route('attendance.monitoring'),
            { month: nextMonth, year: nextYear },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleAttendanceAdjustSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        adjustForm.post(route('attendance.monitoring.adjust'), {
            preserveScroll: true,
            onSuccess: () => {
                setAdjustModalOpen(false);
                adjustForm.reset('notes', 'overtime_minutes');
            },
        });
    };

    const handleOvertimeAdjustSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        overtimeAdjustForm.post(route('attendance.monitoring.adjust'), {
            preserveScroll: true,
            onSuccess: () => {
                setAdjustModalOpen(false);
                overtimeAdjustForm.reset('task_description', 'overtime_id');
            },
        });
    };

    const trackerCards = [
        {
            label: 'Hadir di Kantor Hari Ini',
            value: String(todayTracker.office_present),
            suffix: `/${todayTracker.total_team}`,
            hint: 'Staf hadir dalam radius GPS studio',
            icon: Building2,
            ratio:
                todayTracker.total_team > 0
                    ? todayTracker.office_present / todayTracker.total_team
                    : 0,
        },
        {
            label: 'Site Visit Lapangan',
            value: String(todayTracker.site_visit),
            suffix: 'tim',
            hint: 'Sedang bertugas di lokasi proyek',
            icon: HardHat,
            ratio:
                todayTracker.total_team > 0
                    ? todayTracker.site_visit / todayTracker.total_team
                    : 0,
        },
        {
            label: 'Izin / Cuti / Ganti Hari',
            value: String(todayTracker.leave_or_exchange),
            suffix: 'orang',
            hint: 'Status terkunci & tidak dihitung alpha',
            icon: CalendarCheck,
            ratio:
                todayTracker.total_team > 0
                    ? todayTracker.leave_or_exchange / todayTracker.total_team
                    : 0,
        },
        {
            label: 'Belum Check-in',
            value: String(todayTracker.not_yet_present),
            suffix: 'orang',
            hint: 'Belum tercatat absensi hari ini',
            icon: ClockAlert,
            ratio:
                todayTracker.total_team > 0
                    ? todayTracker.not_yet_present / todayTracker.total_team
                    : 0,
        },
    ];

    return (
        <>
            <Head title="Rekap & Monitoring" />
            <AppShell initialRole={initialRole} initialActive="presensi-rekap">
                <div className="mx-auto flex max-w-[1400px] flex-col gap-5">
                    {/* Editorial Header */}
                    <div className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
                        <div className="flex flex-col gap-1">
                            <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#46797B] uppercase">
                                Live Tracker &amp; Rekap Bulanan Payroll
                            </p>
                            <h1 className="text-[24px] font-medium tracking-tight text-[#151A1C] sm:text-[28px]">
                                Rekap &amp; Monitoring Tim
                            </h1>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => openAttendanceAdjust()}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-[#151A1C] shadow-sm transition-colors hover:bg-[#EAF2F3] hover:text-[#24494B]"
                            >
                                <PencilLine className="size-3.5 text-[#46797B]" />
                                Koreksi Absen
                            </button>
                            <button
                                type="button"
                                onClick={() => openOvertimeAdjust()}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-[#151A1C] shadow-sm transition-colors hover:bg-[#EAF2F3] hover:text-[#24494B]"
                            >
                                <Timer className="size-3.5 text-[#46797B]" />
                                Input Lembur
                            </button>
                            <button
                                type="button"
                                onClick={() => openWaOvertimeModal()}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 text-xs font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-100"
                            >
                                <MessageCircle className="size-3.5 text-emerald-700" />
                                Rekap WA Lembur
                            </button>
                            <a
                                href={route('attendance.monitoring.export', {
                                    month: filters.month,
                                    year: filters.year,
                                })}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#131C20] via-[#1B353C] to-[#46797B] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
                            >
                                <Download className="size-3.5" />
                                Ekspor CSV
                            </a>
                        </div>
                    </div>

                    {flash?.success && (
                        <div className="flex items-center gap-2.5 rounded-[18px] border border-emerald-200/80 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-800 shadow-sm">
                            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                            <span>{flash.success}</span>
                        </div>
                    )}

                    {todayHoliday && (
                        <div className="flex items-center gap-2.5 rounded-[18px] border border-rose-200/80 bg-rose-50/90 px-4 py-3 text-xs font-medium text-rose-900 shadow-sm">
                            <Lock className="size-4 shrink-0 text-rose-600" />
                            <span>
                                <strong>{todayHoliday.source_label}: {todayHoliday.name}</strong> — Sistem absensi terkunci otomatis hari ini untuk seluruh karyawan.
                            </span>
                        </div>
                    )}

                    {/* 4 Live Tracker Cards */}
                    <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                        {trackerCards.map((m) => {
                            const Icon = m.icon;
                            return (
                                <div
                                    key={m.label}
                                    className="flex flex-col gap-2.5 rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <p className="text-[12px] font-medium text-slate-500">
                                            {m.label}
                                        </p>
                                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                                            <Icon className="size-4" />
                                        </span>
                                    </div>
                                    <p className="flex items-baseline gap-1.5">
                                        <span className="text-[26px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                            {m.value}
                                        </span>
                                        <span className="text-xs text-slate-400">{m.suffix}</span>
                                    </p>
                                    <div className="h-1.5 overflow-hidden rounded-full bg-[#EAF2F3]">
                                        <div
                                            className="h-full rounded-full bg-gradient-to-r from-[#1E3B42] to-[#46797B]"
                                            style={{ width: `${Math.min(100, m.ratio * 100)}%` }}
                                        />
                                    </div>
                                    <p className="text-[11px] text-slate-400">{m.hint}</p>
                                </div>
                            );
                        })}
                    </section>

                    {/* Today's Late Permits Live Strip */}
                    {todayLatePermits.length > 0 && (
                        <section className="rounded-xl border border-amber-300/80 bg-amber-50/75 px-4 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-semibold text-amber-950">
                                    <ClockAlert className="size-4 text-amber-700" />
                                    <span>
                                        Izin Terlambat Hari Ini ({todayLatePermits.length} karyawan)
                                    </span>
                                </div>
                                <a
                                    href={route('attendance.approvals')}
                                    className="text-xs font-medium text-amber-900 underline hover:text-amber-950"
                                >
                                    Kelola di Pusat Approval →
                                </a>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2">
                                {todayLatePermits.map((lp) => (
                                    <div
                                        key={lp.id}
                                        className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-white/90 px-3 py-1.5 text-xs"
                                    >
                                        <MemberAvatar
                                            id={lp.user_id}
                                            name={lp.user_name}
                                            photoUrl={lp.user_photo_url}
                                            className="size-6 ring-1 ring-amber-200/80"
                                        />
                                        <span className="font-semibold text-foreground">{lp.user_name}</span>
                                        {lp.estimated_arrival_time && (
                                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
                                                Est. {lp.estimated_arrival_time} WIB
                                            </span>
                                        )}
                                        <span
                                            className={cn(
                                                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                                lp.status === 'approved'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : 'bg-amber-200/80 text-amber-950',
                                            )}
                                        >
                                            {lp.status === 'approved'
                                                ? lp.late_compensation_mode === 'excused'
                                                    ? 'ACC · Pulang Normal'
                                                    : 'ACC · Akumulasi'
                                                : 'Menunggu ACC'}
                                        </span>
                                        <span className="max-w-[220px] truncate text-[11px] text-muted-foreground">
                                            “{lp.reason}”
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Monthly Recap Table — Polished Executive Layout */}
                    <section className="flex flex-col overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)] xl:overflow-visible">
                        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-[15px] font-bold tracking-tight text-[#151A1C]">
                                        Rekapitulasi Kehadiran &amp; Lembur Bulanan
                                    </h2>
                                    <span className="font-num rounded-full bg-[#EAF2F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#2E5557]">
                                        {filteredRecap.length} staf
                                    </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-400">
                                    Ringkasan kehadiran, akumulasi kurang jam, dan jam lembur disetujui per karyawan
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={recapSearch}
                                        onChange={(e) => setRecapSearch(e.target.value)}
                                        placeholder="Cari nama / NIK..."
                                        className="h-8 w-40 rounded-full border border-slate-200/80 bg-[#F6F8F9] pr-3 pl-8 text-xs text-[#151A1C] outline-none placeholder:text-slate-400 focus:border-[#46797B] focus:bg-white sm:w-44"
                                    />
                                </div>

                                <div className="inline-flex rounded-full bg-[#F6F8F9] p-0.5 text-[11px] font-semibold ring-1 ring-slate-200/70">
                                    {(
                                        [
                                            { key: 'all', label: 'Semua' },
                                            { key: 'kantor', label: 'Kantor' },
                                            { key: 'lapangan', label: 'Lapangan' },
                                        ] as const
                                    ).map((tab) => (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setRecapWorkType(tab.key)}
                                            className={cn(
                                                'rounded-full px-2.5 py-1 transition',
                                                recapWorkType === tab.key
                                                    ? 'bg-white text-[#151A1C] shadow-xs'
                                                    : 'text-slate-500 hover:text-[#151A1C]',
                                            )}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <SlidersHorizontal className="size-3.5 text-slate-400" />
                                    <select
                                        value={filters.month}
                                        onChange={(e) =>
                                            handleFilterChange(Number(e.target.value), filters.year)
                                        }
                                        className="h-8 rounded-full border border-slate-200/80 bg-[#F6F8F9] px-3 text-xs font-medium text-[#151A1C] outline-none focus:border-[#46797B]"
                                    >
                                        {monthNames.map((name, idx) => (
                                            <option key={name} value={idx + 1}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                    <select
                                        value={filters.year}
                                        onChange={(e) =>
                                            handleFilterChange(filters.month, Number(e.target.value))
                                        }
                                        className="h-8 rounded-full border border-slate-200/80 bg-[#F6F8F9] px-3 text-xs font-medium text-[#151A1C] outline-none focus:border-[#46797B]"
                                    >
                                        {[2025, 2026, 2027].map((yr) => (
                                            <option key={yr} value={yr}>
                                                {yr}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto xl:overflow-visible">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-slate-100 bg-slate-50/85 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                                        <th className="px-5 py-3">Karyawan</th>
                                        <th className="px-3.5 py-3">Divisi &amp; Tipe</th>
                                        <th className="px-3.5 py-3 text-center">Hadir</th>
                                        <th className="px-3.5 py-3 text-center">Site Visit</th>
                                        <th className="px-3.5 py-3 text-center">Saldo / Kurang Jam</th>
                                        <th className="px-3.5 py-3 text-center">Izin / Cuti</th>
                                        <th className="px-3.5 py-3 text-center">Ganti Hari</th>
                                        <th className="px-3.5 py-3 text-center">Lembur Approved</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRecap.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={9}
                                                className="px-5 py-10 text-center text-xs text-slate-400"
                                            >
                                                Tidak ada karyawan yang cocok dengan filter pencarian.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredRecap.map((row, idx) => {
                                            const raw = row.raw_shortage_minutes ?? row.shortage_minutes;
                                            const offset = row.offset_minutes ?? 0;
                                            const net = row.net_shortage_minutes ?? row.shortage_minutes;
                                            const lateCount = row.late_permit_count ?? 0;
                                            const openUpward =
                                                filteredRecap.length > 2 && idx >= filteredRecap.length - 2;

                                            return (
                                                <tr
                                                    key={row.user_id}
                                                    className="group transition-colors hover:bg-[#F7FAFB]"
                                                >
                                                    <td className="min-w-[240px] px-5 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <MemberAvatar
                                                                id={row.user_id}
                                                                name={row.name}
                                                                photoUrl={row.photo_url}
                                                                className={cn(
                                                                    'size-9 text-[11px] font-bold tracking-tight',
                                                                    row.work_type === 'lapangan'
                                                                        ? 'ring-1 ring-amber-200/80'
                                                                        : 'ring-1 ring-[#46797B]/20',
                                                                )}
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="truncate text-[13px] font-semibold text-[#151A1C]">
                                                                    {row.name}
                                                                </p>
                                                                <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                                                    <span className="font-mono font-semibold text-[#46797B]">
                                                                        {row.employee_code}
                                                                    </span>{' '}
                                                                    · {row.position}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    <td className="whitespace-nowrap px-3.5 py-3.5">
                                                        <p className="text-xs font-medium text-slate-700">
                                                            {row.department}
                                                        </p>
                                                        <span
                                                            className={cn(
                                                                'mt-0.5 inline-flex rounded-md px-1.5 py-px text-[10px] font-semibold',
                                                                row.work_type === 'lapangan'
                                                                    ? 'bg-amber-50 text-amber-800'
                                                                    : 'bg-slate-100 text-slate-600',
                                                            )}
                                                        >
                                                            {row.work_type === 'lapangan' ? 'Lapangan' : 'Kantor'}
                                                        </span>
                                                    </td>

                                                    <td className="font-num whitespace-nowrap px-3.5 py-3.5 text-center">
                                                        {row.present_days > 0 ? (
                                                            <span className="inline-flex min-w-[46px] items-center justify-center rounded-lg bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">
                                                                {row.present_days} hr
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-300">—</span>
                                                        )}
                                                    </td>

                                                    <td className="font-num whitespace-nowrap px-3.5 py-3.5 text-center">
                                                        {row.site_visit_days > 0 ? (
                                                            <span className="inline-flex min-w-[46px] items-center justify-center rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">
                                                                {row.site_visit_days} hr
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-300">—</span>
                                                        )}
                                                    </td>

                                                    <td className="whitespace-nowrap px-3.5 py-3.5 text-center">
                                                        <div className="flex flex-col items-center gap-1">
                                                            {net > 0 ? (
                                                                <span
                                                                    title={`Kurang kotor ${raw}m · Tertutup ganti jam ${offset}m · Sisa ${net}m`}
                                                                    className="font-num inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80"
                                                                >
                                                                    Sisa -{net}m
                                                                </span>
                                                            ) : raw > 0 ? (
                                                                <span
                                                                    title={`Kurang kotor ${raw}m sudah tertutup seluruhnya oleh surplus jam kerja (+${offset}m)`}
                                                                    className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80"
                                                                >
                                                                    Lunas ✓
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-300">—</span>
                                                            )}
                                                            {(raw > 0 || lateCount > 0) && (
                                                                <span className="font-num text-[10px] text-slate-400">
                                                                    {raw > 0 && offset > 0
                                                                        ? `${raw}m · ganti +${offset}m`
                                                                        : raw > 0
                                                                          ? `${row.kurang_jam_days}x kurang`
                                                                          : ''}
                                                                    {raw > 0 && lateCount > 0 ? ' · ' : ''}
                                                                    {lateCount > 0 ? `${lateCount}x telat` : ''}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    <td className="font-num whitespace-nowrap px-3.5 py-3.5 text-center">
                                                        {row.leave_days > 0 ? (
                                                            <span className="inline-flex min-w-[44px] items-center justify-center rounded-lg bg-purple-50 px-2 py-1 font-semibold text-purple-800">
                                                                {row.leave_days} hr
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-300">—</span>
                                                        )}
                                                    </td>

                                                    <td className="font-num whitespace-nowrap px-3.5 py-3.5 text-center">
                                                        {row.ganti_hari_days > 0 ? (
                                                            <span className="inline-flex min-w-[44px] items-center justify-center rounded-lg bg-indigo-50 px-2 py-1 font-semibold text-indigo-800">
                                                                {row.ganti_hari_days} hr
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-300">—</span>
                                                        )}
                                                    </td>

                                                    <td className="whitespace-nowrap px-3.5 py-3.5 text-center">
                                                        {row.overtime_hours > 0 ? (
                                                            <div className="flex flex-col items-center gap-0.5">
                                                                <span className="font-num inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                                                                    +{row.overtime_hours} jam
                                                                </span>
                                                                {(row.overtime_amount ?? 0) > 0 && (
                                                                    <span className="font-num text-[10px] text-slate-400">
                                                                        {formatRupiah(row.overtime_amount ?? 0)}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-300">—</span>
                                                        )}
                                                    </td>

                                                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3 text-[11.5px] font-semibold text-[#151A1C] shadow-2xs transition hover:border-[#46797B]/40 hover:bg-[#EAF2F3] hover:text-[#24494B]">
                                                                <span>Aksi</span>
                                                                <ChevronDown className="size-3.5 text-slate-400" />
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent
                                                                align="end"
                                                                side={openUpward ? 'top' : 'bottom'}
                                                                className="w-48 rounded-xl border border-slate-200/90 p-1.5 shadow-lg"
                                                            >
                                                                <DropdownMenuItem
                                                                    onClick={() => openAttendanceAdjust(row.user_id)}
                                                                    className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700"
                                                                >
                                                                    <PencilLine className="size-3.5 text-[#46797B]" />
                                                                    <span>Koreksi Absen</span>
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    onClick={() => openOvertimeAdjust(row.user_id)}
                                                                    className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700"
                                                                >
                                                                    <Timer className="size-3.5 text-amber-600" />
                                                                    <span>Input / Koreksi Lembur</span>
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    onClick={() => openWaOvertimeModal(row.user_id)}
                                                                    className="rounded-lg px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                                                                >
                                                                    <MessageCircle className="size-3.5 text-emerald-600" />
                                                                    <span>Kirim / Salin WA Lembur</span>
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                                {filteredRecap.length > 0 && (
                                    <tfoot>
                                        <tr className="border-t border-slate-200 bg-slate-50/90 text-[11.5px] font-semibold text-slate-700">
                                            <td colSpan={2} className="rounded-bl-[22px] px-5 py-3">
                                                Total Tim ({filteredRecap.length} karyawan)
                                            </td>
                                            <td className="font-num px-3.5 py-3 text-center text-emerald-800">
                                                {recapTotals.present} hr
                                            </td>
                                            <td className="font-num px-3.5 py-3 text-center text-amber-800">
                                                {recapTotals.siteVisit} hr
                                            </td>
                                            <td className="font-num px-3.5 py-3 text-center text-amber-800">
                                                {recapTotals.netShortage > 0
                                                    ? `-${recapTotals.netShortage}m`
                                                    : '0m'}
                                            </td>
                                            <td className="font-num px-3.5 py-3 text-center text-purple-800">
                                                {recapTotals.leave} hr
                                            </td>
                                            <td className="font-num px-3.5 py-3 text-center text-indigo-800">
                                                {recapTotals.gantiHari} hr
                                            </td>
                                            <td className="font-num px-3.5 py-3 text-center text-emerald-700">
                                                +{formatHoursId(recapTotals.overtimeMinutes)} jam
                                                {recapTotals.overtimeAmount > 0 && (
                                                    <div className="text-[10px] font-medium text-slate-500">
                                                        {formatRupiah(recapTotals.overtimeAmount)}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="rounded-br-[22px] px-5 py-3 text-right text-[10.5px] font-normal text-slate-400">
                                                {monthNames[filters.month - 1]} {filters.year}
                                            </td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </section>

                    {/* Employee Payday Schedule Card (Derived from Join Date in Data Karyawan) */}
                    <section className="overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.05)]">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                            <div className="flex items-center gap-3">
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                                    <Banknote className="size-4" />
                                </span>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-[14.5px] font-bold tracking-tight text-[#151A1C]">
                                            Jadwal Gajian Karyawan
                                        </h2>
                                        {upcomingPaydayCount > 0 && (
                                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900">
                                                {upcomingPaydayCount} gajian ≤7 hari
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-400">
                                        Diambil otomatis dari <strong>Tanggal Masuk Kerja</strong> di Data Karyawan · siap salin rekap lembur WA untuk laporan gajian manual ke Owner
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        openWaOvertimeModal(undefined, {
                                            forceAll: true,
                                            includeAttendance: true,
                                        })
                                    }
                                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-[11px] font-semibold text-emerald-800 transition hover:bg-emerald-100"
                                >
                                    <MessageCircle className="size-3.5 text-emerald-700" />
                                    Salin Rekap WA Semua Tim
                                </button>
                                <a
                                    href={route('employees.index')}
                                    className="inline-flex h-8 items-center rounded-full border border-slate-200/80 bg-white px-3 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                                >
                                    Data Karyawan ↗
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setShowPaydayDetail((v) => !v)}
                                    className="inline-flex h-8 items-center rounded-full bg-[#F6F8F9] px-3 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200/70 transition hover:text-[#151A1C]"
                                >
                                    {showPaydayDetail ? 'Ringkas' : 'Tampilkan'}
                                </button>
                            </div>
                        </div>

                        {showPaydayDetail && (
                            <div className="overflow-x-auto xl:overflow-visible">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-100 bg-slate-50/85 text-[10.5px] font-semibold tracking-wider text-slate-500 uppercase">
                                            <th className="px-5 py-2.5">Tgl Gajian</th>
                                            <th className="px-4 py-2.5">Karyawan</th>
                                            <th className="px-4 py-2.5">Masuk &amp; Masa Kerja</th>
                                            <th className="px-4 py-2.5 text-center">Kehadiran</th>
                                            <th className="px-4 py-2.5 text-center">Rekap Lembur</th>
                                            <th className="px-4 py-2.5 text-center">Status Gajian</th>
                                            <th className="px-5 py-2.5 text-right">Kirim / Salin WA</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {effectivePaydaySchedule.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-5 py-8 text-center text-xs text-slate-400"
                                                >
                                                    Belum ada data karyawan aktif.
                                                </td>
                                            </tr>
                                        ) : (
                                            effectivePaydaySchedule.map((emp) => {
                                                const daysLeft = emp.payday_days_remaining;
                                                const otHours = emp.overtime_hours ?? 0;
                                                const otAmount = emp.overtime_amount ?? 0;
                                                const netShortage = emp.net_shortage_minutes ?? 0;
                                                return (
                                                    <tr
                                                        key={emp.user_id}
                                                        className={cn(
                                                            'transition-colors hover:bg-[#F7FAFB]',
                                                            emp.payday_status === 'today' && 'bg-emerald-50/45',
                                                        )}
                                                    >
                                                        <td className="whitespace-nowrap px-5 py-3">
                                                            {emp.payday_day ? (
                                                                <div>
                                                                    <span className="font-num inline-flex items-center rounded-lg bg-[#162328] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                                                        Tgl {String(emp.payday_day).padStart(2, '0')}
                                                                    </span>
                                                                    <p className="font-num mt-1 text-[10.5px] font-medium text-slate-500">
                                                                        {emp.payday_date_formatted}
                                                                    </p>
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-300">—</span>
                                                            )}
                                                        </td>
                                                        <td className="min-w-[220px] px-4 py-3">
                                                            <div className="flex items-center gap-2.5">
                                                                <MemberAvatar
                                                                    id={emp.user_id}
                                                                    name={emp.name}
                                                                    photoUrl={emp.photo_url}
                                                                    className={cn(
                                                                        'size-8',
                                                                        emp.work_type === 'lapangan'
                                                                            ? 'ring-1 ring-amber-200/80'
                                                                            : 'ring-1 ring-[#46797B]/20',
                                                                    )}
                                                                />
                                                                <div className="min-w-0">
                                                                    <p className="truncate font-semibold text-[#151A1C]">
                                                                        {emp.name}
                                                                    </p>
                                                                    <p className="truncate text-[11px] text-slate-400">
                                                                        <span className="font-mono font-semibold text-[#46797B]">
                                                                            {emp.employee_code}
                                                                        </span>{' '}
                                                                        · {emp.position}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="whitespace-nowrap px-4 py-3">
                                                            <p className="font-num font-medium text-slate-700">
                                                                {emp.join_date_formatted || (
                                                                    <span className="font-sans text-slate-400">
                                                                        Belum diisi
                                                                    </span>
                                                                )}
                                                            </p>
                                                            <p className="font-num mt-0.5 text-[10.5px] text-slate-400">
                                                                Masa kerja: {emp.tenure_label || '—'}
                                                            </p>
                                                        </td>
                                                        <td className="font-num whitespace-nowrap px-4 py-3 text-center">
                                                            <span className="font-semibold text-slate-700">
                                                                {emp.present_days ?? 0} hr hadir
                                                            </span>
                                                            {netShortage > 0 && (
                                                                <p className="mt-0.5 text-[10px] font-semibold text-amber-700">
                                                                    Sisa -{netShortage}m
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="whitespace-nowrap px-4 py-3 text-center">
                                                            {otHours > 0 ? (
                                                                <div className="flex flex-col items-center gap-0.5">
                                                                    <span className="font-num inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                                                                        +{otHours} jam
                                                                    </span>
                                                                    {otAmount > 0 && (
                                                                        <span className="font-num text-[10px] font-medium text-slate-500">
                                                                            {formatRupiah(otAmount)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="font-num text-[11px] text-slate-400">
                                                                    0 jam
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="whitespace-nowrap px-4 py-3 text-center">
                                                            {emp.payday_status === 'today' ? (
                                                                <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800">
                                                                    Gajian Hari Ini
                                                                </span>
                                                            ) : emp.payday_status === 'soon' && daysLeft !== null ? (
                                                                <span className="font-num inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-900">
                                                                    {daysLeft} hr lagi
                                                                </span>
                                                            ) : emp.payday_status === 'upcoming' && daysLeft !== null ? (
                                                                <span className="font-num inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-800">
                                                                    {daysLeft} hr lagi
                                                                </span>
                                                            ) : emp.payday_status === 'passed' ? (
                                                                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-medium text-slate-500">
                                                                    Sudah lewat
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] text-slate-400">
                                                                    Tgl masuk kosong
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="whitespace-nowrap px-5 py-3 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openWaOvertimeModal(emp.user_id, {
                                                                        includeAttendance: true,
                                                                    })
                                                                }
                                                                title={`Salin & kirim rekap lembur ${emp.name} ke WA Owner`}
                                                                className={cn(
                                                                    'inline-flex h-7.5 items-center gap-1.5 rounded-full border px-3 text-[11px] font-semibold transition',
                                                                    otHours > 0 || employeesWithAnyOvertime.has(emp.user_id)
                                                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                                                        : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-200 hover:bg-emerald-50/70 hover:text-emerald-800',
                                                                )}
                                                            >
                                                                <MessageCircle className="size-3.5 text-emerald-700" />
                                                                <span>WA Lembur</span>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {/* Logs Section: Tabs for Daily Attendance Logs vs Overtime Logs */}
                    <section className="flex flex-col overflow-hidden rounded-[22px] border border-slate-200/70 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                            <div role="tablist" className="inline-flex gap-1 rounded-full border border-slate-200/80 bg-[#F6F8F9] p-1">
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={logTab === 'attendance'}
                                    onClick={() => setLogTab('attendance')}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                        logTab === 'attendance'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <CalendarDays className="size-3.5" />
                                    Kalender Kehadiran ({monthNames[filters.month - 1]} {filters.year})
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={logTab === 'overtime'}
                                    onClick={() => setLogTab('overtime')}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                                        logTab === 'overtime'
                                            ? 'bg-[#162328] text-white shadow-sm'
                                            : 'text-slate-500 hover:text-[#151A1C]',
                                    )}
                                >
                                    <Timer className="size-3.5" />
                                    Log Data Lemburan ({overtimeLogs.length})
                                </button>
                            </div>

                            {logTab === 'attendance' && (
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setHolidayModalOpen(true)}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
                                    >
                                        <Plus className="size-3.5" />
                                        Atur Libur Dadakan
                                    </button>
                                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-[#F6F8F9] p-0.5 text-[11px]">
                                        <button
                                            type="button"
                                            onClick={() => setAttendanceView('calendar')}
                                            className={cn(
                                                'inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-colors',
                                                attendanceView === 'calendar'
                                                    ? 'bg-white text-[#151A1C] shadow-sm'
                                                    : 'text-slate-500 hover:text-[#151A1C]',
                                            )}
                                        >
                                            <CalendarDays className="size-3" />
                                            Kalender
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setAttendanceView('table')}
                                            className={cn(
                                                'inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold transition-colors',
                                                attendanceView === 'table'
                                                    ? 'bg-white text-[#151A1C] shadow-sm'
                                                    : 'text-slate-500 hover:text-[#151A1C]',
                                            )}
                                        >
                                            <List className="size-3" />
                                            Tabel ({recentLogs.length})
                                        </button>
                                    </div>
                                </div>
                            )}

                            {logTab === 'overtime' && (
                                <button
                                    type="button"
                                    onClick={() => openWaOvertimeModal()}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                                >
                                    <MessageCircle className="size-3.5 text-emerald-700" />
                                    Salin Rekap WA Lembur
                                </button>
                            )}
                        </div>

                        {logTab === 'attendance' ? (
                            attendanceView === 'calendar' ? (
                                <div className="flex flex-col">
                                    {/* Legend Bar */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-5 py-2.5 text-[11px]">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex size-4 items-center justify-center rounded bg-emerald-100 text-[9px] font-bold text-emerald-800 ring-1 ring-emerald-300">
                                                    H
                                                </span>
                                                Hadir
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex size-4 items-center justify-center rounded bg-amber-100 text-[9px] font-bold text-amber-900 ring-1 ring-amber-300">
                                                    SV
                                                </span>
                                                Site Visit
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex h-4 items-center justify-center rounded bg-sky-100 px-1 text-[9px] font-bold text-sky-800 ring-1 ring-sky-300">
                                                    WFH
                                                </span>
                                                WFH
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex size-4 items-center justify-center rounded bg-orange-100 text-[9px] font-bold text-orange-800 ring-1 ring-orange-300">
                                                    KJ
                                                </span>
                                                Kurang Jam
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex size-4 items-center justify-center rounded bg-purple-100 text-[9px] font-bold text-purple-800 ring-1 ring-purple-300">
                                                    I
                                                </span>
                                                Izin / Sakit / Cuti
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex size-4 items-center justify-center rounded bg-rose-100 text-[9px] font-bold text-rose-800 ring-1 ring-rose-300">
                                                    A
                                                </span>
                                                Alpha
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex size-4 items-center justify-center rounded bg-rose-50 text-[9px] font-bold text-rose-600 ring-1 ring-rose-200">
                                                    L
                                                </span>
                                                Libur (Studio: Sab–Min · Lapangan: Min)
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex h-4 items-center justify-center rounded bg-rose-100 px-1 text-[9px] font-bold text-rose-700 ring-1 ring-rose-300">
                                                    LN
                                                </span>
                                                Tanggal Merah Nasional
                                            </span>
                                            <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                                <span className="inline-flex h-4 items-center justify-center rounded border border-dashed border-rose-400 bg-rose-100 px-1 text-[9px] font-bold text-rose-700">
                                                    LD
                                                </span>
                                                Libur Dadakan
                                            </span>
                                        </div>
                                        <span className="text-[11px] text-muted-foreground">
                                            Klik sel tanggal untuk lihat detail jam kerja &amp; koreksi absen
                                        </span>
                                    </div>

                                    {monthHolidaysList.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-2 border-b bg-rose-50/40 px-5 py-2 text-[11px]">
                                            <span className="font-semibold text-rose-700">
                                                Hari Libur {monthNames[filters.month - 1]}:
                                            </span>
                                            {monthHolidaysList.map((h) => (
                                                <span
                                                    key={h.date}
                                                    className={cn(
                                                        'inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-medium text-rose-700',
                                                        h.kind === 'national'
                                                            ? 'ring-1 ring-rose-200'
                                                            : 'border border-dashed border-rose-300',
                                                    )}
                                                >
                                                    <span className="font-mono text-[10px] font-semibold">
                                                        {formatOvertimeDateShort(h.date)}
                                                    </span>
                                                    <span className="text-rose-300">·</span>
                                                    <span>{h.name}</span>
                                                    <span className="rounded bg-rose-50 px-1 py-px text-[9px] font-semibold uppercase text-rose-600">
                                                        {h.kind === 'national' ? 'Nasional' : 'Dadakan'}
                                                    </span>
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    {/* Sticky-Column Calendar Matrix */}
                                    <div className="relative isolate overflow-x-auto overscroll-x-contain">
                                        <table className="w-max min-w-full table-fixed border-separate border-spacing-0 text-left text-xs">
                                            <colgroup>
                                                <col className="w-[225px]" />
                                                {daysInMonth.map((d) => (
                                                    <col key={d.dateStr} className="w-[44px]" />
                                                ))}
                                            </colgroup>
                                            <thead>
                                                <tr>
                                                    <th className="sticky left-0 z-20 w-[225px] min-w-[225px] max-w-[225px] border-b border-r border-border bg-card px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]">
                                                        Karyawan
                                                    </th>
                                                    {daysInMonth.map((d) => {
                                                        const holiday = monthHolidays[d.dateStr] ?? null;
                                                        const isSunday = d.dow === 0;
                                                        const isSaturday = d.dow === 6;
                                                        const headerTitle = holiday
                                                            ? `${holiday.kind === 'national' ? 'Tanggal Merah Nasional' : 'Libur Dadakan'}: ${holiday.name}`
                                                            : isSunday
                                                              ? 'Minggu — Libur (Studio & Lapangan)'
                                                              : isSaturday
                                                                ? 'Sabtu — Libur Karyawan Studio (Karyawan Lapangan Masuk)'
                                                                : undefined;
                                                        return (
                                                            <th
                                                                key={d.dateStr}
                                                                title={headerTitle}
                                                                className={cn(
                                                                    'w-[44px] min-w-[44px] max-w-[44px] border-b border-r border-border px-1 py-2 text-center font-medium last:border-r-0',
                                                                    d.isToday
                                                                        ? 'bg-primary text-primary-foreground'
                                                                        : holiday
                                                                          ? 'bg-rose-100 text-rose-700'
                                                                          : isSunday
                                                                            ? 'bg-rose-50/90 text-rose-600'
                                                                            : isSaturday
                                                                              ? 'bg-slate-100/90 text-slate-600'
                                                                              : 'bg-background text-foreground',
                                                                )}
                                                            >
                                                                <div className="font-mono text-[11px] font-bold leading-none">
                                                                    {d.day}
                                                                </div>
                                                                <div
                                                                    className={cn(
                                                                        'mt-0.5 flex items-center justify-center gap-0.5 text-[9px]',
                                                                        d.isToday
                                                                            ? 'text-primary-foreground/90'
                                                                            : holiday
                                                                              ? 'font-semibold text-rose-600'
                                                                              : isSunday
                                                                                ? 'text-rose-500'
                                                                                : 'text-muted-foreground',
                                                                    )}
                                                                >
                                                                    <span>{d.shortDay}</span>
                                                                    {holiday && (
                                                                        <span
                                                                            className={cn(
                                                                                'inline-block size-1.5 rounded-full',
                                                                                d.isToday ? 'bg-rose-300' : 'bg-rose-500',
                                                                            )}
                                                                        />
                                                                    )}
                                                                </div>
                                                            </th>
                                                        );
                                                    })}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {monthlyRecap.map((emp) => (
                                                    <tr key={emp.user_id} className="group hover:bg-background">
                                                        <td
                                                            title={`${emp.name} (${emp.employee_code} · ${emp.position})`}
                                                            className="sticky left-0 z-10 w-[225px] min-w-[225px] max-w-[225px] border-b border-r border-border bg-card px-3.5 py-2.5 shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)] transition-colors group-hover:bg-background"
                                                        >
                                                            <div className="flex items-center gap-2.5">
                                                                <MemberAvatar
                                                                    id={emp.user_id}
                                                                    name={emp.name}
                                                                    photoUrl={emp.photo_url}
                                                                    className="size-7 ring-1 ring-slate-200/80"
                                                                />
                                                                <div className="min-w-0 overflow-hidden">
                                                                    <p className="truncate text-xs font-semibold text-foreground">
                                                                        {emp.name}
                                                                    </p>
                                                                    <p className="flex items-center gap-1 truncate text-[10px] text-muted-foreground">
                                                                        <span className="font-mono text-primary">
                                                                            {emp.employee_code}
                                                                        </span>
                                                                        <span
                                                                            className={cn(
                                                                                'shrink-0 rounded px-1 py-px text-[8.5px] font-semibold uppercase leading-tight',
                                                                                emp.work_type === 'lapangan'
                                                                                    ? 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/70'
                                                                                    : 'bg-slate-100 text-slate-600',
                                                                            )}
                                                                        >
                                                                            {emp.work_type === 'lapangan'
                                                                                ? 'Lapangan'
                                                                                : 'Studio'}
                                                                        </span>
                                                                        <span className="truncate">· {emp.position}</span>
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        {daysInMonth.map((d) => {
                                                            const log =
                                                                attendanceLookup.get(
                                                                    `${emp.user_id}-${d.dateStr}`,
                                                                ) ?? null;
                                                            const isEmpField = emp.work_type === 'lapangan';
                                                            const isOffDay = isEmpField
                                                                ? d.dow === 0
                                                                : d.dow === 0 || d.dow === 6;
                                                            const holiday = monthHolidays[d.dateStr] ?? null;
                                                            const badge = log ? getCellBadge(log) : null;

                                                            const cellTitle = log
                                                                ? `${emp.name} · ${badge?.label} (${log.check_in_time ?? '--:--'} - ${log.check_out_time ?? '--:--'})${holiday ? ` · ${holiday.name}` : ''}`
                                                                : holiday
                                                                  ? `${emp.name} · ${holiday.kind === 'national' ? 'Tanggal Merah Nasional' : 'Libur Dadakan'}: ${holiday.name}`
                                                                  : isOffDay
                                                                    ? `${emp.name} · Libur Akhir Pekan (${isEmpField ? 'Karyawan Lapangan: Minggu' : 'Karyawan Studio: Sabtu & Minggu'})`
                                                                    : `${emp.name} · ${d.dateStr} (Klik untuk input manual)`;

                                                            return (
                                                                <td
                                                                    key={d.dateStr}
                                                                    className={cn(
                                                                        'w-[44px] min-w-[44px] max-w-[44px] border-b border-r border-border p-1 text-center align-middle last:border-r-0',
                                                                        d.isToday
                                                                            ? 'bg-primary/5'
                                                                            : holiday
                                                                              ? 'bg-rose-50/75'
                                                                              : isOffDay
                                                                                ? 'bg-rose-50/35'
                                                                                : '',
                                                                    )}
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setSelectedCell({
                                                                                employee: emp,
                                                                                dateStr: d.dateStr,
                                                                                dayLabel: `${d.shortDay}, ${d.day} ${monthNames[filters.month - 1]} ${filters.year}`,
                                                                                log,
                                                                            })
                                                                        }
                                                                        title={cellTitle}
                                                                        className={cn(
                                                                            'relative flex h-9 w-full flex-col items-center justify-center rounded-md transition',
                                                                            badge
                                                                                ? cn(
                                                                                      'ring-1 hover:brightness-95',
                                                                                      badge.cls,
                                                                                  )
                                                                                : holiday?.kind === 'national'
                                                                                  ? 'bg-rose-100/85 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100'
                                                                                  : holiday?.kind === 'studio'
                                                                                    ? 'border border-dashed border-rose-300 bg-rose-100/75 text-rose-700 hover:bg-rose-100'
                                                                                    : isOffDay
                                                                                      ? 'bg-rose-50/90 text-rose-500 ring-1 ring-rose-200/60 hover:bg-rose-100/70'
                                                                                      : 'text-muted-foreground/40 hover:bg-muted hover:text-foreground',
                                                                        )}
                                                                    >
                                                                        {badge ? (
                                                                            <>
                                                                                {holiday && (
                                                                                    <span
                                                                                        className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-rose-500"
                                                                                        aria-hidden="true"
                                                                                    />
                                                                                )}
                                                                                <span className="text-[10px] font-bold leading-none">
                                                                                    {badge.code}
                                                                                </span>
                                                                                {log?.check_in_time && (
                                                                                    <span className="mt-0.5 font-mono text-[8px] leading-none opacity-80">
                                                                                        {log.check_in_time}
                                                                                    </span>
                                                                                )}
                                                                            </>
                                                                        ) : holiday?.kind === 'national' ? (
                                                                            <span className="text-[9.5px] font-bold leading-none">
                                                                                LN
                                                                            </span>
                                                                        ) : holiday?.kind === 'studio' ? (
                                                                            <span className="text-[9.5px] font-bold leading-none">
                                                                                LD
                                                                            </span>
                                                                        ) : isOffDay ? (
                                                                            <span className="text-[9.5px] font-semibold leading-none">
                                                                                L
                                                                            </span>
                                                                        ) : (
                                                                            <span className="text-[10px]">·</span>
                                                                        )}
                                                                    </button>
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="overflow-x-auto xl:overflow-visible">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b bg-muted/40 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                                <th className="px-5 py-3">Tanggal</th>
                                                <th className="px-4 py-3">Karyawan</th>
                                                <th className="px-4 py-3">Mode</th>
                                                <th className="px-4 py-3">Jam Kerja</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-5 py-3">Catatan / Audit Trail</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {recentLogs.map((log) => (
                                                <tr key={log.id} className="hover:bg-muted/30">
                                                    <td className="px-5 py-3 font-mono text-xs">{log.date}</td>
                                                    <td className="px-4 py-3 font-medium">
                                                        <div className="flex items-center gap-2.5">
                                                            <MemberAvatar
                                                                id={log.user_id}
                                                                name={log.user_name}
                                                                photoUrl={log.user_photo_url}
                                                                className="size-7 ring-1 ring-slate-200/80"
                                                            />
                                                            <div className="min-w-0">
                                                                <span className="text-foreground">{log.user_name}</span>{' '}
                                                                <span className="font-mono text-xs text-muted-foreground">
                                                                    ({log.employee_code})
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs capitalize">
                                                        {log.mode === 'wfh'
                                                            ? 'WFH (Remote)'
                                                            : log.mode.replace('_', ' ')}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs">
                                                        {log.check_in_time ?? '—'} s/d {log.check_out_time ?? '—'}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-medium capitalize text-accent-foreground">
                                                            {log.status.replace('_', ' ')}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3 text-xs text-muted-foreground">
                                                        {log.notes || '—'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )
                        ) : (
                            <div className="overflow-x-auto xl:overflow-visible">
                                <table className="w-full text-left text-sm">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            <th className="px-5 py-3">Tanggal & Jam</th>
                                            <th className="px-4 py-3">Karyawan</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Durasi Lembur</th>
                                            <th className="px-4 py-3">Sumber & Status</th>
                                            <th className="px-4 py-3">Uraian / Audit Trail</th>
                                            <th className="px-5 py-3 text-right">Aksi Koreksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {overtimeLogs.length === 0 ? (
                                            <tr>
                                                <td
                                                    colSpan={7}
                                                    className="px-5 py-10 text-center text-xs text-muted-foreground"
                                                >
                                                    Belum ada data lembur pada bulan ini. Klik tombol &ldquo;Koreksi / Input Lembur Manual&rdquo; di atas untuk menambahkan.
                                                </td>
                                            </tr>
                                        ) : (
                                            overtimeLogs.map((ot) => (
                                                <tr key={ot.id} className="hover:bg-muted/30">
                                                    <td className="px-5 py-3 font-mono text-xs">
                                                        <p className="font-medium">{ot.date}</p>
                                                        <p className="text-muted-foreground">
                                                            {ot.start_time} – {ot.end_time} WIB
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3 font-medium">
                                                        <div className="flex items-center gap-2.5">
                                                            <MemberAvatar
                                                                id={ot.user_id}
                                                                name={ot.user_name}
                                                                photoUrl={ot.user_photo_url}
                                                                className="size-7 ring-1 ring-amber-200/80"
                                                            />
                                                            <div className="min-w-0">
                                                                <span className="text-foreground">{ot.user_name}</span>{' '}
                                                                <span className="font-mono text-xs text-muted-foreground">
                                                                    ({ot.employee_code})
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs font-medium text-primary">
                                                        {ot.project_name}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                                                        {Math.round((ot.duration_minutes / 60) * 10) / 10} jam ({ot.duration_minutes} mnt)
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-1.5">
                                                            <span
                                                                className={cn(
                                                                    'rounded-full px-2 py-0.5 text-[11px] font-medium capitalize',
                                                                    ot.status === 'approved'
                                                                        ? 'bg-success/15 text-success'
                                                                        : ot.status === 'rejected'
                                                                        ? 'bg-destructive/15 text-destructive'
                                                                        : 'bg-warning/20 text-amber-800',
                                                                )}
                                                            >
                                                                {ot.status}
                                                            </span>
                                                            <span className="rounded bg-muted px-1.5 py-px text-[10px] text-muted-foreground capitalize">
                                                                {ot.source}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs text-muted-foreground">
                                                        {ot.task_description}
                                                    </td>
                                                    <td className="px-5 py-3 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => openOvertimeAdjust(ot.user_id, ot)}
                                                            className="inline-flex h-7 items-center gap-1 rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-muted"
                                                        >
                                                            <PencilLine className="size-3" />
                                                            Edit / Koreksi
                                                        </button>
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

                {/* Detail Popover Modal when clicking a Calendar Cell */}
                {selectedCell && (
                    <div
                        onClick={() => setSelectedCell(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-md overflow-hidden rounded-2xl border bg-card shadow-2xl"
                        >
                            <div className="flex items-start justify-between border-b px-5 py-4">
                                <div className="flex items-center gap-3">
                                    <MemberAvatar
                                        id={selectedCell.employee.user_id}
                                        name={selectedCell.employee.name}
                                        photoUrl={selectedCell.employee.photo_url}
                                        className="size-10 ring-1 ring-[#46797B]/20"
                                    />
                                    <div>
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                            {selectedCell.dayLabel}
                                        </p>
                                        <h3 className="mt-0.5 text-base font-bold text-foreground">
                                            {selectedCell.employee.name}
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            {selectedCell.employee.employee_code} ·{' '}
                                            {selectedCell.employee.position}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedCell(null)}
                                    className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            <div className="space-y-3.5 px-5 py-4 text-xs">
                                {(() => {
                                    const cellHoliday = monthHolidays[selectedCell.dateStr] ?? null;
                                    const cellDow = new Date(`${selectedCell.dateStr}T00:00:00Z`).getUTCDay();
                                    const cellIsOffDay =
                                        selectedCell.employee.work_type === 'lapangan'
                                            ? cellDow === 0
                                            : cellDow === 0 || cellDow === 6;

                                    if (cellHoliday) {
                                        return (
                                            <div
                                                className={cn(
                                                    'rounded-xl border px-3.5 py-2.5 text-rose-800',
                                                    cellHoliday.kind === 'national'
                                                        ? 'border-rose-200 bg-rose-50/90'
                                                        : 'border-dashed border-rose-300 bg-rose-50/85',
                                                )}
                                            >
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                                                    {cellHoliday.kind === 'national'
                                                        ? 'Tanggal Merah Nasional'
                                                        : 'Libur Dadakan / Studio'}
                                                </p>
                                                <p className="mt-0.5 font-semibold text-rose-900">
                                                    {cellHoliday.name}
                                                </p>
                                            </div>
                                        );
                                    }

                                    if (cellIsOffDay) {
                                        return (
                                            <div className="rounded-xl border border-rose-200/70 bg-rose-50/60 px-3.5 py-2.5 text-rose-800">
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                                                    Hari Libur Akhir Pekan
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-rose-700">
                                                    {selectedCell.employee.work_type === 'lapangan'
                                                        ? 'Karyawan Lapangan: libur khusus hari Minggu (Sabtu masuk kerja).'
                                                        : 'Karyawan Studio: libur rutin Sabtu & Minggu.'}
                                                </p>
                                            </div>
                                        );
                                    }

                                    return null;
                                })()}
                                {selectedCell.log ? (
                                    <>
                                        <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted/40 p-3">
                                            <div>
                                                <p className="text-[11px] text-muted-foreground">Mode Kerja</p>
                                                <p className="mt-0.5 font-semibold capitalize text-foreground">
                                                    {selectedCell.log.mode === 'wfh'
                                                        ? 'WFH (Disetujui)'
                                                        : selectedCell.log.mode === 'site_visit'
                                                          ? 'Site Visit Lapangan'
                                                          : 'Kantor Studio'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[11px] text-muted-foreground">Status</p>
                                                <span
                                                    className={cn(
                                                        'mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1',
                                                        getCellBadge(selectedCell.log).cls,
                                                    )}
                                                >
                                                    {getCellBadge(selectedCell.log).label}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="text-[11px] text-muted-foreground">Jam Masuk</p>
                                                <p className="mt-0.5 font-mono font-semibold text-foreground">
                                                    {selectedCell.log.check_in_time ?? '—'} WIB
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[11px] text-muted-foreground">Jam Pulang</p>
                                                <p className="mt-0.5 font-mono font-semibold text-foreground">
                                                    {selectedCell.log.check_out_time ?? 'Belum check-out'}
                                                </p>
                                            </div>
                                        </div>

                                        {selectedCell.log.is_weekend && (
                                            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-amber-950">
                                                <div>
                                                    <p className="text-[10px] font-semibold uppercase text-amber-800">
                                                        Opsi Lembur Akhir Pekan (Weekend)
                                                    </p>
                                                    <p className="mt-0.5 flex items-center gap-1 font-semibold">
                                                        <Lock className="size-3 text-amber-700" />
                                                        {selectedCell.log.compensation_type === 'day_off_exchange'
                                                            ? `Ganti Hari Libur (${selectedCell.log.exchange_date || '—'})`
                                                            : selectedCell.log.compensation_type === 'none'
                                                              ? 'Tanpa Kompensasi Weekend'
                                                              : 'Uang Lembur Weekend'}
                                                    </p>
                                                </div>
                                                <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold capitalize text-amber-900 ring-1 ring-amber-200">
                                                    {selectedCell.log.compensation_status ?? 'none'}
                                                </span>
                                            </div>
                                        )}

                                        {selectedCell.log.site_visit_project_name && (
                                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-amber-950">
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-[10px] font-semibold uppercase text-amber-800">
                                                        Lokasi Proyek Site Visit
                                                    </p>
                                                    {selectedCell.log.check_in_lat != null &&
                                                        selectedCell.log.check_in_lng != null && (
                                                            <a
                                                                href={`https://www.google.com/maps?q=${selectedCell.log.check_in_lat},${selectedCell.log.check_in_lng}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-[10px] font-semibold text-amber-800 underline hover:text-amber-950"
                                                            >
                                                                Buka Titik GPS ↗
                                                            </a>
                                                        )}
                                                </div>
                                                <p className="mt-0.5 font-semibold">
                                                    {selectedCell.log.site_visit_project_name}
                                                </p>
                                            </div>
                                        )}

                                        {selectedCell.log.site_visit_photo_url ? (
                                            <div>
                                                <div className="mb-1 flex items-center justify-between">
                                                    <p className="text-[11px] font-medium text-muted-foreground">
                                                        Foto Bukti Lokasi (Spot-Check)
                                                    </p>
                                                    <a
                                                        href={selectedCell.log.site_visit_photo_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-[11px] font-medium text-primary hover:underline"
                                                    >
                                                        Buka Ukuran Penuh ↗
                                                    </a>
                                                </div>
                                                <a
                                                    href={selectedCell.log.site_visit_photo_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="block overflow-hidden rounded-lg border"
                                                >
                                                    <img
                                                        src={selectedCell.log.site_visit_photo_url}
                                                        alt="Bukti Site Visit"
                                                        className="max-h-44 w-full object-cover transition hover:opacity-95"
                                                    />
                                                </a>
                                            </div>
                                        ) : selectedCell.log.mode === 'site_visit' ? (
                                            <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
                                                Foto bukti sudah dibersihkan otomatis (&gt;60 hari) atau tidak tersedia.
                                            </p>
                                        ) : null}

                                        {selectedCell.log.shortage_minutes > 0 && (
                                            <p className="rounded-lg bg-orange-50 px-3 py-2 font-medium text-orange-800">
                                                Kekurangan jam kerja: {selectedCell.log.shortage_minutes} menit
                                            </p>
                                        )}

                                        <div>
                                            <p className="text-[11px] font-medium text-muted-foreground">
                                                Catatan / Audit Trail
                                            </p>
                                            <p className="mt-1 rounded-lg border bg-background p-2.5 text-foreground">
                                                {selectedCell.log.notes || 'Tidak ada catatan tambahan.'}
                                            </p>
                                        </div>
                                    </>
                                ) : (
                                    <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center text-muted-foreground">
                                        Belum ada data presensi tercatat pada tanggal ini.
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-between border-t bg-muted/20 px-5 py-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const cell = selectedCell;
                                        setSelectedCell(null);
                                        openAttendanceAdjust(
                                            cell.employee.user_id,
                                            cell.dateStr,
                                            cell.log,
                                        );
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                                >
                                    <PencilLine className="size-3.5" />
                                    {selectedCell.log
                                        ? 'Koreksi Absen Tanggal Ini'
                                        : 'Input Absen / Izin Manual'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedCell(null)}
                                    className="rounded-lg border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Unified Modal: Koreksi Kehadiran Harian & Koreksi Data Lemburan */}
                {adjustModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="fixed inset-0 bg-black/30 backdrop-blur-xs"
                            onClick={() => setAdjustModalOpen(false)}
                        />
                        <div className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border bg-card shadow-2xl">
                            <div className="flex items-center justify-between border-b px-6 py-4">
                                <div>
                                    <h3 className="text-base font-semibold">
                                        Koreksi & Input Manual (Absensi & Lemburan)
                                    </h3>
                                    <p className="text-xs text-muted-foreground">
                                        Seluruh penyesuaian tercatat otomatis pada log audit studio.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setAdjustModalOpen(false)}
                                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            {/* Modal Mode Switcher: Kehadiran vs Lemburan */}
                            <div className="border-b bg-muted/30 px-6 py-2.5">
                                <div className="grid grid-cols-2 gap-1 rounded-lg border bg-background p-1">
                                    <button
                                        type="button"
                                        onClick={() => setAdjustTab('attendance')}
                                        className={cn(
                                            'inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
                                            adjustTab === 'attendance'
                                                ? 'bg-foreground text-background shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        <PencilLine className="size-3.5" />
                                        1. Koreksi Absensi Harian
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setAdjustTab('overtime')}
                                        className={cn(
                                            'inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors',
                                            adjustTab === 'overtime'
                                                ? 'bg-foreground text-background shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        <Timer className="size-3.5" />
                                        2. Koreksi / Input Data Lemburan
                                    </button>
                                </div>
                            </div>

                            {adjustTab === 'attendance' ? (
                                <form onSubmit={handleAttendanceAdjustSubmit} className="space-y-4 p-6">
                                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Pilih Karyawan *
                                            </label>
                                            <select
                                                value={adjustForm.data.user_id}
                                                onChange={(e) =>
                                                    adjustForm.setData('user_id', Number(e.target.value))
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none"
                                            >
                                                {employees.map((emp) => (
                                                    <option key={emp.id} value={emp.id}>
                                                        {emp.name} ({emp.employee_code})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Tanggal Kehadiran *
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={adjustForm.data.date}
                                                onChange={(e) => {
                                                    const nextDate = e.target.value;
                                                    const wk = isIsoWeekend(nextDate);
                                                    adjustForm.setData((prev) => ({
                                                        ...prev,
                                                        date: nextDate,
                                                        is_weekend: wk,
                                                        compensation_type: wk
                                                            ? prev.compensation_type === 'none'
                                                                ? 'overtime'
                                                                : prev.compensation_type
                                                            : 'none',
                                                        compensation_status: wk ? 'approved' : 'none',
                                                    }));
                                                }}
                                                className="h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Mode Kehadiran *
                                            </label>
                                            <select
                                                value={adjustForm.data.mode}
                                                onChange={(e) =>
                                                    adjustForm.setData(
                                                        'mode',
                                                        e.target.value as 'office' | 'site_visit' | 'wfh',
                                                    )
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none"
                                            >
                                                <option value="office">Kantor Studio</option>
                                                <option value="wfh">WFH (Work From Home)</option>
                                                <option value="site_visit">Site Visit Lapangan</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Status Kehadiran *
                                            </label>
                                            <select
                                                value={adjustForm.data.status}
                                                onChange={(e) =>
                                                    adjustForm.setData('status', e.target.value as any)
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none"
                                            >
                                                <option value="hadir">Hadir Penuh (9 Jam)</option>
                                                <option value="kurang_jam">Kurang Jam Kerja</option>
                                                <option value="site_visit">Site Visit</option>
                                                <option value="izin">Izin</option>
                                                <option value="cuti">Cuti Tahunan</option>
                                                <option value="sakit">Sakit</option>
                                                <option value="ganti_hari">Libur Ganti Hari (Auto-Lock)</option>
                                                <option value="alpha">Alpha</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Jam Masuk (WIB)
                                            </label>
                                            <input
                                                type="time"
                                                value={adjustForm.data.check_in_time}
                                                onChange={(e) =>
                                                    adjustForm.setData('check_in_time', e.target.value)
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-3 font-mono text-sm outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Jam Pulang (WIB)
                                            </label>
                                            <input
                                                type="time"
                                                value={adjustForm.data.check_out_time}
                                                onChange={(e) =>
                                                    adjustForm.setData('check_out_time', e.target.value)
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-3 font-mono text-sm outline-none"
                                            />
                                        </div>
                                    </div>

                                    {/* Weekend Compensation Option Correction (Super Admin) */}
                                    <div
                                        className={cn(
                                            'rounded-xl border p-3.5 transition-colors',
                                            adjustForm.data.is_weekend
                                                ? 'border-amber-200 bg-amber-50/55'
                                                : 'border-slate-200 bg-slate-50/60',
                                        )}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-900">
                                                <input
                                                    type="checkbox"
                                                    checked={adjustForm.data.is_weekend}
                                                    onChange={(e) => {
                                                        const checked = e.target.checked;
                                                        adjustForm.setData((prev) => ({
                                                            ...prev,
                                                            is_weekend: checked,
                                                            compensation_type: checked
                                                                ? prev.compensation_type === 'none'
                                                                    ? 'overtime'
                                                                    : prev.compensation_type
                                                                : 'none',
                                                            compensation_status: checked ? 'approved' : 'none',
                                                        }));
                                                    }}
                                                    className="rounded border-slate-300 text-[#46797B] focus:ring-[#46797B]"
                                                />
                                                Opsi Lembur / Kerja Akhir Pekan (Weekend)
                                            </label>
                                            {adjustForm.data.is_weekend && (
                                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                                    Bisa diubah Super Admin
                                                </span>
                                            )}
                                        </div>

                                        {adjustForm.data.is_weekend && (
                                            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                                        Opsi Kompensasi Weekend
                                                    </label>
                                                    <select
                                                        value={adjustForm.data.compensation_type}
                                                        onChange={(e) =>
                                                            adjustForm.setData(
                                                                'compensation_type',
                                                                e.target.value as 'none' | 'overtime' | 'day_off_exchange',
                                                            )
                                                        }
                                                        className="h-8 w-full rounded-lg border border-amber-200 bg-white px-2.5 text-xs font-medium outline-none focus:border-[#46797B]"
                                                    >
                                                        <option value="overtime">Uang Lembur Weekend</option>
                                                        <option value="day_off_exchange">Ganti Hari Libur</option>
                                                        <option value="none">Tanpa Kompensasi Weekend</option>
                                                    </select>
                                                </div>

                                                {adjustForm.data.compensation_type !== 'none' && (
                                                    <div>
                                                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                                            Status Kompensasi
                                                        </label>
                                                        <select
                                                            value={adjustForm.data.compensation_status}
                                                            onChange={(e) =>
                                                                adjustForm.setData(
                                                                    'compensation_status',
                                                                    e.target.value as
                                                                        | 'none'
                                                                        | 'pending'
                                                                        | 'approved'
                                                                        | 'rejected',
                                                                )
                                                            }
                                                            className="h-8 w-full rounded-lg border border-amber-200 bg-white px-2.5 text-xs font-medium outline-none focus:border-[#46797B]"
                                                        >
                                                            <option value="approved">Approved (Aktif &amp; Sinkron)</option>
                                                            <option value="pending">Pending</option>
                                                            <option value="rejected">Rejected</option>
                                                        </select>
                                                    </div>
                                                )}

                                                {adjustForm.data.compensation_type === 'day_off_exchange' && (
                                                    <div className="sm:col-span-2">
                                                        <label className="mb-1 block text-[11px] font-medium text-slate-600">
                                                            Tanggal Libur Pengganti (Auto-Lock) *
                                                        </label>
                                                        <input
                                                            type="date"
                                                            required
                                                            value={adjustForm.data.exchange_date}
                                                            onChange={(e) =>
                                                                adjustForm.setData('exchange_date', e.target.value)
                                                            }
                                                            className="h-8 w-full rounded-lg border border-amber-200 bg-white px-2.5 text-xs outline-none focus:border-[#46797B]"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Optional Quick Overtime Addition */}
                                    <div className="rounded-lg border bg-muted/30 p-3">
                                        <p className="mb-2 text-xs font-medium text-foreground">
                                            Tambahan Lembur di Hari yang Sama (Opsional)
                                        </p>
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            <div>
                                                <label className="mb-1 block text-[11px] text-muted-foreground">
                                                    Durasi Lembur (Menit)
                                                </label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step={15}
                                                    value={adjustForm.data.overtime_minutes}
                                                    onChange={(e) =>
                                                        adjustForm.setData(
                                                            'overtime_minutes',
                                                            Number(e.target.value),
                                                        )
                                                    }
                                                    placeholder="0 (Contoh: 120 untuk 2 jam)"
                                                    className="h-8 w-full rounded-lg border bg-card px-2.5 font-mono text-xs outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="mb-1 block text-[11px] text-muted-foreground">
                                                    Proyek Lembur
                                                </label>
                                                <select
                                                    value={adjustForm.data.overtime_project_id}
                                                    onChange={(e) =>
                                                        adjustForm.setData(
                                                            'overtime_project_id',
                                                            Number(e.target.value),
                                                        )
                                                    }
                                                    className="h-8 w-full rounded-lg border bg-card px-2 text-xs outline-none"
                                                >
                                                    {projects.map((p) => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium">
                                            Catatan Alasan Koreksi (Audit Trail) *
                                        </label>
                                        <textarea
                                            rows={2}
                                            required
                                            value={adjustForm.data.notes}
                                            onChange={(e) => adjustForm.setData('notes', e.target.value)}
                                            placeholder="Contoh: Lupa check-out karena rapat klien di lokasi proyek"
                                            className="w-full rounded-lg border bg-background p-2.5 text-sm outline-none"
                                        />
                                    </div>

                                    <div className="flex justify-end gap-2 border-t pt-4">
                                        <button
                                            type="button"
                                            onClick={() => setAdjustModalOpen(false)}
                                            className="h-9 rounded-lg border bg-card px-4 text-xs font-medium hover:bg-muted"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={adjustForm.processing}
                                            className="h-9 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                        >
                                            Simpan Koreksi Absen
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={handleOvertimeAdjustSubmit} className="space-y-4 p-6">
                                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Pilih Karyawan *
                                            </label>
                                            <select
                                                value={overtimeAdjustForm.data.user_id}
                                                onChange={(e) =>
                                                    overtimeAdjustForm.setData(
                                                        'user_id',
                                                        Number(e.target.value),
                                                    )
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none"
                                            >
                                                {employees.map((emp) => (
                                                    <option key={emp.id} value={emp.id}>
                                                        {emp.name} ({emp.employee_code})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Tanggal Lembur *
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={overtimeAdjustForm.data.date}
                                                onChange={(e) =>
                                                    overtimeAdjustForm.setData('date', e.target.value)
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-3 text-sm outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Proyek yang Dilemburkan *
                                            </label>
                                            <select
                                                value={overtimeAdjustForm.data.project_id}
                                                onChange={(e) =>
                                                    overtimeAdjustForm.setData(
                                                        'project_id',
                                                        Number(e.target.value),
                                                    )
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none"
                                            >
                                                {projects.map((p) => (
                                                    <option key={p.id} value={p.id}>
                                                        {p.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Jam Mulai Lembur (WIB)
                                            </label>
                                            <input
                                                type="time"
                                                value={overtimeAdjustForm.data.start_time}
                                                onChange={(e) =>
                                                    overtimeAdjustForm.setData(
                                                        'start_time',
                                                        e.target.value,
                                                    )
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-3 font-mono text-sm outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Durasi Lembur (Menit) *
                                            </label>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="number"
                                                    min={15}
                                                    max={960}
                                                    step={15}
                                                    required
                                                    value={overtimeAdjustForm.data.duration_minutes}
                                                    onChange={(e) =>
                                                        overtimeAdjustForm.setData(
                                                            'duration_minutes',
                                                            Number(e.target.value),
                                                        )
                                                    }
                                                    className="h-9 w-full rounded-lg border bg-background px-3 font-mono text-sm outline-none"
                                                />
                                                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                                    = {Math.round((overtimeAdjustForm.data.duration_minutes / 60) * 10) / 10} jam
                                                </span>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium">
                                                Status Approval Lembur *
                                            </label>
                                            <select
                                                value={overtimeAdjustForm.data.status}
                                                onChange={(e) =>
                                                    overtimeAdjustForm.setData(
                                                        'status',
                                                        e.target.value as 'approved' | 'pending' | 'rejected',
                                                    )
                                                }
                                                className="h-9 w-full rounded-lg border bg-background px-2.5 text-sm outline-none"
                                            >
                                                <option value="approved">Approved (Masuk Payroll)</option>
                                                <option value="pending">Pending</option>
                                                <option value="rejected">Rejected</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium">
                                            Uraian Tugas Lembur & Catatan Koreksi Admin *
                                        </label>
                                        <textarea
                                            rows={2}
                                            required
                                            value={overtimeAdjustForm.data.task_description}
                                            onChange={(e) =>
                                                overtimeAdjustForm.setData(
                                                    'task_description',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Contoh: Lembur penyelesaian DED & 3D render untuk asistensi klien"
                                            className="w-full rounded-lg border bg-background p-2.5 text-sm outline-none"
                                        />
                                    </div>

                                    <div className="flex justify-end gap-2 border-t pt-4">
                                        <button
                                            type="button"
                                            onClick={() => setAdjustModalOpen(false)}
                                            className="h-9 rounded-lg border bg-card px-4 text-xs font-medium hover:bg-muted"
                                        >
                                            Batal
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={overtimeAdjustForm.processing}
                                            className="h-9 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                                        >
                                            {overtimeAdjustForm.data.overtime_id
                                                ? 'Simpan Koreksi Lembur'
                                                : 'Simpan Data Lembur Manual'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                )}

                {/* Modal Rekap Lembur untuk WhatsApp (Per Orang / Semua Tim) */}
                {waModalOpen && (
                    <div
                        onClick={() => setWaModalOpen(false)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl"
                        >
                            <div className="flex items-start justify-between border-b px-5 py-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex size-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                                            <MessageCircle className="size-4" />
                                        </span>
                                        <h3 className="text-base font-bold text-foreground">
                                            Rekap Lembur Siap Kirim WhatsApp
                                        </h3>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                        Periode{' '}
                                        <strong>
                                            {monthNames[filters.month - 1]} {filters.year}
                                        </strong>{' '}
                                        · Nominal otomatis mengikuti tarif lembur Payroll masing-masing karyawan.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setWaModalOpen(false)}
                                    className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                                {/* Employee Selector & Toggles */}
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                    <div className="sm:col-span-12">
                                        <label className="mb-1 block text-xs font-semibold text-foreground">
                                            Pilih Karyawan
                                        </label>
                                        <select
                                            value={waTargetUserId}
                                            onChange={(e) => setWaTargetUserId(e.target.value)}
                                            className="h-9 w-full rounded-lg border bg-background px-3 text-xs font-medium text-foreground outline-none focus:border-primary"
                                        >
                                            <option value="all">
                                                Semua Karyawan yang Lembur (Rekap Tim Bulan Ini)
                                            </option>
                                            {monthlyRecap.map((emp) => (
                                                <option key={emp.user_id} value={String(emp.user_id)}>
                                                    {emp.name} ({emp.employee_code}) —{' '}
                                                    {emp.overtime_hours > 0
                                                        ? `${emp.overtime_hours} jam approved`
                                                        : employeesWithAnyOvertime.has(emp.user_id)
                                                          ? 'ada lembur pending'
                                                          : '0 jam'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-4 sm:col-span-12">
                                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground">
                                            <input
                                                type="checkbox"
                                                checked={waIncludeNominal}
                                                onChange={(e) => setWaIncludeNominal(e.target.checked)}
                                                className="size-3.5 rounded border-border accent-primary"
                                            />
                                            <span>Sertakan hitungan nominal (Rp)</span>
                                        </label>
                                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground">
                                            <input
                                                type="checkbox"
                                                checked={waIncludePending}
                                                onChange={(e) => setWaIncludePending(e.target.checked)}
                                                className="size-3.5 rounded border-border accent-primary"
                                            />
                                            <span>Ikutkan lembur berstatus Pending</span>
                                        </label>
                                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground">
                                            <input
                                                type="checkbox"
                                                checked={waIncludeAttendance}
                                                onChange={(e) => setWaIncludeAttendance(e.target.checked)}
                                                className="size-3.5 rounded border-border accent-primary"
                                            />
                                            <span>Sertakan info gajian &amp; ringkasan hadir</span>
                                        </label>
                                    </div>
                                </div>

                                {/* 3 Quick Summary Cards */}
                                <div className="grid grid-cols-3 gap-2.5">
                                    <div className="rounded-xl border bg-muted/30 px-3 py-2.5">
                                        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                            Total Sesi
                                        </p>
                                        <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                                            {waComputedRecap.sessions}x lembur
                                        </p>
                                    </div>
                                    <div className="rounded-xl border bg-muted/30 px-3 py-2.5">
                                        <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                                            Total Durasi
                                        </p>
                                        <p className="mt-0.5 font-mono text-sm font-bold text-primary">
                                            {formatHoursId(waComputedRecap.totalMinutes)} jam
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5">
                                        <p className="text-[10px] font-medium uppercase tracking-wider text-emerald-700">
                                            Estimasi Lembur
                                        </p>
                                        <p className="mt-0.5 font-mono text-sm font-bold text-emerald-900">
                                            {formatRupiah(waComputedRecap.totalAmount)}
                                        </p>
                                    </div>
                                </div>

                                {/* Editable Preview Box */}
                                <div>
                                    <div className="mb-1.5 flex items-center justify-between">
                                        <label className="text-xs font-semibold text-foreground">
                                            Preview Teks WhatsApp (bisa diedit sebelum disalin)
                                        </label>
                                        {waDraftText !== waComputedRecap.text && (
                                            <button
                                                type="button"
                                                onClick={() => setWaDraftText(waComputedRecap.text)}
                                                className="text-[11px] font-medium text-primary hover:underline"
                                            >
                                                Reset ke format otomatis
                                            </button>
                                        )}
                                    </div>
                                    <textarea
                                        rows={12}
                                        value={waDraftText}
                                        onChange={(e) => setWaDraftText(e.target.value)}
                                        className="w-full rounded-xl border bg-background p-3 font-mono text-xs leading-relaxed text-foreground outline-none focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-5 py-3.5">
                                <button
                                    type="button"
                                    onClick={() => setWaModalOpen(false)}
                                    className="h-9 rounded-lg border bg-card px-4 text-xs font-medium text-foreground hover:bg-muted"
                                >
                                    Tutup
                                </button>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleCopyWaText}
                                        className={cn(
                                            'inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 text-xs font-semibold transition-colors',
                                            waCopied
                                                ? 'border-emerald-400 bg-emerald-100 text-emerald-900'
                                                : 'border-primary/40 bg-card text-primary hover:bg-accent',
                                        )}
                                    >
                                        {waCopied ? (
                                            <>
                                                <Check className="size-3.5 text-emerald-700" />
                                                <span>Tersalin!</span>
                                            </>
                                        ) : (
                                            <>
                                                <Copy className="size-3.5" />
                                                <span>Salin Teks WA</span>
                                            </>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleOpenWhatsAppRecap}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                                    >
                                        <Send className="size-3.5" />
                                        <span>Kirim via WhatsApp</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
                {/* Modal: Kelola Libur Dadakan & Tanggal Merah */}
                {holidayModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <div
                            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
                            onClick={() => setHolidayModalOpen(false)}
                        />
                        <div className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl">
                            <div className="flex items-start justify-between border-b px-6 py-4">
                                <div>
                                    <h3 className="text-base font-bold text-foreground">
                                        Kelola Libur Dadakan &amp; Tanggal Merah
                                    </h3>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Libur dadakan otomatis mengunci presensi karyawan &amp; tampil di kalender Studio.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setHolidayModalOpen(false)}
                                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>

                            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                                <form
                                    onSubmit={handleHolidaySubmit}
                                    className="space-y-3.5 rounded-xl border border-rose-200/70 bg-rose-50/40 p-4"
                                >
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-rose-700">
                                        Tambah Libur Dadakan Baru
                                    </h4>
                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-foreground">
                                            Nama / Alasan Libur Dadakan *
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            value={holidayForm.data.title}
                                            onChange={(e) => holidayForm.setData('title', e.target.value)}
                                            placeholder="Mis. Libur Dadakan Operasional / Cuaca Ekstrem"
                                            className="h-9 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-xs outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                                        />
                                        {holidayForm.errors.title && (
                                            <p className="mt-1 text-[11px] text-rose-600">
                                                {holidayForm.errors.title}
                                            </p>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-foreground">
                                                Tanggal Mulai *
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={holidayForm.data.start_date}
                                                onChange={(e) =>
                                                    holidayForm.setData('start_date', e.target.value)
                                                }
                                                className="h-9 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-xs outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                                            />
                                            {holidayForm.errors.start_date && (
                                                <p className="mt-1 text-[11px] text-rose-600">
                                                    {holidayForm.errors.start_date}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-foreground">
                                                Tanggal Selesai (Opsional)
                                            </label>
                                            <input
                                                type="date"
                                                value={holidayForm.data.end_date}
                                                min={holidayForm.data.start_date || undefined}
                                                onChange={(e) =>
                                                    holidayForm.setData('end_date', e.target.value)
                                                }
                                                className="h-9 w-full rounded-[8px] border border-slate-200 bg-white px-3 text-xs outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                                            />
                                            <p className="mt-1 text-[10.5px] text-muted-foreground">
                                                Kosongkan jika hanya 1 hari.
                                            </p>
                                            {holidayForm.errors.end_date && (
                                                <p className="mt-1 text-[11px] text-rose-600">
                                                    {holidayForm.errors.end_date}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1 block text-xs font-medium text-foreground">
                                            Catatan (Opsional)
                                        </label>
                                        <textarea
                                            rows={2}
                                            value={holidayForm.data.description}
                                            onChange={(e) =>
                                                holidayForm.setData('description', e.target.value)
                                            }
                                            placeholder="Keterangan tambahan untuk tim studio & lapangan..."
                                            className="w-full rounded-[8px] border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-100"
                                        />
                                    </div>

                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={holidayForm.processing}
                                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
                                        >
                                            <Plus className="size-3.5" />
                                            {holidayForm.processing
                                                ? 'Menyimpan...'
                                                : 'Simpan Libur Dadakan'}
                                        </button>
                                    </div>
                                </form>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-bold text-foreground">
                                            Daftar Libur Dadakan ({filters.year})
                                        </h4>
                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                            {customHolidays.length} jadwal
                                        </span>
                                    </div>
                                    {customHolidays.length === 0 ? (
                                        <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-4 text-center text-xs text-muted-foreground">
                                            Belum ada libur dadakan tercatat pada tahun {filters.year}.
                                        </p>
                                    ) : (
                                        <ul className="divide-y rounded-xl border bg-background">
                                            {customHolidays.map((h) => (
                                                <li
                                                    key={h.id}
                                                    className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <p className="font-semibold text-foreground">
                                                                {h.title}
                                                            </p>
                                                            {h.in_viewed_month && (
                                                                <span className="rounded bg-rose-100 px-1.5 py-px text-[9.5px] font-semibold text-rose-700">
                                                                    Bulan Ini
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                                                            {h.start_date === h.end_date
                                                                ? h.start_date
                                                                : `${h.start_date} s/d ${h.end_date}`}
                                                        </p>
                                                        {h.description && (
                                                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                                                                {h.description}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteHoliday(h)}
                                                        title="Hapus libur dadakan"
                                                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-[8px] border border-rose-200 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <h4 className="text-xs font-bold text-foreground">
                                        Tanggal Merah Nasional ({monthNames[filters.month - 1]} {filters.year})
                                    </h4>
                                    <p className="text-[11px] text-muted-foreground">
                                        Menampilkan Tanggal Merah Nasional saja (Cuti Bersama tidak termasuk libur otomatis).
                                    </p>
                                    {monthNationalHolidays.length === 0 ? (
                                        <p className="rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-center text-xs text-muted-foreground">
                                            Tidak ada Tanggal Merah Nasional pada bulan ini.
                                        </p>
                                    ) : (
                                        <ul className="divide-y rounded-xl border bg-rose-50/30">
                                            {monthNationalHolidays.map((h) => (
                                                <li
                                                    key={h.date}
                                                    className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs"
                                                >
                                                    <span className="font-medium text-rose-900">
                                                        {h.name}
                                                    </span>
                                                    <span className="shrink-0 font-mono text-[11px] font-semibold text-rose-600">
                                                        {formatOvertimeDateId(h.date)}
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end border-t bg-muted/20 px-6 py-3">
                                <button
                                    type="button"
                                    onClick={() => setHolidayModalOpen(false)}
                                    className="h-9 rounded-[8px] border bg-card px-4 text-xs font-semibold text-foreground hover:bg-muted"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AppShell>
        </>
    );
}
