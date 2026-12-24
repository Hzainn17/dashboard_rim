import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import { Calendar, CheckCheck, ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { ATTENDANCE_STATUS_META, formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { ProjectWorkerRow, WorkerAttendanceRow } from './types';

interface ProjectAttendanceTabProps {
    projectId: number;
    todayIso: string;
    projectWorkers: ProjectWorkerRow[];
    workerAttendances: WorkerAttendanceRow[];
    onOpenTeamTab: () => void;
}

type AttendanceStatus = 'present' | 'half_day' | 'permit' | 'absent';

interface DraftEntry {
    worker_id: number;
    status: AttendanceStatus;
    clock_in: string;
    clock_out: string;
    overtime_hours: number;
    notes: string;
}

function shiftDate(iso: string, deltaDays: number): string {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
}

export function ProjectAttendanceTab({
    projectId,
    todayIso,
    projectWorkers,
    workerAttendances,
    onOpenTeamTab,
}: ProjectAttendanceTabProps) {
    const [selectedDate, setSelectedDate] = useState(todayIso);
    const [saving, setSaving] = useState(false);

    const activeWorkers = useMemo(
        () => projectWorkers.filter((pw) => pw.is_active),
        [projectWorkers],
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
            [workerId]: {
                ...prev[workerId],
                ...patch,
            },
        }));
    };

    const markAllPresent = () => {
        setDrafts((prev) => {
            const next = { ...prev };
            activeWorkers.forEach((pw) => {
                next[pw.worker_id] = {
                    ...(next[pw.worker_id] ?? { worker_id: pw.worker_id, notes: '' }),
                    status: 'present',
                    clock_in: '08:00',
                    clock_out: '17:00',
                    overtime_hours: next[pw.worker_id]?.overtime_hours ?? 0,
                };
            });
            return next;
        });
    };

    const calcRowWage = (pw: ProjectWorkerRow, entry?: DraftEntry) => {
        if (!entry) return 0;
        const frac = entry.status === 'present' ? 1 : entry.status === 'half_day' ? 0.5 : 0;
        const ot = entry.status === 'absent' || entry.status === 'permit' ? 0 : Math.max(0, Number(entry.overtime_hours || 0));
        return Math.round(frac * pw.daily_rate + ot * pw.overtime_hourly_rate);
    };

    const totals = useMemo(() => {
        let present = 0;
        let halfDay = 0;
        let overtime = 0;
        let wage = 0;

        activeWorkers.forEach((pw) => {
            const entry = drafts[pw.worker_id];
            if (!entry) return;
            if (entry.status === 'present') present++;
            if (entry.status === 'half_day') halfDay++;
            if (entry.status === 'present' || entry.status === 'half_day') {
                overtime += Math.max(0, Number(entry.overtime_hours || 0));
            }
            wage += calcRowWage(pw, entry);
        });

        return { present, halfDay, overtime: Math.round(overtime * 100) / 100, wage };
    }, [activeWorkers, drafts]);

    const handleSave = () => {
        if (activeWorkers.length === 0) return;
        const entries = activeWorkers.map((pw) => {
            const d = drafts[pw.worker_id];
            return {
                worker_id: pw.worker_id,
                status: d?.status ?? 'present',
                clock_in: d?.status === 'absent' || d?.status === 'permit' ? null : d?.clock_in || null,
                clock_out: d?.status === 'absent' || d?.status === 'permit' ? null : d?.clock_out || null,
                overtime_hours: d?.status === 'absent' || d?.status === 'permit' ? 0 : Number(d?.overtime_hours || 0),
                notes: d?.notes || null,
            };
        });

        setSaving(true);
        router.post(
            route('construction.projects.attendance.save', projectId),
            {
                attendance_date: selectedDate,
                entries,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            },
        );
    };

    // Group attendance history by date
    const historyByDate = useMemo(() => {
        const map = new Map<
            string,
            { date: string; label: string; present: number; halfDay: number; absent: number; permit: number; overtime: number; wage: number }
        >();
        workerAttendances.forEach((att) => {
            const cur = map.get(att.attendance_date) ?? {
                date: att.attendance_date,
                label: att.attendance_date_formatted,
                present: 0,
                halfDay: 0,
                absent: 0,
                permit: 0,
                overtime: 0,
                wage: 0,
            };
            if (att.status === 'present') cur.present++;
            else if (att.status === 'half_day') cur.halfDay++;
            else if (att.status === 'permit') cur.permit++;
            else cur.absent++;
            cur.overtime += att.overtime_hours;
            cur.wage += att.total_wage;
            map.set(att.attendance_date, cur);
        });
        return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
    }, [workerAttendances]);

    const recentDates = historyByDate.slice(0, 6);
    const hasSavedForSelected = historyByDate.some((h) => h.date === selectedDate);

    return (
        <div className="space-y-4">
            {/* Date Control Toolbar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        title="Hari sebelumnya"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="relative flex items-center">
                        <Calendar className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="h-9 rounded-full border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-semibold text-slate-900"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        title="Hari berikutnya"
                    >
                        <ChevronRight className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedDate(todayIso)}
                        className="rounded-full border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        Hari Ini
                    </button>
                    {hasSavedForSelected ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            Tersimpan
                        </span>
                    ) : (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-200">
                            Belum Disimpan
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={activeWorkers.length === 0}
                        onClick={markAllPresent}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
                    >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Tandai Semua Hadir (08:00–17:00)
                    </button>
                    <button
                        type="button"
                        disabled={saving || activeWorkers.length === 0}
                        onClick={handleSave}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-5 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158] disabled:opacity-50"
                    >
                        <Save className="h-3.5 w-3.5" />
                        {saving ? 'Menyimpan...' : 'Simpan Absensi'}
                    </button>
                </div>
            </div>

            {recentDates.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 px-1">
                    <span className="text-[11px] font-semibold text-slate-400">Riwayat cepat:</span>
                    {recentDates.map((d) => (
                        <button
                            key={d.date}
                            type="button"
                            onClick={() => setSelectedDate(d.date)}
                            className={cn(
                                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition',
                                selectedDate === d.date
                                    ? 'bg-[#12203B] text-white'
                                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50',
                            )}
                        >
                            {d.label} ({d.present + d.halfDay} org)
                        </button>
                    ))}
                </div>
            )}

            {/* Workstation Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">Pekerja</th>
                                <th className="px-4 py-3">Status Kehadiran</th>
                                <th className="px-3 py-3">Masuk</th>
                                <th className="px-3 py-3">Pulang</th>
                                <th className="px-3 py-3 text-right">Lembur (Jam)</th>
                                <th className="px-4 py-3 text-right">Estimasi Upah</th>
                                <th className="px-4 py-3">Catatan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {activeWorkers.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-12 text-center">
                                        <p className="text-xs font-semibold text-slate-700">
                                            Belum ada kru aktif di proyek ini.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={onOpenTeamTab}
                                            className="mt-3 rounded-full bg-[#12203B] px-4 py-2 text-xs font-semibold text-white"
                                        >
                                            Tambah Tim Proyek Dulu
                                        </button>
                                    </td>
                                </tr>
                            ) : (
                                activeWorkers.map((pw) => {
                                    const entry = drafts[pw.worker_id];
                                    const isOff = entry?.status === 'absent' || entry?.status === 'permit';
                                    const wage = calcRowWage(pw, entry);

                                    return (
                                        <tr key={pw.worker_id} className="hover:bg-slate-50/60">
                                            <td className="px-5 py-3">
                                                <p className="font-semibold text-slate-900">{pw.name}</p>
                                                <p className="text-[11px] text-slate-400">
                                                    {pw.role_in_project} · {formatRp(pw.daily_rate)}/hr
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-wrap gap-1">
                                                    {(['present', 'half_day', 'permit', 'absent'] as AttendanceStatus[]).map(
                                                        (st) => {
                                                            const meta = ATTENDANCE_STATUS_META[st];
                                                            const active = entry?.status === st;
                                                            return (
                                                                <button
                                                                    key={st}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        updateDraft(pw.worker_id, {
                                                                            status: st,
                                                                            ...(st === 'absent' || st === 'permit'
                                                                                ? { overtime_hours: 0 }
                                                                                : {}),
                                                                        })
                                                                    }
                                                                    className={cn(
                                                                        'rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition',
                                                                        active
                                                                            ? meta.activeBtnClass
                                                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                                                                    )}
                                                                >
                                                                    {meta.shortLabel}
                                                                </button>
                                                            );
                                                        },
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-3 py-3">
                                                <input
                                                    type="time"
                                                    disabled={isOff}
                                                    value={entry?.clock_in ?? '08:00'}
                                                    onChange={(e) =>
                                                        updateDraft(pw.worker_id, { clock_in: e.target.value })
                                                    }
                                                    className="h-8 w-[96px] rounded-lg border border-slate-200 px-2 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                                                />
                                            </td>
                                            <td className="px-3 py-3">
                                                <input
                                                    type="time"
                                                    disabled={isOff}
                                                    value={entry?.clock_out ?? '17:00'}
                                                    onChange={(e) =>
                                                        updateDraft(pw.worker_id, { clock_out: e.target.value })
                                                    }
                                                    className="h-8 w-[96px] rounded-lg border border-slate-200 px-2 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                                                />
                                            </td>
                                            <td className="px-3 py-3 text-right">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={16}
                                                    step="0.5"
                                                    disabled={isOff}
                                                    value={entry?.overtime_hours ?? 0}
                                                    onChange={(e) =>
                                                        updateDraft(pw.worker_id, {
                                                            overtime_hours: Number(e.target.value || 0),
                                                        })
                                                    }
                                                    className="font-num h-8 w-20 rounded-lg border border-slate-200 px-2 text-right text-xs disabled:bg-slate-100 disabled:text-slate-400"
                                                />
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                {formatRp(wage)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <input
                                                    type="text"
                                                    value={entry?.notes ?? ''}
                                                    onChange={(e) =>
                                                        updateDraft(pw.worker_id, { notes: e.target.value })
                                                    }
                                                    placeholder="Opsional"
                                                    className="h-8 w-36 rounded-lg border border-slate-200 px-2.5 text-xs"
                                                />
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                        {activeWorkers.length > 0 && (
                            <tfoot>
                                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                                    <td colSpan={4} className="px-5 py-3 text-xs">
                                        Ringkasan Tanggal {selectedDate}: {totals.present} Hadir · {totals.halfDay} ½ Hari
                                    </td>
                                    <td className="font-num px-3 py-3 text-right text-xs">{totals.overtime} jam</td>
                                    <td className="font-num px-4 py-3 text-right text-sm text-[#12203B]">
                                        {formatRp(totals.wage)}
                                    </td>
                                    <td />
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            {/* Daily History Summary */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-3.5">
                    <h3 className="text-xs font-bold text-slate-900">Riwayat Rekap Absensi Harian</h3>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">Tanggal</th>
                                <th className="px-4 py-3 text-right">Hadir</th>
                                <th className="px-4 py-3 text-right">½ Hari</th>
                                <th className="px-4 py-3 text-right">Izin</th>
                                <th className="px-4 py-3 text-right">Absen</th>
                                <th className="px-4 py-3 text-right">Lembur</th>
                                <th className="px-5 py-3 text-right">Estimasi Upah</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {historyByDate.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                                        Belum ada data absensi tersimpan pada proyek ini.
                                    </td>
                                </tr>
                            ) : (
                                historyByDate.slice(0, 15).map((h) => (
                                    <tr
                                        key={h.date}
                                        onClick={() => setSelectedDate(h.date)}
                                        className="cursor-pointer hover:bg-slate-50/80"
                                    >
                                        <td className="px-5 py-3 font-semibold text-slate-900">{h.label}</td>
                                        <td className="font-num px-4 py-3 text-right text-emerald-700 font-semibold">{h.present}</td>
                                        <td className="font-num px-4 py-3 text-right text-amber-700">{h.halfDay}</td>
                                        <td className="font-num px-4 py-3 text-right text-sky-700">{h.permit}</td>
                                        <td className="font-num px-4 py-3 text-right text-rose-600">{h.absent}</td>
                                        <td className="font-num px-4 py-3 text-right text-slate-700">{h.overtime} jam</td>
                                        <td className="font-num px-5 py-3 text-right font-bold text-slate-900">
                                            {formatCompactRp(h.wage)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
