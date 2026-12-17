import { useMemo, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    Calendar,
    Check,
    Folder,
    LogIn,
    LogOut,
    MapPin,
    MessageSquare,
    Upload,
    Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { useAttendance } from './attendance-context';
import { MemberAvatar } from './member-avatar';
import { calendarEventStyle, type UnifiedCalendarEvent } from './studio-calendar';

type LiveActivityItem = {
    id: number;
    user_id?: number | null;
    action: string;
    description: string;
    time?: string;
    created_at: string;
    created_at_human?: string;
    user?: {
        id: number;
        name: string;
        photo_url?: string | null;
    } | null;
};

const SHORT_DAYS = ['Mg', 'Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb'];

function jakartaKey(date: Date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
}

function getEventIcon(type: UnifiedCalendarEvent['type']) {
    if (type === 'site_visit' || type === 'field_schedule') return MapPin;
    if (type === 'deadline' || type === 'milestone') return Folder;
    if (type === 'meeting') return Users;
    return Calendar;
}

export function StudioAgenda() {
    const { calendarEvents = [] } = usePage<PageProps & { calendarEvents?: UnifiedCalendarEvent[] }>().props;
    const { now } = useAttendance();
    const baseDate = now ?? new Date();
    const todayKey = jakartaKey(baseDate);
    const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

    const monthTitle = useMemo(
        () =>
            new Intl.DateTimeFormat('id-ID', {
                timeZone: 'Asia/Jakarta',
                month: 'long',
                year: 'numeric',
            }).format(baseDate),
        [baseDate],
    );

    const weekStrip = useMemo(() => {
        const [y, m, d] = todayKey.split('-').map(Number);
        const anchor = new Date(y, m - 1, d);
        const items = [];
        for (let offset = -2; offset <= 2; offset++) {
            const dt = new Date(anchor);
            dt.setDate(anchor.getDate() + offset);
            const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
            items.push({
                iso,
                dayShort: SHORT_DAYS[dt.getDay()],
                dayNum: dt.getDate(),
                isToday: iso === todayKey,
                hasEvents: calendarEvents.some((e) => e.date === iso),
            });
        }
        return items;
    }, [todayKey, calendarEvents]);

    const dayEvents = useMemo(
        () =>
            calendarEvents
                .filter((e) => e.date === selectedDateKey)
                .sort((a, b) => a.time.localeCompare(b.time)),
        [calendarEvents, selectedDateKey],
    );

    return (
        <section
            aria-labelledby="agenda-title"
            className="flex flex-col rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm"
        >
            <div className="flex items-center justify-between">
                <div>
                    <h2 id="agenda-title" className="text-sm font-semibold capitalize text-[#151A1C]">
                        {monthTitle}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                        {dayEvents.length} agenda {selectedDateKey === todayKey ? 'hari ini' : 'tanggal dipilih'}
                    </p>
                </div>
                <Calendar strokeWidth={1.65} className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>

            {/* Nuvio 5-Day Horizontal Strip */}
            <div className="mt-4 grid grid-cols-5 gap-1 text-center">
                {weekStrip.map((day) => {
                    const isSelected = day.iso === selectedDateKey;
                    return (
                        <button
                            key={day.iso}
                            type="button"
                            onClick={() => setSelectedDateKey(day.iso)}
                            className="flex flex-col items-center gap-1.5 rounded-xl py-1 transition outline-none hover:bg-slate-50"
                        >
                            <span className="text-[11px] font-medium text-slate-400">
                                {day.dayShort}
                            </span>
                            <span
                                className={cn(
                                    'relative flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors',
                                    isSelected
                                        ? 'bg-[#46797B] text-white shadow-sm'
                                        : day.isToday
                                        ? 'bg-[#EAF2F3] text-[#2E5557]'
                                        : 'text-slate-700',
                                )}
                            >
                                {day.dayNum}
                                {day.hasEvents && !isSelected && (
                                    <span className="absolute bottom-1 h-1 w-1 rounded-full bg-[#46797B]" />
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Event List */}
            <div className="mt-4 flex flex-1 flex-col gap-2">
                {dayEvents.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F6F8F9] px-4 py-8 text-center text-xs text-slate-400">
                        Tidak ada agenda terjadwal pada tanggal ini.
                    </div>
                ) : (
                    dayEvents.slice(0, 4).map((item) => {
                        const style = calendarEventStyle[item.type] ?? calendarEventStyle.meeting;
                        const Icon = getEventIcon(item.type);
                        return (
                            <div
                                key={item.id}
                                className="flex items-center gap-3 rounded-2xl bg-[#F6F8F9] px-3 py-2.5 ring-1 ring-slate-100"
                            >
                                <span className="w-10 shrink-0 font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                                    {item.is_all_day ? 'Hari' : item.time}
                                </span>
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                                    <Icon strokeWidth={1.65} className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-xs font-semibold text-[#151A1C]">
                                        {item.title}
                                    </p>
                                    <p className="truncate text-[10.5px] text-slate-400">
                                        {item.location || item.project_name || style.label}
                                    </p>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <Link
                href={route('calendar.index')}
                className="mt-4 flex h-10 w-full items-center justify-center rounded-full bg-[#46797B] text-xs font-semibold text-white shadow-sm shadow-[#46797B]/20 transition hover:bg-[#3A6668]"
            >
                Lihat Semua Agenda
            </Link>
        </section>
    );
}

function getActivityIcon(action: string) {
    if (action.includes('checkin')) return LogIn;
    if (action.includes('checkout')) return LogOut;
    if (action.includes('site_visit')) return MapPin;
    if (action.includes('approval') || action.includes('leave') || action.includes('overtime')) return Check;
    if (action.includes('project') || action.includes('task')) return Folder;
    if (action.includes('calendar')) return Calendar;
    if (action.includes('upload')) return Upload;
    return MessageSquare;
}

export function ActivityFeed() {
    const { activities = [] } = usePage<PageProps & { activities?: LiveActivityItem[] }>().props;

    return (
        <section
            aria-labelledby="activity-title"
            className="flex h-full flex-col rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm"
        >
            <div className="mb-3.5 flex items-center justify-between">
                <div>
                    <h2 id="activity-title" className="text-sm font-semibold text-[#151A1C]">
                        Aktivitas Tim
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-400">Pembaruan terbaru dari studio</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF2F3] px-2.5 py-1 text-[10.5px] font-semibold text-[#2E5557]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#46797B]" aria-hidden="true" />
                    Live
                </span>
            </div>
            {activities.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F6F8F9] px-4 py-10 text-center text-xs text-slate-400">
                    Belum ada aktivitas terbaru di studio.
                </div>
            ) : (
                <ul className="flex flex-col gap-1.5">
                    {activities.map((a) => {
                        const Icon = getActivityIcon(a.action);
                        const userName = a.user?.name ?? 'Sistem Studio';
                        return (
                            <li
                                key={a.id}
                                className="flex items-start gap-3 rounded-xl p-2 transition-colors hover:bg-slate-50"
                            >
                                <div className="relative shrink-0">
                                    <MemberAvatar
                                        id={a.user?.id ?? 1}
                                        name={userName}
                                        photoUrl={a.user?.photo_url}
                                        className={cn(
                                            'size-8 text-[11px] ring-0',
                                            a.user?.photo_url && 'bg-white',
                                        )}
                                    />
                                    <span className="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full border border-slate-200 bg-white text-[#46797B]">
                                        <Icon strokeWidth={1.75} className="h-2.5 w-2.5" aria-hidden="true" />
                                    </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs leading-relaxed text-[#151A1C]">{a.description}</p>
                                    <p className="mt-0.5 font-mono text-[10.5px] text-slate-400 tabular-nums">
                                        {a.time ? `${a.time} WIB` : ''}
                                        {a.created_at_human ? ` · ${a.created_at_human}` : ''}
                                    </p>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}
