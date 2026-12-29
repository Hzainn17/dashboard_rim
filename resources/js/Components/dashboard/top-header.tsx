import { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Bell, CheckCircle2, LogIn, Menu, Search } from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { Kbd } from '@/Components/ui/kbd';
import { cn } from '@/lib/utils';
import { type PageProps } from '@/types';
import { formatClock, useAttendance } from './attendance-context';

export function TopHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
    const { auth, notifications: serverNotifications = [] } = usePage<PageProps>().props;
    const isFreelancer = Boolean(auth?.isFreelancer);
    const inputRef = useRef<HTMLInputElement>(null);
    const [isMac, setIsMac] = useState(true);
    const [items, setItems] = useState(serverNotifications);
    const { now, checkedInAt, checkedOutAt } = useAttendance();

    useEffect(() => {
        setItems(serverNotifications);
    }, [serverNotifications]);

    const unread = items.filter((n) => n.unread).length;
    const isWorking = !!checkedInAt && !checkedOutAt;
    const hasCheckedOut = !!checkedOutAt;

    const handleMarkAllRead = () => {
        setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
        router.post(
            route('notifications.mark-read'),
            { scope: 'studio' },
            { preserveScroll: true, preserveState: true },
        );
    };

    const handleNotificationClick = (item: (typeof items)[number]) => {
        if (item.unread) {
            setItems((prev) =>
                prev.map((x) => (x.id === item.id ? { ...x, unread: false } : x)),
            );
            router.post(
                route('notifications.mark-read'),
                { scope: 'studio' },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onFinish: () => {
                        if (item.url) {
                            router.visit(item.url);
                        }
                    },
                },
            );
            return;
        }
        if (item.url) {
            router.visit(item.url);
        }
    };

    useEffect(() => {
        setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                inputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-slate-200/70 bg-[#EEF1F3]/90 px-4 backdrop-blur-md md:px-6 lg:px-8">
            <button
                type="button"
                onClick={onOpenMenu}
                className="-ml-1 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-sm outline-none hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[#46797B]/30 lg:hidden"
            >
                <Menu className="h-4 w-4" aria-hidden="true" />
                <span className="sr-only">Buka menu navigasi</span>
            </button>

            <div className="relative max-w-md flex-1">
                <label htmlFor="global-search" className="sr-only">
                    Cari proyek, karyawan, atau dokumen
                </label>
                <Search strokeWidth={1.65} className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                    ref={inputRef}
                    id="global-search"
                    type="search"
                    placeholder="Cari proyek, karyawan, dokumen…"
                    className="h-10 w-full rounded-full border border-slate-200/80 bg-white py-2 pr-16 pl-10 text-xs text-slate-800 shadow-sm outline-none placeholder:text-slate-400 focus:border-[#46797B] focus:ring-2 focus:ring-[#46797B]/20"
                />
                <span className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 items-center gap-0.5 sm:flex">
                    <Kbd>{isMac ? '⌘' : 'Ctrl'}</Kbd>
                    <Kbd>K</Kbd>
                </span>
            </div>

            <div className="ml-auto flex items-center gap-2">
                {/* Highlighted Quick Attendance Button — paired cleanly right beside the WIB timer */}
                {isFreelancer ? (
                    <span className="hidden h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#46797B]/25 bg-[#EAF2F3] px-3.5 text-xs font-semibold text-[#2E5557] sm:inline-flex">
                        Freelance · Proyek
                    </span>
                ) : (
                    <button
                        type="button"
                        onClick={() => router.visit(route('attendance.index'))}
                        className={cn(
                            'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40',
                            hasCheckedOut
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : isWorking
                                ? 'border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100'
                                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-md shadow-emerald-600/25 ring-2 ring-emerald-500/20 hover:from-emerald-700 hover:to-emerald-600',
                        )}
                    >
                        {!isWorking && !hasCheckedOut && (
                            <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-200 opacity-85" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                            </span>
                        )}
                        {isWorking || hasCheckedOut ? (
                            <CheckCircle2 strokeWidth={1.75} className="h-4 w-4 shrink-0" aria-hidden="true" />
                        ) : (
                            <LogIn strokeWidth={1.75} className="h-4 w-4 shrink-0" aria-hidden="true" />
                        )}
                        <span className="hidden sm:inline">
                            {hasCheckedOut
                                ? 'Presensi Selesai'
                                : isWorking
                                  ? 'Sedang Bekerja'
                                  : 'Check-in Cepat'}
                        </span>
                        <span className="sm:hidden">
                            {hasCheckedOut
                                ? 'Selesai'
                                : isWorking
                                  ? 'Hadir'
                                  : 'Check-in'}
                        </span>
                    </button>
                )}

                <div
                    className="hidden h-10 items-center gap-2 rounded-full border border-slate-200/80 bg-white px-3.5 shadow-sm md:flex"
                    aria-label="Jam server"
                >
                    <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
                    </span>
                    <span className="text-[11px] font-medium text-slate-400">WIB</span>
                    <time className="font-mono text-xs font-medium text-slate-700 tabular-nums" suppressHydrationWarning>
                        {now ? formatClock(now) : '--:--:--'}
                    </time>
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-sm outline-none transition hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[#46797B]/30">
                        <Bell strokeWidth={1.65} className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">Notifikasi, {unread} belum dibaca</span>
                        {unread > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#46797B] px-1 text-[10px] font-semibold text-white">
                                {unread}
                            </span>
                        )}
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="max-h-[75vh] w-80 overflow-y-auto shadow-lg">
                        <DropdownMenuGroup>
                            <DropdownMenuLabel className="flex items-center justify-between">
                                <span>Notifikasi</span>
                                {unread > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleMarkAllRead}
                                        className="text-xs font-normal text-primary hover:underline"
                                    >
                                        Tandai dibaca
                                    </button>
                                )}
                            </DropdownMenuLabel>
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                            {items.length === 0 ? (
                                <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                                    Belum ada notifikasi aktivitas terbaru.
                                </div>
                            ) : (
                                items.map((n) => (
                                    <DropdownMenuItem
                                        key={n.id}
                                        onClick={() => handleNotificationClick(n)}
                                        className="cursor-pointer items-start gap-2.5 py-2"
                                    >
                                        <span
                                            className={cn('mt-1.5 size-1.5 shrink-0 rounded-full', n.unread ? 'bg-primary' : 'bg-transparent')}
                                            aria-hidden="true"
                                        />
                                        <span className="flex flex-col gap-0.5">
                                            <span className={cn('text-sm leading-snug', n.unread ? 'font-medium' : 'text-muted-foreground')}>
                                                {n.title}
                                            </span>
                                            <span className="text-xs text-muted-foreground">{n.time}</span>
                                        </span>
                                    </DropdownMenuItem>
                                ))
                            )}
                        </DropdownMenuGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
}
