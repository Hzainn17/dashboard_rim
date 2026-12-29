import * as React from 'react';
import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Bell,
    Building2,
    ChartNoAxesCombined,
    CheckCircle2,
    ChevronsLeft,
    ChevronsRight,
    ChevronRight,
    Construction,
    Database,
    LayoutGrid,
    LogOut,
    Menu,
    Search,
    ShoppingBasket,
    Sparkles,
    X,
} from 'lucide-react';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import { formatCompactRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

export type ConstructionNavId =
    | 'dashboard'
    | 'ai'
    | 'projects'
    | 'purchases'
    | 'office'
    | 'reports'
    | 'master-data'
    | 'finance'
    | 'debts';

interface ConstructionShellProps {
    activeNav: ConstructionNavId;
    activeProject?: {
        id: number;
        code: string;
        name: string;
    } | null;
    searchQuery?: string;
    onSearchChange?: (value: string) => void;
    searchPlaceholder?: string;
    headerActions?: React.ReactNode;
    minimalHeader?: boolean;
    backHref?: string;
    children: React.ReactNode;
}

export function ConstructionShell({
    activeNav,
    activeProject = null,
    searchQuery = '',
    onSearchChange,
    searchPlaceholder = 'Cari proyek, material, atau transaksi...',
    headerActions,
    minimalHeader = false,
    backHref,
    children,
}: ConstructionShellProps) {
    const { auth, studio, constructionNotifications, flash } = usePage<
        PageProps & { flash?: { success?: string; error?: string } }
    >().props;
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const serverAlerts = constructionNotifications?.alerts ?? [];
    const serverActivities = constructionNotifications?.activities ?? [];
    const [activityItems, setActivityItems] = useState(serverActivities);

    useEffect(() => {
        setActivityItems(serverActivities);
    }, [serverActivities]);

    const isAdmin = auth?.user?.role === 'super_admin' || auth?.user?.role === 'admin';
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';
    const unreadActivitiesCount = activityItems.filter((a) => a.unread).length;
    const totalBadgeCount = serverAlerts.length + unreadActivitiesCount;

    const handleMarkAllConstructionRead = () => {
        setActivityItems((prev) => prev.map((a) => ({ ...a, unread: false })));
        router.post(
            route('notifications.mark-read'),
            { scope: 'construction' },
            { preserveScroll: true, preserveState: true },
        );
    };

    const handleActivityClick = (item: (typeof activityItems)[number]) => {
        if (item.unread) {
            setActivityItems((prev) =>
                prev.map((x) => (x.id === item.id ? { ...x, unread: false } : x)),
            );
            router.post(
                route('notifications.mark-read'),
                { scope: 'construction' },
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
    const userName = auth?.user?.name || 'Tim Lapangan';
    const userPosition =
        auth?.user?.employee?.position ||
        (auth?.user?.role === 'super_admin'
            ? 'Super Admin'
            : auth?.user?.role === 'admin'
              ? 'Admin Project'
              : 'Tim Lapangan');

    const resolvedActiveNav: ConstructionNavId =
        activeNav === 'finance' || activeNav === 'debts' ? 'office' : activeNav;

    const navGroups: Array<{
        title: string;
        items: Array<{
            id: ConstructionNavId;
            label: string;
            href: string;
            icon: typeof LayoutGrid;
            hidden?: boolean;
        }>;
    }> = [
        {
            title: '',
            items: [
                {
                    id: 'dashboard',
                    label: 'Dashboard',
                    href: route('construction.index'),
                    icon: LayoutGrid,
                },
                {
                    id: 'ai',
                    label: 'RIM AI',
                    href: route('construction.ai.index'),
                    icon: Sparkles,
                    hidden: !isAdmin,
                },
                {
                    id: 'projects',
                    label: 'Proyek',
                    href: route('construction.projects.index'),
                    icon: Construction,
                },
            ],
        },
        {
            title: 'OPERASIONAL',
            items: [
                {
                    id: 'purchases',
                    label: 'Pembelian',
                    href: route('construction.purchases.index'),
                    icon: ShoppingBasket,
                },
                {
                    id: 'office',
                    label: 'Perusahaan / Kantor',
                    href: route('construction.office.index'),
                    icon: Building2,
                    hidden: !isAdmin,
                },
            ],
        },
        {
            title: 'DATA & ANALITIK',
            items: [
                {
                    id: 'reports',
                    label: 'Laporan & Analisis',
                    href: route('construction.reports.index'),
                    icon: ChartNoAxesCombined,
                    hidden: !isAdmin,
                },
                {
                    id: 'master-data',
                    label: 'Master Data',
                    href: route('construction.master-data.index'),
                    icon: Database,
                    hidden: !isAdmin,
                },
            ],
        },
    ];

    const visibleGroups = navGroups
        .map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden) }))
        .filter((g) => g.items.length > 0);

    const renderSidebarInner = (isMobile = false) => {
        const isCompact = !isMobile && collapsed;

        return (
            <div className="flex h-full flex-col px-3.5 py-6 text-white">
                {/* Brand Header */}
                <div
                    className={cn(
                        'flex shrink-0 items-center pb-5',
                        isCompact ? 'justify-center' : 'justify-between px-2.5',
                    )}
                >
                    <Link
                        href={route('construction.index')}
                        className="flex items-center gap-3 text-left outline-none"
                    >
                        <img
                            src={logoUrl}
                            alt={studio?.name || 'RIM Projects'}
                            width={705}
                            height={354}
                            className={cn(
                                'shrink-0 object-contain brightness-0 invert',
                                isCompact ? 'h-6 w-9' : 'h-8 w-auto max-w-[82px]',
                            )}
                        />
                        {!isCompact && (
                            <>
                                <span className="h-6 w-px shrink-0 bg-white/15" aria-hidden="true" />
                                <div className="leading-tight">
                                    <p className="text-[13.5px] font-semibold tracking-tight text-white">
                                        Konstruksi
                                    </p>
                                    <p className="text-[10.5px] font-medium text-amber-300/85">
                                        Lapangan
                                    </p>
                                </div>
                            </>
                        )}
                    </Link>

                    {isMobile ? (
                        <button
                            type="button"
                            onClick={() => setMobileOpen(false)}
                            className="rounded-lg p-1.5 text-slate-300/80 hover:bg-white/10 hover:text-white"
                            aria-label="Tutup menu"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    ) : (
                        !isCompact && (
                            <button
                                type="button"
                                onClick={() => setCollapsed(true)}
                                title="Kecilkan sidebar"
                                className="rounded-lg p-1.5 text-slate-300/75 transition-colors hover:bg-white/10 hover:text-white"
                            >
                                <ChevronsLeft className="h-4 w-4" />
                            </button>
                        )
                    )}
                </div>

                {isCompact && (
                    <button
                        type="button"
                        onClick={() => setCollapsed(false)}
                        title="Lebarkan sidebar"
                        className="mx-auto mb-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300/75 transition-colors hover:bg-white/10 hover:text-white"
                    >
                        <ChevronsRight className="h-4 w-4" />
                    </button>
                )}

                {/* Navigation Groups */}
                <nav aria-label="Navigasi RIM Konstruksi" className="flex flex-1 flex-col gap-4 overflow-y-auto pt-2 pb-4">
                    {visibleGroups.map((group) => (
                        <div key={group.title || 'primary'}>
                            {!isCompact && group.title !== '' && (
                                <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-300/60 uppercase">
                                    {group.title}
                                </p>
                            )}
                            <ul className="flex flex-col gap-1">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    const isActive = resolvedActiveNav === item.id;
                                    return (
                                        <li key={item.id}>
                                            <Link
                                                href={item.href}
                                                onClick={() => setMobileOpen(false)}
                                                title={isCompact ? item.label : undefined}
                                                className={cn(
                                                    'flex w-full items-center gap-3 rounded-full transition-all duration-150 outline-none',
                                                    isCompact
                                                        ? 'justify-center p-2.5'
                                                        : 'px-3.5 py-2.5 text-[13px]',
                                                    isActive
                                                        ? 'bg-white font-semibold text-[#0F1D36] shadow-sm'
                                                        : 'font-medium text-slate-200/80 hover:bg-white/10 hover:text-white',
                                                )}
                                            >
                                                <Icon
                                                    strokeWidth={isActive && item.id === 'dashboard' ? 1.5 : 1.65}
                                                    fill={isActive && item.id === 'dashboard' ? 'currentColor' : 'none'}
                                                    className={cn(
                                                        'h-4 w-4 shrink-0',
                                                        isActive ? 'text-[#0F1D36]' : 'text-slate-300/70',
                                                    )}
                                                />
                                                {!isCompact && (
                                                    <span className="flex-1 truncate text-left">
                                                        {item.label}
                                                    </span>
                                                )}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </nav>

                {/* Bottom Docked Area: WORKSPACE + Profile */}
                <div className="mt-auto flex shrink-0 flex-col gap-3.5 pt-2">
                    <div className="border-t border-white/10 pt-3.5">
                        {!isCompact && (
                            <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-300/60 uppercase">
                                WORKSPACE
                            </p>
                        )}
                        <ul className="flex flex-col gap-1">
                            <li>
                                <button
                                    type="button"
                                    onClick={() => router.visit(route('dashboard'))}
                                    title={isCompact ? 'Pindah ke RIM Studio' : undefined}
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-xl text-left text-[12.5px] font-medium text-slate-200/80 transition-colors hover:bg-white/10 hover:text-white',
                                        isCompact ? 'justify-center p-2.5' : 'px-3 py-2',
                                    )}
                                >
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#68B0B3]" />
                                    {!isCompact && <span className="flex-1 truncate">RIM Studio</span>}
                                </button>
                            </li>
                            <li>
                                <Link
                                    href={route('construction.index')}
                                    title={isCompact ? 'RIM Konstruksi (Aktif)' : undefined}
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-xl bg-white/10 text-left text-[12.5px] font-medium text-white transition-colors',
                                        isCompact ? 'justify-center p-2.5' : 'px-3 py-2',
                                    )}
                                >
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]" />
                                    {!isCompact && <span className="flex-1 truncate">RIM Konstruksi</span>}
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div className="border-t border-white/10 pt-3.5">
                        <div
                            className={cn(
                                'flex items-center gap-2.5 rounded-2xl bg-white/10 p-2',
                                isCompact && 'justify-center',
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => router.visit(route('my-profile.index'))}
                                className="flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none"
                            >
                                <MemberAvatar
                                    id={auth?.user?.id ?? 0}
                                    name={userName}
                                    photoUrl={auth?.user?.photo_url}
                                    className={cn(
                                        'size-8 shrink-0 text-[11px] ring-1 ring-white/25',
                                        auth?.user?.photo_url && 'bg-white',
                                    )}
                                />
                                {!isCompact && (
                                    <div className="min-w-0 flex-1 leading-tight">
                                        <p className="truncate text-xs font-semibold text-white">{userName}</p>
                                        <p className="truncate text-[10.5px] text-slate-300/75">{userPosition}</p>
                                    </div>
                                )}
                            </button>
                            {!isCompact && (
                                <button
                                    type="button"
                                    onClick={() => router.post(route('logout'))}
                                    title="Keluar"
                                    className="rounded-lg p-1.5 text-slate-300/75 transition-colors hover:bg-white/10 hover:text-rose-300"
                                >
                                    <LogOut className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="flex min-h-screen w-full bg-[#F4F7FB] text-[#0F172A]">
            {/* Desktop Midnight Blueprint Navy Sidebar */}
            <aside
                className={cn(
                    'sticky top-0 hidden h-screen shrink-0 overflow-y-auto rounded-r-[24px] bg-gradient-to-b from-[#0C1426] via-[#12203B] to-[#1B3158] shadow-[4px_0_28px_-8px_rgba(12,20,38,0.34)] transition-all duration-200 lg:block',
                    collapsed ? 'w-[74px]' : 'w-[248px]',
                )}
            >
                {renderSidebarInner(false)}
            </aside>

            {/* Mobile Slide-Over Sidebar */}
            {mobileOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
                        onClick={() => setMobileOpen(false)}
                    />
                    <aside className="relative z-10 flex h-full w-[264px] flex-col overflow-y-auto rounded-r-[24px] bg-gradient-to-b from-[#0C1426] via-[#12203B] to-[#1B3158] shadow-2xl">
                        {renderSidebarInner(true)}
                    </aside>
                </div>
            )}

            {/* Main Content Area */}
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/75 bg-[#F4F7FB]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-700 shadow-sm hover:bg-slate-50 lg:hidden"
                            aria-label="Buka menu"
                        >
                            <Menu className="h-4 w-4" />
                        </button>

                        {minimalHeader ? (
                            backHref ? (
                                <Link
                                    href={backHref}
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-sm hover:bg-slate-50 hover:text-slate-900"
                                    title="Kembali ke Daftar Proyek"
                                    aria-label="Kembali ke Daftar Proyek"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </Link>
                            ) : null
                        ) : activeProject ? (
                            <div className="flex min-w-0 items-center gap-2.5">
                                <Link
                                    href={route('construction.projects.index')}
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-sm hover:bg-slate-50 hover:text-slate-900"
                                    title="Kembali ke Daftar Proyek"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </Link>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="shrink-0 rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                            {activeProject.code}
                                        </span>
                                        <p className="truncate text-sm font-bold text-slate-900">
                                            {activeProject.name}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        ) : onSearchChange ? (
                            <div className="relative flex w-full max-w-[380px] items-center">
                                <Search
                                    strokeWidth={1.65}
                                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
                                />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => onSearchChange(e.target.value)}
                                    placeholder={searchPlaceholder}
                                    className="h-10 w-full rounded-full border border-slate-200/80 bg-white py-2 pr-4 pl-10 text-xs text-slate-800 shadow-sm transition outline-none placeholder:text-slate-400 focus:border-[#244C8C] focus:ring-2 focus:ring-[#244C8C]/20"
                                />
                            </div>
                        ) : (
                            <div className="text-xs font-semibold text-slate-500">
                                RIM Konstruksi · Manajemen Operasional Lapangan
                            </div>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        {headerActions}
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-sm outline-none transition hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[#1B3158]/25"
                                title="Pemberitahuan RIM Konstruksi"
                            >
                                <Bell strokeWidth={1.65} className="h-4 w-4" />
                                <span className="sr-only">
                                    Pemberitahuan Konstruksi, {totalBadgeCount} belum ditangani
                                </span>
                                {totalBadgeCount > 0 && (
                                    <span className="font-num absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C97A1A] px-1 text-[10px] font-bold text-white ring-2 ring-white">
                                        {totalBadgeCount > 9 ? '9+' : totalBadgeCount}
                                    </span>
                                )}
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="max-h-[75vh] w-[340px] overflow-y-auto rounded-2xl border border-slate-200/90 p-1.5 shadow-xl"
                            >
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel className="flex items-center justify-between px-2.5 py-2">
                                        <div>
                                            <span className="text-xs font-bold text-slate-900">
                                                Notifikasi Konstruksi
                                            </span>
                                            <p className="text-[10.5px] font-normal text-slate-400">
                                                Khusus aktivitas &amp; jatuh tempo lapangan
                                            </p>
                                        </div>
                                        {unreadActivitiesCount > 0 && (
                                            <button
                                                type="button"
                                                onClick={handleMarkAllConstructionRead}
                                                className="text-[11px] font-semibold text-[#1B3158] hover:underline"
                                            >
                                                Tandai dibaca
                                            </button>
                                        )}
                                    </DropdownMenuLabel>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />

                                {serverAlerts.length > 0 && (
                                    <>
                                        <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold tracking-wider text-amber-700 uppercase">
                                            Perlu Perhatian ({serverAlerts.length})
                                        </div>
                                        <DropdownMenuGroup>
                                            {serverAlerts.map((alert) => (
                                                <DropdownMenuItem
                                                    key={alert.id}
                                                    onClick={() => router.visit(alert.url)}
                                                    className="cursor-pointer items-start justify-between gap-2 rounded-xl px-2.5 py-2"
                                                >
                                                    <div className="flex min-w-0 items-start gap-2">
                                                        <span
                                                            className={cn(
                                                                'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                                                                alert.severity === 'danger'
                                                                    ? 'bg-rose-500'
                                                                    : 'bg-amber-500',
                                                            )}
                                                        />
                                                        <div className="min-w-0">
                                                            <p className="truncate text-xs font-semibold text-slate-900">
                                                                {alert.title}
                                                            </p>
                                                            <p className="truncate text-[11px] text-slate-500">
                                                                {alert.subtitle}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex shrink-0 items-center gap-1">
                                                        <span className="font-num text-[11px] font-bold text-slate-800">
                                                            {formatCompactRp(alert.amount)}
                                                        </span>
                                                        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                                                    </div>
                                                </DropdownMenuItem>
                                            ))}
                                        </DropdownMenuGroup>
                                        <DropdownMenuSeparator />
                                    </>
                                )}

                                <div className="px-2.5 pt-1.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                    Aktivitas Konstruksi Terbaru
                                </div>
                                <DropdownMenuGroup>
                                    {activityItems.length === 0 && serverAlerts.length === 0 ? (
                                        <div className="px-3 py-6 text-center">
                                            <p className="text-xs font-medium text-slate-600">
                                                Belum ada pemberitahuan konstruksi
                                            </p>
                                            <p className="mt-1 text-[11px] text-slate-400">
                                                Aktivitas belanja, termin, mutasi kas &amp; jatuh tempo konstruksi akan muncul di sini.
                                            </p>
                                        </div>
                                    ) : activityItems.length === 0 ? (
                                        <div className="px-3 py-3 text-center text-[11px] text-slate-400">
                                            Belum ada riwayat aktivitas transaksi konstruksi terbaru.
                                        </div>
                                    ) : (
                                        activityItems.map((n) => (
                                            <DropdownMenuItem
                                                key={n.id}
                                                onClick={() => handleActivityClick(n)}
                                                className="cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2"
                                            >
                                                <span
                                                    className={cn(
                                                        'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                                                        n.unread ? 'bg-[#C97A1A]' : 'bg-slate-200',
                                                    )}
                                                    aria-hidden="true"
                                                />
                                                <span className="flex min-w-0 flex-col gap-0.5">
                                                    <span
                                                        className={cn(
                                                            'text-xs leading-snug',
                                                            n.unread
                                                                ? 'font-semibold text-slate-900'
                                                                : 'text-slate-500',
                                                        )}
                                                    >
                                                        {n.title}
                                                    </span>
                                                    <span className="text-[10.5px] text-slate-400">
                                                        {n.time}
                                                    </span>
                                                </span>
                                            </DropdownMenuItem>
                                        ))
                                    )}
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <button
                            type="button"
                            onClick={() => router.visit(route('my-profile.index'))}
                            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200/80 bg-white p-0 shadow-sm transition hover:opacity-90"
                            title="Profil Saya"
                        >
                            <MemberAvatar
                                id={auth?.user?.id ?? 0}
                                name={userName}
                                photoUrl={auth?.user?.photo_url}
                                className={cn(
                                    'size-10 text-xs ring-0',
                                    auth?.user?.photo_url && 'bg-white',
                                )}
                            />
                        </button>
                    </div>
                </header>

                <main className="flex-1 px-4 pt-5 pb-10 sm:px-6 lg:px-8">
                    <div className="mx-auto w-full max-w-[1440px]">
                        {flash?.success && (
                            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900 shadow-sm">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                <span>{flash.success}</span>
                            </div>
                        )}
                        {flash?.error && (
                            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900 shadow-sm">
                                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                                <span>{flash.error}</span>
                            </div>
                        )}
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
