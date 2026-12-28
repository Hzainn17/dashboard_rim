import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getHolidaysForMonth, getIndonesianHoliday } from '@/lib/indonesian-holidays';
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
const YEAR_OPTIONS = Array.from({ length: 16 }, (_, idx) => 2020 + idx);

function toIso(year: number, month1Based: number, day: number): string {
    return `${year}-${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDate(iso?: string | null, compact = false): string {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return '';
    }
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dayNum = String(d).padStart(2, '0');
    if (compact) {
        return `${dayNum} ${SHORT_MONTHS[m - 1]} ${y}`;
    }
    return `${FULL_DAYS[dt.getDay()]}, ${dayNum} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export interface ConstructionDatePickerProps {
    value: string;
    onChange: (value: string) => void;
    required?: boolean;
    placeholder?: string;
    className?: string;
    compact?: boolean;
    disabled?: boolean;
    ariaLabel?: string;
}

export function ConstructionDatePicker({
    value,
    onChange,
    required = false,
    placeholder = 'Pilih tanggal',
    className,
    compact = false,
    disabled = false,
    ariaLabel,
}: ConstructionDatePickerProps) {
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

    const triggerRef = useRef<HTMLButtonElement>(null);
    const popoverRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
            setViewYear(Number(value.slice(0, 4)));
            setViewMonth(Number(value.slice(5, 7)));
        }
    }, [value]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                triggerRef.current &&
                !triggerRef.current.contains(target) &&
                (!popoverRef.current || !popoverRef.current.contains(target))
            ) {
                setOpen(false);
            }
        };
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpen(false);
            }
        };
        const handleScrollOrResize = (e: Event) => {
            if (popoverRef.current && e.target instanceof Node && popoverRef.current.contains(e.target)) {
                return;
            }
            setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleEscape);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleEscape);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [open]);

    const handleToggle = () => {
        if (disabled) {
            return;
        }
        if (!open && triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            const popoverWidth = 304;
            const estimatedHeight = 368;
            const spaceBelow = window.innerHeight - rect.bottom;
            const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
            const top = openUp
                ? Math.max(10, rect.top - estimatedHeight - 6)
                : Math.max(10, Math.min(window.innerHeight - estimatedHeight - 10, rect.bottom + 6));
            const left = Math.max(10, Math.min(rect.left, window.innerWidth - popoverWidth - 10));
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
        for (let i = 0; i < firstDow; i++) {
            arr.push({ day: null, iso: null });
        }
        for (let d = 1; d <= daysInMonth; d++) {
            arr.push({ day: d, iso: toIso(viewYear, viewMonth, d) });
        }
        while (arr.length % 7 !== 0) {
            arr.push({ day: null, iso: null });
        }
        return arr;
    }, [viewYear, viewMonth]);

    const monthHolidays = useMemo(
        () => getHolidaysForMonth(viewYear, viewMonth),
        [viewYear, viewMonth],
    );

    const yearOptions = useMemo(() => {
        if (YEAR_OPTIONS.includes(viewYear)) {
            return YEAR_OPTIONS;
        }
        return [...YEAR_OPTIONS, viewYear].sort((a, b) => a - b);
    }, [viewYear]);

    return (
        <div className={cn('relative', compact ? 'inline-block' : 'w-full')}>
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
                ref={triggerRef}
                type="button"
                disabled={disabled}
                aria-label={ariaLabel}
                onClick={handleToggle}
                className={cn(
                    'flex h-9 w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-xs font-medium text-slate-800 shadow-2xs transition outline-none hover:border-slate-300 focus:border-blue-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400',
                    open && 'border-blue-500 ring-2 ring-blue-500/15',
                    compact && 'w-auto min-w-[132px] px-2.5',
                    className,
                )}
            >
                <span className={cn('truncate', !value && 'font-normal text-slate-400')}>
                    {value ? formatDisplayDate(value, compact) : placeholder}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                    {value && !required && !disabled && (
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
                            className="rounded p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                            <X className="h-3 w-3" />
                        </span>
                    )}
                    <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
                </span>
            </button>

            {open && (
                <div
                    ref={popoverRef}
                    style={{ top: `${popoverPos.top}px`, left: `${popoverPos.left}px` }}
                    className="fixed z-[120] w-[304px] rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xl"
                >
                    {/* Header with prev/next & Month/Year dropdowns */}
                    <div className="mb-3 flex items-center justify-between gap-1.5">
                        <button
                            type="button"
                            onClick={() => shiftMonth(-1)}
                            aria-label="Bulan sebelumnya"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50/70 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex items-center gap-1.5">
                            <select
                                aria-label="Pilih bulan"
                                value={viewMonth}
                                onChange={(e) => setViewMonth(Number(e.target.value))}
                                className="h-7 rounded-lg border border-slate-200 bg-slate-50/80 px-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                            >
                                {MONTH_NAMES.map((name, idx) => (
                                    <option key={name} value={idx + 1}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                            <select
                                aria-label="Pilih tahun"
                                value={viewYear}
                                onChange={(e) => setViewYear(Number(e.target.value))}
                                className="h-7 rounded-lg border border-slate-200 bg-slate-50/80 px-1.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                            >
                                {yearOptions.map((y) => (
                                    <option key={y} value={y}>
                                        {y}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            onClick={() => shiftMonth(1)}
                            aria-label="Bulan berikutnya"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50/70 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                        >
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    {/* Weekday headers */}
                    <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10.5px] font-bold tracking-wide text-slate-400">
                        {DAY_HEADERS.map((h, i) => (
                            <div key={h} className={cn('py-0.5', i === 6 && 'text-rose-500')}>
                                {h}
                            </div>
                        ))}
                    </div>

                    {/* Day grid */}
                    <div className="grid grid-cols-7 gap-1">
                        {cells.map((c, idx) => {
                            if (!c.day || !c.iso) {
                                return <div key={`empty-${idx}`} className="h-8" />;
                            }
                            const holiday = getIndonesianHoliday(c.iso);
                            const isSunday = idx % 7 === 6;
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
                                        'relative flex h-8 flex-col items-center justify-center rounded-xl text-[11.5px] font-semibold transition',
                                        isSelected
                                            ? 'bg-gradient-to-br from-[#0F3D91] to-[#1D63DC] text-white shadow-sm'
                                            : holiday?.kind === 'national'
                                              ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80 hover:bg-rose-100'
                                              : holiday?.kind === 'cuti_bersama'
                                                ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 hover:bg-amber-100'
                                                : isSunday
                                                  ? 'text-rose-500 hover:bg-rose-50/70'
                                                  : 'text-slate-700 hover:bg-slate-100',
                                        isToday && !isSelected && 'ring-1.5 ring-blue-500 text-blue-700',
                                    )}
                                >
                                    <span className="leading-none">{c.day}</span>
                                    {holiday && (
                                        <span
                                            className={cn(
                                                'mt-0.5 h-1 w-1 rounded-full',
                                                isSelected
                                                    ? 'bg-white'
                                                    : holiday.kind === 'national'
                                                      ? 'bg-rose-500'
                                                      : 'bg-amber-500',
                                            )}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Holidays summary */}
                    <div className="mt-3 border-t border-slate-100 pt-2.5">
                        {monthHolidays.length > 0 ? (
                            <div className="max-h-20 space-y-1 overflow-y-auto pr-1">
                                <p className="text-[9.5px] font-bold tracking-wider text-rose-600 uppercase">
                                    Libur Bulan Ini
                                </p>
                                {monthHolidays.map((h) => (
                                    <div key={h.date} className="flex items-start gap-1.5 text-[10px] leading-tight">
                                        <span
                                            className={cn(
                                                'mt-1 h-1.5 w-1.5 shrink-0 rounded-full',
                                                h.kind === 'national' ? 'bg-rose-500' : 'bg-amber-500',
                                            )}
                                        />
                                        <span className="font-mono font-bold text-slate-700">
                                            {h.date.slice(8)} {SHORT_MONTHS[viewMonth - 1]}
                                        </span>
                                        <span className="text-slate-500">{h.name}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-[10.5px] text-slate-400">
                                Tidak ada libur nasional di bulan {MONTH_NAMES[viewMonth - 1]}.
                            </p>
                        )}
                    </div>

                    {/* Footer actions */}
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11.5px]">
                        <button
                            type="button"
                            onClick={() => {
                                onChange(todayIso);
                                setOpen(false);
                            }}
                            className="font-semibold text-blue-600 transition hover:text-blue-800 hover:underline"
                        >
                            Hari Ini
                        </button>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="rounded-lg px-2 py-0.5 font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
