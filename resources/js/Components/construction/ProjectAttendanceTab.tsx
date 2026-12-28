import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Clock,
    Download,
    LogIn,
    Search,
    Users,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ATTENDANCE_STATUS_META, formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { ProjectWorkerRow, WorkerAttendanceRow } from './types';

interface ProjectAttendanceTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    projectWorkers: ProjectWorkerRow[];
    workerAttendances: WorkerAttendanceRow[];
    onBackToHub: () => void;
    onOpenTeamTab: () => void;
}

type AttendanceTab = 'check_in' | 'check_out' | 'recap';
type AttendanceStatus = 'present' | 'half_day' | 'sick' | 'permit' | 'absent';

interface DraftEntry {
    worker_id: number;
    status: AttendanceStatus;
    clock_in: string;
    clock_out: string;
    overtime_hours: number;
    deduction_amount: number;
    notes: string;
}

function calcDurationMinutes(clockIn: string, clockOut: string): number {
    const m1 = clockIn.match(/^(\d{1,2}):(\d{2})/);
    const m2 = clockOut.match(/^(\d{1,2}):(\d{2})/);
    if (!m1 || !m2) {
        return 0;
    }
    const s = Number(m1[1]) * 60 + Number(m1[2]);
    const e = Number(m2[1]) * 60 + Number(m2[2]);
    return e > s ? e - s : 0;
}

function formatDuration(minutes: number): string {
    if (!minutes || minutes <= 0) {
        return '-';
    }
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m > 0 ? `${h}j ${m}m` : `${h}j`;
}

function getRoleBadgeClass(roleType: string): string {
    switch (roleType) {
        case 'tukang':
            return 'bg-sky-50 text-sky-700 border-sky-200/70';
        case 'kenek':
            return 'bg-emerald-50 text-emerald-700 border-emerald-200/70';
        case 'mandor':
            return 'bg-amber-50 text-amber-700 border-amber-200/70';
        default:
            return 'bg-slate-100 text-slate-700 border-slate-200/70';
    }
}

