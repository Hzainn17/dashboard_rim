import * as React from 'react';
import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import {
    BarChart2,
    Bell,
    CheckSquare,
    ChevronsLeft,
    ChevronsRight,
    Folder,
    LayoutGrid,
    LogOut,
    Menu,
    Search,
    SlidersHorizontal,
    Users,
    X,
    Zap,
} from 'lucide-react';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

export type ConstructionTab =
    | 'dashboard'
    | 'projects'
    | 'materials'
    | 'workers'
    | 'cashflow'
    | 'equipment';

interface ConstructionShellProps {
    activeTab: ConstructionTab;
    onSelectTab: (tab: ConstructionTab) => void;
    activeProjectsCount: number;
    canViewFinancials: boolean;
    searchQuery: string;
    onSearchChange: (value: string) => void;
    children: React.ReactNode;
}

export function ConstructionShell({
    activeTab,
    onSelectTab,
    activeProjectsCount,
    canViewFinancials,
    searchQuery,
    onSearchChange,
    children,
}: ConstructionShellProps) {
    const { auth, studio, notifications = [] } = usePage<PageProps>().props;
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);

    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';
    const unreadCount = notifications.filter((n) => n.unread).length;
    const userName = auth?.user?.name || 'Tim Lapangan';
    const userPosition =
        auth?.user?.employee?.position ||
        (auth?.user?.role === 'super_admin'
            ? 'Super Admin'
            : auth?.user?.role === 'admin'
                ? 'Admin Project'
                : 'Tim Lapangan');

    const rawMenuItems: Array<{
        id: ConstructionTab;
        label: string;
        icon: typeof LayoutGrid;
        badge?: number;
        phaseTag?: string;
        hidden?: boolean;
    }> = [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
            {
                id: 'projects',
                label: 'Proyek & RAB/RAP',
                icon: Folder,
                badge: activeProjectsCount > 0 ? activeProjectsCount : undefined,
            },
            { id: 'materials', label: 'Belanja Material', icon: CheckSquare },
            { id: 'workers', label: 'Tukang & Upah', icon: Users },
            {
                id: 'cashflow',
                label: 'Kas & Laba-Rugi',
                icon: BarChart2,
                hidden: !canViewFinancials,
            },
            {
                id: 'equipment',
                label: 'Alat & Hutang',
                icon: Zap,
                phaseTag: 'F2',
            },
        ];
    const menuItems = rawMenuItems.filter((item) => !item.hidden);

    const handleSelect = (tab: ConstructionTab) => {
        onSelectTab(tab);
        setMobileOpen(false);
    };

    const renderSidebarInner = (isMobile = false) => {
        const isCompact = !isMobile && collapsed;

        return (
            <div className="flex h-full flex-col px-3.5 py-6 text-white">
                {/* Top Brand Header (Pure white transparent RIM logo + generous spacing) */}
                <div
                    className={cn(
                        'flex shrink-0 items-center pb-5',
                        isCompact ? 'justify-center' : 'justify-between px-2.5',
                    )}
                >
                    <button
                        type="button"
                        onClick={() => handleSelect('dashboard')}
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
                    </button>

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

                {/* Middle Menu Group (flex-1 docks WORKSPACE right above Sign Out) */}
                <div className="flex-1 overflow-y-auto pt-2 pb-4">
                    {!isCompact && (
                        <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-300/60 uppercase">
                            MENU
                        </p>
                    )}
                    <ul className="flex flex-col gap-1">
                        {menuItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeTab === item.id;
                            return (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        onClick={() => handleSelect(item.id)}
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
                                            <>
                                                <span className="flex-1 truncate text-left">
                                                    {item.label}
                                                </span>
                                                {item.badge !== undefined && (
                                                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C97A1A] px-1.5 text-[10.5px] font-bold text-white tabular-nums">
                                                        {item.badge}
                                                    </span>
                                                )}
                                                {item.phaseTag && (
                                                    <span
                                                        className={cn(
                                                            'rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold',
                                                            isActive
                                                                ? 'bg-slate-200 text-slate-700'
                                                                : 'bg-white/10 text-slate-200',
                                                        )}
                                                    >
                                                        {item.phaseTag}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>

                {/* Bottom Docked Area: WORKSPACE directly above User Profile + Sign Out */}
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
                                    {!isCompact && (
                                        <span className="flex-1 truncate">RIM Studio</span>
                                    )}
                                </button>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    onClick={() => handleSelect('dashboard')}
                                    title={isCompact ? 'RIM Konstruksi (Aktif)' : undefined}
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-xl bg-white/10 text-left text-[12.5px] font-medium text-white transition-colors',
                                        isCompact ? 'justify-center p-2.5' : 'px-3 py-2',
                                    )}
                                >
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]" />
                                    {!isCompact && (
                                        <span className="flex-1 truncate">RIM Konstruksi</span>
                                    )}
                                </button>
                            </li>
                        </ul>
                    </div>

                    {/* Bottom User Footer + Sign Out */}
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
                                        <p className="truncate text-xs font-semibold text-white">
                                            {userName}
                                        </p>
                                        <p className="truncate text-[10.5px] text-slate-300/75">
                                            {userPosition}
                                        </p>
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
        <div className="flex min-h-screen w-full bg-[#F1F3F6] text-[#0F172A]">
            {/* Desktop Flush-Left Midnight Blueprint Navy Sidebar */}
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
                {/* Clean Top Bar */}
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-[#F1F3F6]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setMobileOpen(true)}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-700 shadow-sm hover:bg-slate-50 lg:hidden"
                            aria-label="Buka menu"
                        >
                            <Menu className="h-4 w-4" />
                        </button>

                        <div className="relative flex w-full max-w-[380px] items-center">
                            <Search strokeWidth={1.65} className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => onSearchChange(e.target.value)}
                                placeholder="Cari proyek lapangan, material, atau tukang..."
                                className="h-10 w-full rounded-full border border-slate-200/80 bg-white py-2 pr-4 pl-10 text-xs text-slate-800 shadow-sm transition outline-none placeholder:text-slate-400 focus:border-[#244C8C] focus:ring-2 focus:ring-[#244C8C]/20"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => onSelectTab('projects')}
                            title="Filter Proyek"
                            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 sm:flex"
                        >
                            <SlidersHorizontal strokeWidth={1.65} className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => router.visit(route('attendance.index'))}
                            className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
                            title="Notifikasi"
                        >
                            <Bell strokeWidth={1.65} className="h-4 w-4" />
                            {unreadCount > 0 && (
                                <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#C97A1A] ring-2 ring-white" />
                            )}
                        </button>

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

                <main className="flex-1 px-4 pt-5 pb-8 sm:px-6 lg:px-8">
                    <div className="mx-auto w-full max-w-[1440px]">{children}</div>
                </main>
            </div>
        </div>
    );
}
