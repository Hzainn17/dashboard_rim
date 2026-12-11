import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
    getHolidaysForMonth,
    getIndonesianHoliday,
    getWeekendInfo,
} from '@/lib/indonesian-holidays';
import { cn } from '@/lib/utils';

const MONTH_NAMES = [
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

const SHORT_MONTHS = [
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

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const FULL_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function toIso(year: number, month1Based: number, day: number): string {
    return `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDate(iso?: string | null): string {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return `${FULL_DAYS[dt.getDay()]}, ${String(d).padStart(2, '0')} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export interface HolidayDatePickerProps {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
    className?: string;
    warnWeekend?: boolean;
}

export function HolidayDatePicker({
    value,
    onChange,
    required = false,
    placeholder = 'Pilih tanggal...',
    className,
    warnWeekend = true,
}: HolidayDatePickerProps) {
    const today = useMemo(() => new Date(), []);
    const todayIso = toIso(today.getFullYear(), today.getMonth() + 1, today.getDate());

    const initialYm = useMemo(() => {
        if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
            return { y: Number(value.slice(0, 4)), m: Number(value.slice(5, 7)) };
        }
        return { y: today.getFullYear(), m: today.getMonth() + 1 };
    }, [value, today]);

    const [open, setOpen] = useState(false);
    const [viewYear, setViewYear] = useState(initialYm.y);
    const [viewMonth, setViewMonth] = useState(initialYm.m);
    const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({
        top: 0,
        left: 0,
    });
    const rootRef = useRef<HTMLDivElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
            setViewYear(Number(value.slice(0, 4)));
            setViewMonth(Number(value.slice(5, 7)));
        }
    }, [value]);

    useEffect(() => {
        if (!open) return;
        const onDocClick = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                rootRef.current &&
                !rootRef.current.contains(target) &&
                (!popoverRef.current || !popoverRef.current.contains(target))
            ) {
                setOpen(false);
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onDocClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onDocClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const handleToggle = () => {
        if (!open && rootRef.current) {
            const rect = rootRef.current.getBoundingClientRect();
            const popoverWidth = 296;
            const estimatedHeight = 365;
            const spaceBelow = window.innerHeight - rect.bottom;
            const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
            const top = openUp
                ? Math.max(8, rect.top - estimatedHeight - 6)
                : Math.min(window.innerHeight - estimatedHeight - 8, rect.bottom + 6);
            const left = Math.max(8, Math.min(rect.left, window.innerWidth - popoverWidth - 8));
            setPopoverPos({ top, left });
        }
        setOpen((prev) => !prev);
    };

    const shiftMonth = (delta: number) => {
        let nm = viewMonth + delta;
        let ny = viewYear;
        if (nm < 1) {
            nm = 12;
            ny -= 1;
        } else if (nm > 12) {
            nm = 1;
            ny += 1;
        }
        setViewMonth(nm);
        setViewYear(ny);
    };

    const cells = useMemo(() => {
        const firstDow = (new Date(viewYear, viewMonth - 1, 1).getDay() + 6) % 7;
        const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
        const arr: Array<{ day: number | null; iso: string | null }> = [];
        for (let i = 0; i < firstDow; i++) arr.push({ day: null, iso: null });
        for (let d = 1; d <= daysInMonth; d++) {
            arr.push({ day: d, iso: toIso(viewYear, viewMonth, d) });
        }
        while (arr.length % 7 !== 0) arr.push({ day: null, iso: null });
        return arr;
    }, [viewYear, viewMonth]);

    const monthHolidays = useMemo(
        () => getHolidaysForMonth(viewYear, viewMonth),
        [viewYear, viewMonth],
    );

    const selectedHoliday = getIndonesianHoliday(value);
    const weekendInfo = getWeekendInfo(value);

    return (
        <div ref={rootRef} className="relative">
            {/* Hidden native input for HTML required validation */}
            {required && (
                <input
                    tabIndex={-1}
                    aria-hidden="true"
                    value={value}
                    onChange={() => {}}
                    required
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-0 opacity-0"
                />
            )}

            <button
                type="button"
                onClick={handleToggle}
                className={cn(
                    'flex h-9 w-full items-center justify-between gap-2 rounded-lg border bg-background px-3 text-left text-xs transition outline-none hover:border-foreground/40 focus:border-primary',
                    selectedHoliday?.kind === 'national' && 'border-rose-400 bg-rose-50/40',
                    selectedHoliday?.kind === 'cuti_bersama' && 'border-amber-400 bg-amber-50/40',
                    className,
                )}
            >
                <span className={cn('truncate font-medium', !value && 'text-muted-foreground')}>
                    {value ? formatDisplayDate(value) : placeholder}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                    {value && !required && (
                        <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange('');
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    onChange('');
                                }
                            }}
                            title="Hapus tanggal"
                            className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <X className="size-3" />
                        </span>
                    )}
                    <CalendarIcon className="size-3.5 text-muted-foreground" />
                </span>
            </button>

            {/* Automatic Holiday / Weekend Warning below input */}
            {selectedHoliday ? (
                <p
                    className={cn(
                        'mt-1 flex items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-semibold',
                        selectedHoliday.kind === 'national'
                            ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                            : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                    )}
                >
                    <AlertTriangle className="size-3 shrink-0" />
                    <span className="truncate">
                        {selectedHoliday.kind === 'national' ? 'Libur Nasional' : 'Cuti Bersama'}:{' '}
                        {selectedHoliday.name}
                    </span>
                </p>
            ) : (
                warnWeekend &&
                weekendInfo.isWeekend && (
                    <p className="mt-1 flex items-center gap-1 rounded-md bg-muted/60 px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
                        <span>Catatan: Jatuh pada hari {weekendInfo.dayName} (akhir pekan)</span>
                    </p>
                )
            )}

            {/* Calendar Popover (fixed viewport-clamped so it never clips inside modals) */}
            {open && (
                <div
                    ref={popoverRef}
                    style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
                    className="fixed z-[100] w-[296px] rounded-xl border bg-card p-3 shadow-2xl"
                >
                    <div className="mb-2 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => shiftMonth(-1)}
                            className="rounded-md border p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <ChevronLeft className="size-3.5" />
                        </button>
                        <span className="text-xs font-bold text-foreground">
                            {MONTH_NAMES[viewMonth - 1]} {viewYear}
                        </span>
                        <button
                            type="button"
                            onClick={() => shiftMonth(1)}
                            className="rounded-md border p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                            <ChevronRight className="size-3.5" />
                        </button>
                    </div>

                    <div className="mb-1 grid grid-cols-7 gap-0.5 text-center text-[10px] font-bold text-muted-foreground">
                        {DAY_HEADERS.map((h, i) => (
                            <div key={h} className={cn('py-0.5', i === 6 && 'text-rose-600')}>
                                {h}
                            </div>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 gap-0.5">
                        {cells.map((c, idx) => {
                            if (!c.day || !c.iso) {
                                return <div key={`e-${idx}`} className="h-8" />;
                            }
                            const holiday = getIndonesianHoliday(c.iso);
                            const isSunday = idx % 7 === 6;
                            const isSaturday = idx % 7 === 5;
                            const isSelected = c.iso === value;
                            const isToday = c.iso === todayIso;

                            return (
                                <button
                                    key={c.iso}
                                    type="button"
                                    title={
                                        holiday
                                            ? `${holiday.kind === 'national' ? 'Libur Nasional' : 'Cuti Bersama'}: ${holiday.name}`
                                            : isSunday
                                              ? 'Hari Minggu'
                                              : undefined
                                    }
                                    onClick={() => {
                                        onChange(c.iso!);
                                        setOpen(false);
                                    }}
                                    className={cn(
                                        'relative flex h-8 flex-col items-center justify-center rounded-lg text-[11px] font-semibold transition',
                                        isSelected
                                            ? 'bg-primary text-primary-foreground shadow-xs'
                                            : holiday?.kind === 'national'
                                              ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100'
                                              : holiday?.kind === 'cuti_bersama'
                                                ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100'
                                                : isSunday
                                                  ? 'text-rose-600 hover:bg-rose-50/70'
                                                  : isSaturday
                                                    ? 'text-muted-foreground hover:bg-muted'
                                                    : 'text-foreground hover:bg-muted',
                                        isToday && !isSelected && 'ring-1 ring-primary',
                                    )}
                                >
                                    <span className="leading-none">{c.day}</span>
                                    {holiday && (
                                        <span
                                            className={cn(
                                                'mt-0.5 size-1 rounded-full',
                                                isSelected
                                                    ? 'bg-white'
                                                    : holiday.kind === 'national'
                                                      ? 'bg-rose-600'
                                                      : 'bg-amber-600',
                                            )}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Holidays list for viewed month */}
                    <div className="mt-2.5 border-t pt-2">
                        {monthHolidays.length > 0 ? (
                            <div className="max-h-24 space-y-1 overflow-y-auto pr-1">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                    Hari Libur Bulan Ini
                                </p>
                                {monthHolidays.map((h) => (
                                    <div
                                        key={h.date}
                                        className="flex items-start gap-1.5 text-[10px] leading-tight"
                                    >
                                        <span
                                            className={cn(
                                                'mt-0.5 size-1.5 shrink-0 rounded-full',
                                                h.kind === 'national' ? 'bg-rose-600' : 'bg-amber-500',
                                            )}
                                        />
                                        <span className="font-mono font-bold text-foreground">
                                            {h.date.slice(8)} {SHORT_MONTHS[viewMonth - 1]}
                                        </span>
                                        <span className="text-muted-foreground">{h.name}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[10px] text-muted-foreground">
                                Tidak ada libur nasional di bulan {MONTH_NAMES[viewMonth - 1]}.
                            </p>
                        )}
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t pt-2 text-[11px]">
                        <button
                            type="button"
                            onClick={() => {
                                onChange(todayIso);
                                setOpen(false);
                            }}
                            className="font-semibold text-primary hover:underline"
                        >
                            Hari Ini
                        </button>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="font-medium text-muted-foreground hover:text-foreground"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
