import * as React from 'react';
import { useMemo, useState } from 'react';
import {
    Building2,
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Clock,
    HardHat,
    Laptop,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type PersonalAttendanceRecord = {
    id: number;
    date: string; // YYYY-MM-DD
    mode: 'office' | 'site_visit' | 'wfh';
    is_weekend: boolean;
    check_in_time?: string | null;
    check_out_time?: string | null;
    check_in_distance_meters?: number | null;
    actual_work_minutes?: number | null;
    shortage_minutes: number;
    status:
        | 'hadir'
        | 'kurang_jam'
        | 'izin'
        | 'sakit'
        | 'cuti'
        | 'alpha'
        | 'site_visit'
        | 'ganti_hari';
    site_visit_project_name?: string | null;
    site_visit_photo_url?: string | null;
    notes?: string | null;
};

export type AttendanceHolidayItem = {
    date: string; // YYYY-MM-DD
    name: string;
    kind: 'national' | 'studio';
    source_label: string;
    event_id?: number;
};

interface PersonalAttendanceCalendarProps {
    history: PersonalAttendanceRecord[];
    todayDate: string; // YYYY-MM-DD
    isFieldWorker?: boolean;
    holidays?: Record<string, AttendanceHolidayItem>;
}

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const STATUS_META: Record<
    string,
    { label: string; short: string; cellBg: string; dot: string; badge: string }
> = {
    hadir: {
        label: 'Hadir Penuh',
        short: 'Hadir',
        cellBg: 'bg-emerald-50/70 border-emerald-200/80 hover:border-emerald-400',
        dot: 'bg-emerald-500',
        badge: 'bg-emerald-100 text-emerald-800',
    },
    site_visit: {
        label: 'Site Visit',
        short: 'Lapangan',
        cellBg: 'bg-teal-50/70 border-teal-200/80 hover:border-teal-400',
        dot: 'bg-[#46797b]',
        badge: 'bg-[#46797b]/15 text-[#2f5456]',
    },
    kurang_jam: {
        label: 'Kurang Jam',
        short: 'Kurang',
        cellBg: 'bg-amber-50/80 border-amber-200 hover:border-amber-400',
        dot: 'bg-amber-500',
        badge: 'bg-amber-100 text-amber-800',
    },
    izin: {
        label: 'Izin',
        short: 'Izin',
        cellBg: 'bg-sky-50/70 border-sky-200 hover:border-sky-400',
        dot: 'bg-sky-500',
        badge: 'bg-sky-100 text-sky-800',
    },
    cuti: {
        label: 'Cuti',
        short: 'Cuti',
        cellBg: 'bg-indigo-50/70 border-indigo-200 hover:border-indigo-400',
        dot: 'bg-indigo-500',
        badge: 'bg-indigo-100 text-indigo-800',
    },
    sakit: {
        label: 'Sakit',
        short: 'Sakit',
        cellBg: 'bg-purple-50/70 border-purple-200 hover:border-purple-400',
        dot: 'bg-purple-500',
        badge: 'bg-purple-100 text-purple-800',
    },
    ganti_hari: {
        label: 'Ganti Hari',
        short: 'Libur',
        cellBg: 'bg-violet-50/70 border-violet-200 hover:border-violet-400',
        dot: 'bg-violet-500',
        badge: 'bg-violet-100 text-violet-800',
    },
    alpha: {
        label: 'Alpha',
        short: 'Alpha',
        cellBg: 'bg-rose-50/80 border-rose-200 hover:border-rose-400',
        dot: 'bg-rose-500',
        badge: 'bg-rose-100 text-rose-800',
    },
};

function formatDuration(minutes?: number | null): string {
    if (minutes === null || minutes === undefined) return '—';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs}j ${String(mins).padStart(2, '0')}m`;
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatFullDateId(iso: string): string {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

function formatShortDateId(iso: string): string {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
    });
}

export function PersonalAttendanceCalendar({
    history,
    todayDate,
    isFieldWorker = false,
    holidays = {},
}: PersonalAttendanceCalendarProps) {
    const initialParts = todayDate.split('-').map(Number);
    const [viewYear, setViewYear] = useState<number>(initialParts[0] || new Date().getFullYear());
    const [viewMonth, setViewMonth] = useState<number>(
        (initialParts[1] || new Date().getMonth() + 1) - 1,
    );
    const [selectedIso, setSelectedIso] = useState<string>(todayDate);

    const recordMap = useMemo(() => {
        const map = new Map<string, PersonalAttendanceRecord>();
        history.forEach((item) => {
            map.set(item.date, item);
        });
        return map;
    }, [history]);

    const monthTitle = useMemo(() => {
        return new Date(Date.UTC(viewYear, viewMonth, 1)).toLocaleDateString('id-ID', {
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        });
    }, [viewYear, viewMonth]);

    const cells = useMemo(() => {
        const firstDay = new Date(Date.UTC(viewYear, viewMonth, 1));
        const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
        // Monday-first offset (Mon=0 ... Sun=6)
        const startOffset = (firstDay.getUTCDay() + 6) % 7;

        const list: Array<{
            iso: string | null;
            day: number | null;
            isOffDay: boolean;
        }> = [];

        for (let i = 0; i < startOffset; i++) {
            list.push({ iso: null, day: null, isOffDay: false });
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dow = new Date(Date.UTC(viewYear, viewMonth, day)).getUTCDay();
            const isOffDay = isFieldWorker ? dow === 0 : dow === 0 || dow === 6;
            list.push({
                iso: toIsoDate(viewYear, viewMonth, day),
                day,
                isOffDay,
            });
        }

        while (list.length % 7 !== 0) {
            list.push({ iso: null, day: null, isOffDay: false });
        }

        return list;
    }, [viewYear, viewMonth, isFieldWorker]);

    const monthStats = useMemo(() => {
        const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
        const inMonth = history.filter((item) => item.date.startsWith(prefix));
        const hadir = inMonth.filter(
            (i) => i.status === 'hadir' || i.status === 'site_visit',
        ).length;
        const kurangJam = inMonth.filter((i) => i.status === 'kurang_jam').length;
        const izin = inMonth.filter((i) =>
            ['izin', 'cuti', 'sakit', 'ganti_hari'].includes(i.status),
        ).length;
        return { total: inMonth.length, hadir, kurangJam, izin };
    }, [history, viewYear, viewMonth]);

    const monthHolidaysList = useMemo(() => {
        const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
        return Object.values(holidays)
            .filter((h) => h.date.startsWith(prefix))
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [holidays, viewYear, viewMonth]);

    const shiftMonth = (delta: number) => {
        const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
        const nextY = next.getUTCFullYear();
        const nextM = next.getUTCMonth();
        setViewYear(nextY);
        setViewMonth(nextM);

        // Auto-select latest recorded date in that month (or 1st day)
        const prefix = `${nextY}-${String(nextM + 1).padStart(2, '0')}-`;
        const latestInMonth = history.find((item) => item.date.startsWith(prefix));
        setSelectedIso(latestInMonth?.date ?? toIsoDate(nextY, nextM, 1));
    };

    const jumpToToday = () => {
        const parts = todayDate.split('-').map(Number);
        setViewYear(parts[0]);
        setViewMonth(parts[1] - 1);
        setSelectedIso(todayDate);
    };

    const selectedRecord = recordMap.get(selectedIso) ?? null;
    const selectedHoliday = holidays[selectedIso] ?? null;
    const selectedDow = new Date(`${selectedIso}T00:00:00Z`).getUTCDay();
    const selectedIsOffDay = isFieldWorker ? selectedDow === 0 : selectedDow === 0 || selectedDow === 6;
    const selectedMeta = selectedRecord
        ? (STATUS_META[selectedRecord.status] ?? {
              label: selectedRecord.status,
              short: selectedRecord.status,
              cellBg: 'bg-muted/40 border-border',
              dot: 'bg-muted-foreground',
              badge: 'bg-muted text-foreground',
          })
        : null;

    return (
        <div className="grid grid-cols-1 gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_310px]">
            {/* Left: Simple Monthly Calendar */}
            <div className="flex flex-col gap-3">
                {/* Month Controls + Mini Recap */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center rounded-lg border bg-background">
                            <button
                                type="button"
                                onClick={() => shiftMonth(-1)}
                                className="rounded-l-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                title="Bulan sebelumnya"
                            >
                                <ChevronLeft className="size-4" />
                            </button>
                            <span className="min-w-[136px] px-2 text-center text-xs font-semibold text-foreground capitalize">
                                {monthTitle}
                            </span>
                            <button
                                type="button"
                                onClick={() => shiftMonth(1)}
                                className="rounded-r-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                title="Bulan berikutnya"
                            >
                                <ChevronRight className="size-4" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={jumpToToday}
                            className="h-8 rounded-lg border bg-background px-2.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        >
                            Bulan Ini
                        </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                            {isFieldWorker ? 'Libur: Minggu (Lapangan)' : 'Libur: Sab–Min (Studio)'}
                        </span>
                        {monthHolidaysList.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200/80">
                                <span className="size-1.5 rounded-full bg-rose-500" />
                                {monthHolidaysList.length} Tanggal Merah
                            </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800">
                            <span className="size-1.5 rounded-full bg-emerald-500" />
                            {monthStats.hadir} Hadir
                        </span>
                        {monthStats.kurangJam > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800">
                                <span className="size-1.5 rounded-full bg-amber-500" />
                                {monthStats.kurangJam} Kurang Jam
                            </span>
                        )}
                        {monthStats.izin > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-800">
                                <span className="size-1.5 rounded-full bg-sky-500" />
                                {monthStats.izin} Izin/Cuti
                            </span>
                        )}
                    </div>
                </div>

                {/* Day-of-week header */}
                <div className="grid grid-cols-7 gap-1.5">
                    {DAY_HEADERS.map((d, idx) => (
                        <div
                            key={d}
                            className={cn(
                                'py-1 text-center text-[11px] font-semibold uppercase tracking-wider',
                                idx === 6 || (!isFieldWorker && idx === 5)
                                    ? 'text-rose-600'
                                    : 'text-muted-foreground',
                            )}
                        >
                            {d}
                        </div>
                    ))}

                    {/* Calendar Day Cells */}
                    {cells.map((cell, idx) => {
                        if (!cell.iso || !cell.day) {
                            return (
                                <div
                                    key={`empty-${idx}`}
                                    className="h-14 rounded-lg bg-muted/15 sm:h-16"
                                />
                            );
                        }

                        const rec = recordMap.get(cell.iso);
                        const meta = rec ? STATUS_META[rec.status] : null;
                        const holiday = holidays[cell.iso] ?? null;
                        const isToday = cell.iso === todayDate;
                        const isSelected = cell.iso === selectedIso;

                        const cellTooltip = holiday
                            ? `${holiday.kind === 'national' ? 'Libur Nasional' : 'Libur Dadakan'}: ${holiday.name}${rec ? ` (${meta?.label ?? rec.status})` : ''}`
                            : rec
                              ? `${meta?.label ?? rec.status}${rec.check_in_time ? ` · ${rec.check_in_time}` : ''}`
                              : cell.isOffDay
                                ? isFieldWorker
                                    ? 'Libur Akhir Pekan (Karyawan Lapangan: Minggu)'
                                    : 'Libur Akhir Pekan (Karyawan Studio: Sabtu & Minggu)'
                                : undefined;

                        return (
                            <button
                                key={cell.iso}
                                type="button"
                                title={cellTooltip}
                                onClick={() => setSelectedIso(cell.iso!)}
                                className={cn(
                                    'relative flex h-14 flex-col justify-between rounded-lg border p-1.5 text-left transition sm:h-16 sm:p-2',
                                    meta
                                        ? meta.cellBg
                                        : holiday?.kind === 'national'
                                          ? 'border-rose-200 bg-rose-50/90 hover:border-rose-400'
                                          : holiday?.kind === 'studio'
                                            ? 'border-dashed border-rose-300 bg-rose-50/85 hover:border-rose-400'
                                            : cell.isOffDay
                                              ? 'border-rose-200/60 bg-rose-50/40 hover:border-rose-300'
                                              : 'border-border/60 bg-background hover:border-foreground/30 hover:bg-muted/20',
                                    isSelected && 'ring-2 ring-[#46797b] ring-offset-1',
                                )}
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className={cn(
                                            'inline-flex size-5 items-center justify-center rounded-full font-mono text-[11px] font-semibold tabular-nums',
                                            isToday
                                                ? 'bg-[#46797b] text-white'
                                                : holiday
                                                  ? 'text-rose-600'
                                                  : cell.isOffDay && !rec
                                                    ? 'text-rose-500'
                                                    : 'text-foreground',
                                        )}
                                    >
                                        {cell.day}
                                    </span>
                                    <div className="flex shrink-0 items-center gap-0.5">
                                        {holiday && (
                                            <span
                                                className={cn(
                                                    'size-2 shrink-0 rounded-full',
                                                    holiday.kind === 'national'
                                                        ? 'bg-rose-500'
                                                        : 'bg-rose-400 ring-1 ring-rose-600/60',
                                                )}
                                                aria-hidden="true"
                                            />
                                        )}
                                        {meta && (
                                            <span
                                                className={cn(
                                                    'size-2 shrink-0 rounded-full',
                                                    meta.dot,
                                                )}
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>
                                </div>

                                {rec ? (
                                    <div className="min-w-0">
                                        <p className="truncate text-[10px] font-semibold leading-tight text-foreground">
                                            {rec.mode === 'wfh'
                                                ? 'WFH'
                                                : (meta?.short ?? rec.status)}
                                        </p>
                                        {rec.check_in_time && (
                                            <p className="hidden truncate font-mono text-[9.5px] leading-tight text-muted-foreground sm:block">
                                                {rec.check_in_time}
                                                {rec.check_out_time
                                                    ? `–${rec.check_out_time}`
                                                    : ''}
                                            </p>
                                        )}
                                    </div>
                                ) : holiday ? (
                                    <div className="min-w-0">
                                        <p className="truncate text-[9.5px] font-semibold leading-tight text-rose-700 sm:hidden">
                                            {holiday.kind === 'national' ? 'Libur Nas.' : 'Libur'}
                                        </p>
                                        <p className="hidden truncate text-[9.5px] font-semibold leading-tight text-rose-700 sm:block">
                                            {holiday.name}
                                        </p>
                                    </div>
                                ) : cell.isOffDay ? (
                                    <p className="truncate text-[9.5px] font-medium leading-tight text-rose-500/85">
                                        Libur
                                    </p>
                                ) : null}
                            </button>
                        );
                    })}
                </div>

                {/* Compact Legend */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-emerald-500" />
                        Hadir Penuh
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-[#46797b]" />
                        Site Visit
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-amber-500" />
                        Kurang Jam
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-sky-500" />
                        Izin / Cuti / Sakit
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm border border-rose-200/80 bg-rose-50" />
                        Libur Akhir Pekan ({isFieldWorker ? 'Minggu' : 'Sab–Min'})
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-rose-500" />
                        Tanggal Merah Nasional (tanpa Cuti Bersama)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-sm border border-dashed border-rose-400 bg-rose-50" />
                        Libur Dadakan
                    </span>
                </div>

                {monthHolidaysList.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-rose-200/70 bg-rose-50/60 px-3 py-2 text-[11px]">
                        <span className="mr-1 font-semibold text-rose-700">Libur Bulan Ini:</span>
                        {monthHolidaysList.map((h) => (
                            <span
                                key={h.date}
                                className={cn(
                                    'inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-medium text-rose-700 ring-1',
                                    h.kind === 'national'
                                        ? 'ring-rose-200'
                                        : 'border border-dashed border-rose-300 ring-0',
                                )}
                            >
                                <span className="font-mono text-[10px] font-semibold">
                                    {formatShortDateId(h.date)}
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
            </div>

            {/* Right: Selected Day Detail Card */}
            <aside className="flex flex-col rounded-xl border bg-muted/20 p-4">
                <div className="flex items-start justify-between gap-2 border-b pb-3">
                    <div>
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Detail Kehadiran
                        </p>
                        <h3 className="mt-0.5 text-sm font-semibold text-foreground capitalize">
                            {formatFullDateId(selectedIso)}
                        </h3>
                    </div>
                    {selectedMeta && (
                        <span
                            className={cn(
                                'shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                selectedMeta.badge,
                            )}
                        >
                            {selectedMeta.label}
                        </span>
                    )}
                </div>

                {selectedHoliday && (
                    <div
                        className={cn(
                            'mt-3 rounded-lg border px-3 py-2.5 text-xs',
                            selectedHoliday.kind === 'national'
                                ? 'border-rose-200 bg-rose-50/90 text-rose-800'
                                : 'border-dashed border-rose-300 bg-rose-50/85 text-rose-800',
                        )}
                    >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                            {selectedHoliday.kind === 'national'
                                ? 'Tanggal Merah Nasional'
                                : 'Libur Dadakan / Studio'}
                        </p>
                        <p className="mt-0.5 font-semibold text-rose-900">{selectedHoliday.name}</p>
                        <p className="mt-1 text-[11px] text-rose-700/90">
                            Hari libur resmi — presensi terkunci otomatis.
                        </p>
                    </div>
                )}

                {selectedRecord ? (
                    <div className="mt-3.5 flex flex-1 flex-col gap-3 text-xs">
                        {/* Mode */}
                        <div className="flex items-center justify-between rounded-lg border bg-card px-3 py-2">
                            <span className="text-muted-foreground">Mode Kerja</span>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                                {selectedRecord.mode === 'site_visit' ? (
                                    <>
                                        <HardHat className="size-3.5 text-[#46797b]" />
                                        Site Visit
                                    </>
                                ) : selectedRecord.mode === 'wfh' ? (
                                    <>
                                        <Laptop className="size-3.5 text-sky-600" />
                                        WFH (Remote)
                                    </>
                                ) : (
                                    <>
                                        <Building2 className="size-3.5 text-muted-foreground" />
                                        Kantor
                                        {selectedRecord.check_in_distance_meters !== null &&
                                        selectedRecord.check_in_distance_meters !== undefined
                                            ? ` (${selectedRecord.check_in_distance_meters}m)`
                                            : ''}
                                    </>
                                )}
                            </span>
                        </div>

                        {/* Check-in / Check-out */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-lg border bg-card px-3 py-2.5">
                                <p className="text-[10.5px] text-muted-foreground">Jam Masuk</p>
                                <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                                    {selectedRecord.check_in_time ?? '—'}
                                </p>
                            </div>
                            <div className="rounded-lg border bg-card px-3 py-2.5">
                                <p className="text-[10.5px] text-muted-foreground">Jam Pulang</p>
                                <p className="mt-0.5 font-mono text-sm font-bold text-foreground">
                                    {selectedRecord.check_out_time ?? '—'}
                                </p>
                            </div>
                        </div>

                        {/* Duration & Shortage */}
                        <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-lg border bg-card px-3 py-2.5">
                                <p className="text-[10.5px] text-muted-foreground">Durasi Kerja</p>
                                <p className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground">
                                    <Clock className="size-3 text-[#46797b]" />
                                    {formatDuration(selectedRecord.actual_work_minutes)}
                                </p>
                            </div>
                            <div className="rounded-lg border bg-card px-3 py-2.5">
                                <p className="text-[10.5px] text-muted-foreground">Kekurangan</p>
                                <p
                                    className={cn(
                                        'mt-0.5 font-mono text-xs font-semibold',
                                        selectedRecord.shortage_minutes > 0
                                            ? 'text-amber-700'
                                            : 'text-muted-foreground',
                                    )}
                                >
                                    {selectedRecord.shortage_minutes > 0
                                        ? `-${selectedRecord.shortage_minutes} mnt`
                                        : '0 mnt'}
                                </p>
                            </div>
                        </div>

                        {/* Project / Notes */}
                        {(selectedRecord.site_visit_project_name || selectedRecord.notes) && (
                            <div className="rounded-lg border bg-card px-3 py-2.5">
                                <p className="text-[10.5px] text-muted-foreground">
                                    Proyek / Catatan
                                </p>
                                {selectedRecord.site_visit_project_name && (
                                    <p className="mt-0.5 font-semibold text-foreground">
                                        {selectedRecord.site_visit_project_name}
                                    </p>
                                )}
                                {selectedRecord.notes && (
                                    <p className="mt-0.5 leading-relaxed text-muted-foreground">
                                        {selectedRecord.notes}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                ) : selectedHoliday ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                        <CalendarDays className="size-8 text-rose-400" />
                        <p className="mt-2.5 text-xs font-semibold text-rose-700">
                            Tidak Ada Jadwal Presensi
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                            Anda tidak wajib presensi pada hari libur resmi ini.
                        </p>
                    </div>
                ) : selectedIsOffDay ? (
                    <div className="mt-3 flex flex-1 flex-col items-center justify-center rounded-xl border border-rose-200/70 bg-rose-50/60 px-4 py-8 text-center">
                        <CalendarDays className="size-8 text-rose-400" />
                        <p className="mt-2.5 text-xs font-semibold text-rose-700">
                            Hari Libur Akhir Pekan
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-rose-700/80">
                            {isFieldWorker
                                ? 'Jadwal libur rutin Karyawan Lapangan (khusus hari Minggu; Sabtu hari kerja).'
                                : 'Jadwal libur rutin Karyawan Studio (Sabtu & Minggu).'}
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                        <CalendarDays className="size-8 text-muted-foreground/40" />
                        <p className="mt-2.5 text-xs font-medium text-muted-foreground">
                            Tidak ada catatan presensi pada tanggal ini.
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground/80">
                            Klik tanggal bertanda warna di kalender untuk melihat detail jam kerja.
                        </p>
                    </div>
                )}
            </aside>
        </div>
    );
}