export function ProjectAttendanceTab({
    projectId,
    projectName,
    todayIso,
    projectWorkers,
    workerAttendances,
    onBackToHub,
    onOpenTeamTab,
}: ProjectAttendanceTabProps) {
    const [tab, setTab] = useState<AttendanceTab>('check_in');
    const [selectedDate, setSelectedDate] = useState(todayIso);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [saving, setSaving] = useState(false);

    const activeWorkers = useMemo(
        () => projectWorkers.filter((pw) => pw.is_active),
        [projectWorkers],
    );

    const existingForDate = useMemo(
        () => workerAttendances.filter((att) => att.attendance_date === selectedDate),
        [workerAttendances, selectedDate],
    );

    const buildDraftsForDate = (dateIso: string): Record<number, DraftEntry> => {
        const existingMap = new Map<number, WorkerAttendanceRow>();
        workerAttendances
            .filter((att) => att.attendance_date === dateIso)
            .forEach((att) => existingMap.set(att.worker_id, att));

        const next: Record<number, DraftEntry> = {};
        activeWorkers.forEach((pw) => {
            const ex = existingMap.get(pw.worker_id);
            next[pw.worker_id] = {
                worker_id: pw.worker_id,
                status: ex ? ex.status : 'present',
                clock_in: ex?.clock_in ?? '08:00',
                clock_out: ex?.clock_out ?? '17:00',
                overtime_hours: ex?.overtime_hours ?? 0,
                deduction_amount: ex?.deduction_amount ?? 0,
                notes: ex?.notes ?? '',
            };
        });
        return next;
    };

    const [drafts, setDrafts] = useState<Record<number, DraftEntry>>(() => buildDraftsForDate(todayIso));

    useEffect(() => {
        setDrafts(buildDraftsForDate(selectedDate));
    }, [selectedDate, workerAttendances, activeWorkers]);

    const updateDraft = (workerId: number, patch: Partial<DraftEntry>) => {
        setDrafts((prev) => ({
            ...prev,
            [workerId]: { ...prev[workerId], ...patch },
        }));
    };

    const quickCheckInNow = (workerId: number) => {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        updateDraft(workerId, { status: 'present', clock_in: `${hh}:${mm}` });
    };

    const markAllPresent = () => {
        setDrafts((prev) => {
            const next = { ...prev };
            activeWorkers.forEach((pw) => {
                next[pw.worker_id] = {
                    ...(next[pw.worker_id] ?? {
                        worker_id: pw.worker_id,
                        clock_out: '17:00',
                        overtime_hours: 0,
                        deduction_amount: 0,
                        notes: '',
                    }),
                    status: 'present',
                    clock_in: next[pw.worker_id]?.clock_in || '08:00',
                };
            });
            return next;
        });
    };

    const setAllClockOut = () => {
        setDrafts((prev) => {
            const next = { ...prev };
            activeWorkers.forEach((pw) => {
                const cur = next[pw.worker_id];
                if (!cur || ['absent', 'permit', 'sick'].includes(cur.status)) {
                    return;
                }
                next[pw.worker_id] = { ...cur, clock_out: '17:00' };
            });
            return next;
        });
    };

    const filteredWorkers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return activeWorkers.filter((pw) => {
            const st = drafts[pw.worker_id]?.status ?? 'present';
            if (statusFilter !== 'all' && st !== statusFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                pw.name.toLowerCase().includes(q) ||
                pw.code.toLowerCase().includes(q) ||
                pw.role_in_project.toLowerCase().includes(q)
            );
        });
    }, [activeWorkers, searchQuery, statusFilter, drafts]);

    const counters = useMemo(() => {
        let H = 0;
        let S = 0;
        let I = 0;
        let A = 0;
        activeWorkers.forEach((pw) => {
            const st = drafts[pw.worker_id]?.status;
            if (st === 'present' || st === 'half_day') {
                H++;
            } else if (st === 'sick') {
                S++;
            } else if (st === 'permit') {
                I++;
            } else if (st === 'absent') {
                A++;
            }
        });
        return { H, S, I, A };
    }, [activeWorkers, drafts]);

    const hasCheckInSaved = existingForDate.length > 0;

    const saveAttendanceMode = (mode: 'check_in' | 'check_out') => {
        if (activeWorkers.length === 0) {
            return;
        }

        const entries = activeWorkers
            .filter((pw) => {
                if (mode === 'check_out') {
                    const st = drafts[pw.worker_id]?.status;
                    return st === 'present' || st === 'half_day';
                }
                return true;
            })
            .map((pw) => {
                const d = drafts[pw.worker_id];
                const isOff = !d || ['absent', 'permit', 'sick'].includes(d.status);
                return {
                    worker_id: pw.worker_id,
                    status: d?.status ?? 'present',
                    clock_in: isOff ? null : d?.clock_in || '08:00',
                    clock_out: mode === 'check_out' && !isOff ? d?.clock_out || '17:00' : null,
                    overtime_hours: mode === 'check_out' && !isOff ? Number(d?.overtime_hours || 0) : 0,
                    deduction_amount: mode === 'check_out' && !isOff ? Number(d?.deduction_amount || 0) : 0,
                    notes: d?.notes || null,
                };
            });

        if (entries.length === 0) {
            return;
        }

        setSaving(true);
        router.post(
            route('construction.projects.attendance.save', projectId),
            {
                attendance_date: selectedDate,
                mode,
                entries,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (mode === 'check_in') {
                        setTab('check_out');
                    }
                },
                onFinish: () => setSaving(false),
            },
        );
    };

    const recapTotals = useMemo(() => {
        return existingForDate.reduce(
            (acc, r) => ({
                otHours: acc.otHours + r.overtime_hours,
                otWage: acc.otWage + r.overtime_wage,
                deduction: acc.deduction + r.deduction_amount,
                totalWage: acc.totalWage + r.total_wage,
            }),
            { otHours: 0, otWage: 0, deduction: 0, totalWage: 0 },
        );
    }, [existingForDate]);

    const historyByDate = useMemo(() => {
        const map = new Map<
            string,
            { date: string; label: string; h: number; s: number; i: number; a: number; ot: number; wage: number }
        >();
        workerAttendances.forEach((att) => {
            const cur = map.get(att.attendance_date) ?? {
                date: att.attendance_date,
                label: att.attendance_date_formatted,
                h: 0,
                s: 0,
                i: 0,
                a: 0,
                ot: 0,
                wage: 0,
            };
            if (att.status === 'present' || att.status === 'half_day') {
                cur.h++;
            } else if (att.status === 'sick') {
                cur.s++;
            } else if (att.status === 'permit') {
                cur.i++;
            } else {
                cur.a++;
            }
            cur.ot += att.overtime_hours;
            cur.wage += att.total_wage;
            map.set(att.attendance_date, cur);
        });
        return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    }, [workerAttendances]);

    const calcWorkingWage = (pw: ProjectWorkerRow, d?: DraftEntry) => {
        if (!d || ['absent', 'permit', 'sick'].includes(d.status)) {
            return 0;
        }
        const frac = d.status === 'half_day' ? 0.5 : 1;
        const base = Math.round(frac * pw.daily_rate);
        const ot = Math.round(Math.max(0, Number(d.overtime_hours || 0)) * pw.overtime_hourly_rate);
        return Math.max(0, base + ot - Math.max(0, Number(d.deduction_amount || 0)));
    };

    const workingWorkersForCheckout = filteredWorkers.filter((pw) => {
        const st = drafts[pw.worker_id]?.status;
        return st === 'present' || st === 'half_day';
    });

    const getSegmentedActiveClass = (st: AttendanceStatus) => {
        switch (st) {
            case 'present':
                return 'bg-white text-emerald-600 shadow-xs ring-1 ring-emerald-200';
            case 'half_day':
                return 'bg-white text-amber-700 shadow-xs ring-1 ring-amber-200';
            case 'sick':
                return 'bg-white text-violet-700 shadow-xs ring-1 ring-violet-200';
            case 'permit':
                return 'bg-white text-sky-700 shadow-xs ring-1 ring-sky-200';
            case 'absent':
                return 'bg-white text-rose-600 shadow-xs ring-1 ring-rose-200';
        }
    };

    return (
        <div className="space-y-5">
            {/* Holsite Clean Top Header */}
            <div className="flex items-start gap-3">
                <button
                    type="button"
                    onClick={onBackToHub}
                    aria-label="Kembali ke Menu Proyek"
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                >
                    <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Absensi Pekerja</h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Kehadiran pekerja dan lembur harian.
                    </p>
                </div>
            </div>

            {/* 3 Clean Pill Tabs */}
            <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                {(
                    [
                        { id: 'check_in', label: 'Jam Masuk' },
                        { id: 'check_out', label: 'Jam Pulang' },
                        { id: 'recap', label: 'Rekap Harian' },
                    ] as Array<{ id: AttendanceTab; label: string }>
                ).map((t) => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            tab === t.id
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {activeWorkers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center shadow-xs">
                    <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">Belum ada kru aktif di proyek ini.</p>
                    <button
                        type="button"
                        onClick={onOpenTeamTab}
                        className="mt-3 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 py-2 text-xs font-semibold text-white"
                    >
                        Tambah Tim Proyek Dulu
                    </button>
                </div>
            ) : tab === 'check_in' ? (
                /* TAB 1: WORKSTATION MASUK */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <LogIn className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">Workstation Masuk</h2>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                {projectName}
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <ConstructionDatePicker
                                compact
                                value={selectedDate}
                                onChange={setSelectedDate}
                                ariaLabel="Tanggal absensi"
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
                            />
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari pekerja..."
                                    className="h-9 w-44 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                aria-label="Filter status kehadiran"
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            >
                                <option value="all">Semua Status</option>
                                <option value="present">Hadir</option>
                                <option value="half_day">Setengah Hari</option>
                                <option value="sick">Sakit</option>
                                <option value="permit">Izin</option>
                                <option value="absent">Alpa</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Nama Pekerja</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3 text-center">Kehadiran</th>
                                    <th className="px-4 py-3">Keterangan</th>
                                    <th className="px-5 py-3 text-right">Jam Masuk</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredWorkers.map((pw) => {
                                    const entry = drafts[pw.worker_id];
                                    const isOff = !entry || ['absent', 'permit', 'sick'].includes(entry.status);
                                    return (
                                        <tr key={pw.worker_id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5 font-semibold text-slate-900">{pw.name}</td>
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-md border px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        getRoleBadgeClass(pw.role_type),
                                                    )}
                                                >
                                                    {pw.role_in_project}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <div className="inline-flex items-center gap-0.5 rounded-full bg-slate-100/90 p-1">
                                                    {(
                                                        [
                                                            { id: 'present' as AttendanceStatus, label: 'HADIR' },
                                                            { id: 'half_day' as AttendanceStatus, label: '½ HARI' },
                                                            { id: 'sick' as AttendanceStatus, label: 'SAKIT' },
                                                            { id: 'permit' as AttendanceStatus, label: 'IZIN' },
                                                            { id: 'absent' as AttendanceStatus, label: 'ALPA' },
                                                        ]
                                                    ).map((st) => {
                                                        const active = entry?.status === st.id;
                                                        return (
                                                            <button
                                                                key={st.id}
                                                                type="button"
                                                                onClick={() =>
                                                                    updateDraft(pw.worker_id, {
                                                                        status: st.id,
                                                                        ...(st.id === 'absent' || st.id === 'permit' || st.id === 'sick'
                                                                            ? { overtime_hours: 0, deduction_amount: 0 }
                                                                            : {}),
                                                                    })
                                                                }
                                                                className={cn(
                                                                    'rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wide transition',
                                                                    active
                                                                        ? getSegmentedActiveClass(st.id)
                                                                        : 'text-slate-500 hover:text-slate-800',
                                                                )}
                                                            >
                                                                {st.label}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <input
                                                    type="text"
                                                    value={entry?.notes ?? ''}
                                                    onChange={(e) =>
                                                        updateDraft(pw.worker_id, { notes: e.target.value })
                                                    }
                                                    placeholder="Catatan pimpinan/mandor..."
                                                    className="h-9 w-full min-w-[180px] rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                                />
                                            </td>
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center justify-end gap-2">
                                                    <input
                                                        type="time"
                                                        disabled={isOff}
                                                        value={entry?.clock_in ?? '08:00'}
                                                        onChange={(e) =>
                                                            updateDraft(pw.worker_id, { clock_in: e.target.value })
                                                        }
                                                        className="font-num h-9 w-[104px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => quickCheckInNow(pw.worker_id)}
                                                        title="Check-in waktu sekarang"
                                                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs transition hover:bg-emerald-600"
                                                    >
                                                        <LogIn className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/40 px-5 py-3.5">
                        <div>
                            <p className="text-[11px] font-semibold text-blue-600">Input workstation...</p>
                            <div className="mt-0.5 flex items-center gap-2.5 text-[11px] font-bold">
                                <span className="text-emerald-600">H{counters.H}</span>
                                <span className="text-amber-600">S{counters.S}</span>
                                <span className="text-sky-600">I{counters.I}</span>
                                <span className="text-rose-600">A{counters.A}</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={markAllPresent}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                <Users className="h-3.5 w-3.5" />
                                Hadir Semua
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => saveAttendanceMode('check_in')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan Absensi Pagi'}
                            </button>
                        </div>
                    </div>
                </div>
            ) : tab === 'check_out' ? (
                /* TAB 2: WORKSTATION PULANG */
                !hasCheckInSaved ? (
                    <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/80 to-white p-10 text-center shadow-xs">
                        <AlertCircle className="mx-auto mb-2.5 h-8 w-8 text-amber-600" />
                        <p className="text-sm font-bold text-amber-900">
                            Absensi Pagi (Jam Masuk) tanggal {selectedDate} belum disimpan
                        </p>
                        <p className="mt-1 text-xs text-amber-800">
                            Simpan daftar kehadiran pagi terlebih dahulu agar jam kerja, potongan &amp; lembur terhitung akurat.
                        </p>
                        <button
                            type="button"
                            onClick={() => setTab('check_in')}
                            className="mt-4 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white"
                        >
                            Buka Tab Jam Masuk
                        </button>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                    <Clock className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">Workstation Pulang</h2>
                                <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                    {projectName}
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={setAllClockOut}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <Clock className="h-3.5 w-3.5" />
                                Set Semua Pulang 17:00
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Pekerja</th>
                                        <th className="px-3 py-3">Status</th>
                                        <th className="px-3 py-3">Masuk</th>
                                        <th className="px-3 py-3">Pulang</th>
                                        <th className="px-3 py-3 text-right">Durasi</th>
                                        <th className="px-3 py-3 text-right">Lembur (Jam)</th>
                                        <th className="px-3 py-3 text-right">Potongan (Rp)</th>
                                        <th className="px-5 py-3 text-right">Estimasi Upah</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {workingWorkersForCheckout.map((pw) => {
                                        const entry = drafts[pw.worker_id];
                                        const mins = calcDurationMinutes(entry?.clock_in || '08:00', entry?.clock_out || '17:00');
                                        return (
                                            <tr key={pw.worker_id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3">
                                                    <p className="font-semibold text-slate-900">{pw.name}</p>
                                                    <p className="text-[11px] text-slate-400">{pw.role_in_project}</p>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <select
                                                        value={entry?.status ?? 'present'}
                                                        onChange={(e) =>
                                                            updateDraft(pw.worker_id, {
                                                                status: e.target.value as AttendanceStatus,
                                                            })
                                                        }
                                                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold"
                                                    >
                                                        <option value="present">Hadir Penuh</option>
                                                        <option value="half_day">Setengah Hari</option>
                                                    </select>
                                                </td>
                                                <td className="font-num px-3 py-3 text-slate-600">
                                                    {entry?.clock_in || '08:00'}
                                                </td>
                                                <td className="px-3 py-3">
                                                    <input
                                                        type="time"
                                                        value={entry?.clock_out ?? '17:00'}
                                                        onChange={(e) =>
                                                            updateDraft(pw.worker_id, { clock_out: e.target.value })
                                                        }
                                                        className="h-8 w-[100px] rounded-lg border border-slate-200 px-2 text-xs"
                                                    />
                                                </td>
                                                <td className="font-num px-3 py-3 text-right font-semibold text-slate-700">
                                                    {formatDuration(mins)}
                                                </td>
                                                <td className="px-3 py-3 text-right">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={16}
                                                        step="0.5"
                                                        value={entry?.overtime_hours ?? 0}
                                                        onChange={(e) =>
                                                            updateDraft(pw.worker_id, {
                                                                overtime_hours: Number(e.target.value || 0),
                                                            })
                                                        }
                                                        className="font-num h-8 w-20 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                    />
                                                </td>
                                                <td className="px-3 py-3 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        value={entry?.deduction_amount ?? 0}
                                                        onValueChange={(val) =>
                                                            updateDraft(pw.worker_id, {
                                                                deduction_amount: val,
                                                            })
                                                        }
                                                        className="h-8 w-28 rounded-lg border border-rose-200 px-2 text-right text-xs text-rose-700"
                                                    />
                                                </td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(calcWorkingWage(pw, entry))}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <div className="flex justify-end border-t border-slate-100 bg-slate-50/40 px-5 py-3.5">
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => saveAttendanceMode('check_out')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                            >
                                {saving ? 'Menyimpan...' : 'Simpan Absensi Pulang'}
                            </button>
                        </div>
                    </div>
                )
            ) : (
                /* TAB 3: REKAP HARIAN */
                <div className="space-y-4">
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h3 className="text-sm font-bold text-slate-900">
                                    Rekap Harian — {selectedDate}
                                </h3>
                                <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                    {existingForDate.length} pekerja
                                </span>
                            </div>
                            <div className="flex items-center gap-2">
                                <ConstructionDatePicker
                                    compact
                                    value={selectedDate}
                                    onChange={setSelectedDate}
                                    ariaLabel="Tanggal rekap absensi"
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
                                />
                                <a
                                    href={route('construction.projects.attendance.export', {
                                        project: projectId,
                                        date: selectedDate,
                                    })}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    Export CSV
                                </a>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Nama Pekerja</th>
                                        <th className="px-3 py-3">Status</th>
                                        <th className="px-3 py-3 text-right">Durasi</th>
                                        <th className="px-3 py-3 text-right">Jam Lmb</th>
                                        <th className="px-3 py-3 text-right">Lembur (Rp)</th>
                                        <th className="px-3 py-3 text-right">Potongan</th>
                                        <th className="px-5 py-3 text-right">Total Upah</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {existingForDate.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                                                Belum ada absensi tersimpan pada tanggal {selectedDate}.
                                            </td>
                                        </tr>
                                    ) : (
                                        existingForDate.map((att) => {
                                            const meta =
                                                ATTENDANCE_STATUS_META[att.status] ?? ATTENDANCE_STATUS_META.present;
                                            return (
                                                <tr key={att.id} className="hover:bg-slate-50/60">
                                                    <td className="px-5 py-3">
                                                        <p className="font-semibold text-slate-900">{att.worker_name}</p>
                                                        {att.notes && (
                                                            <p className="text-[11px] text-slate-400">{att.notes}</p>
                                                        )}
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <span className={cn('rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', meta.badgeClass)}>
                                                            {meta.label}
                                                        </span>
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right text-slate-700">
                                                        {formatDuration(att.work_minutes)}
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right text-slate-700">
                                                        {att.overtime_hours}j
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right text-slate-700">
                                                        {formatRp(att.overtime_wage)}
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right text-rose-600">
                                                        {att.deduction_amount > 0 ? `-${formatRp(att.deduction_amount)}` : 'Rp 0'}
                                                    </td>
                                                    <td className="font-num px-5 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(att.total_wage)}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                                {existingForDate.length > 0 && (
                                    <tfoot>
                                        <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                                            <td colSpan={3} className="px-5 py-3">TOTAL UPAH TANGGAL {selectedDate}</td>
                                            <td className="font-num px-3 py-3 text-right">{recapTotals.otHours}j</td>
                                            <td className="font-num px-3 py-3 text-right">{formatRp(recapTotals.otWage)}</td>
                                            <td className="font-num px-3 py-3 text-right text-rose-700">
                                                {recapTotals.deduction > 0 ? `-${formatRp(recapTotals.deduction)}` : 'Rp 0'}
                                            </td>
                                            <td className="font-num px-5 py-3 text-right text-sm text-[#0F3278]">
                                                {formatRp(recapTotals.totalWage)}
                                            </td>
                                        </tr>
                                    </tfoot>
                                )}
                            </table>
                        </div>
                    </div>

                    {/* History by Date */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                            <h3 className="text-sm font-bold text-slate-900">Riwayat Tanggal Absensi</h3>
                            <a
                                href={route('construction.projects.attendance.export', { project: projectId })}
                                className="text-[11px] font-semibold text-blue-600 hover:underline"
                            >
                                Export Semua CSV
                            </a>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-2.5">Tanggal</th>
                                        <th className="px-4 py-2.5 text-right">H</th>
                                        <th className="px-4 py-2.5 text-right">S</th>
                                        <th className="px-4 py-2.5 text-right">I</th>
                                        <th className="px-4 py-2.5 text-right">A</th>
                                        <th className="px-4 py-2.5 text-right">Lembur</th>
                                        <th className="px-5 py-2.5 text-right">Total Upah</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {historyByDate.slice(0, 15).map((h) => (
                                        <tr
                                            key={h.date}
                                            onClick={() => setSelectedDate(h.date)}
                                            className="cursor-pointer transition hover:bg-slate-50/70"
                                        >
                                            <td className="px-5 py-2.5 font-semibold text-slate-900">{h.label}</td>
                                            <td className="font-num px-4 py-2.5 text-right font-semibold text-emerald-700">{h.h}</td>
                                            <td className="font-num px-4 py-2.5 text-right text-violet-700">{h.s}</td>
                                            <td className="font-num px-4 py-2.5 text-right text-sky-700">{h.i}</td>
                                            <td className="font-num px-4 py-2.5 text-right text-rose-600">{h.a}</td>
                                            <td className="font-num px-4 py-2.5 text-right text-slate-700">{h.ot}j</td>
                                            <td className="font-num px-5 py-2.5 text-right font-bold text-slate-900">
                                                {formatCompactRp(h.wage)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
