import * as React from 'react';
import { router, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronsLeft,
    ChevronsRight,
    LogOut,
    X,
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/Components/ui/collapsible';
import {
    isAdminRole,
    isSuperAdminRole,
    karyawanNavGroups,
    regularAdminNavGroups,
    superAdminNavGroups,
    type NavGroup,
    type Role,
} from '@/lib/studio-data';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { MemberAvatar } from './member-avatar';

type SidebarContentProps = {
    role: Role;
    active: string;
    onNavigate: (id: string) => void;
    collapsed?: boolean;
    onToggleCollapse?: () => void;
    onCloseMobile?: () => void;
};

export function BrandMark({ compact = false }: { compact?: boolean }) {
    const { studio } = usePage<PageProps>().props;
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';

    return (
        <div className="flex items-center gap-3">
            <img
                src={logoUrl}
                alt={studio?.name || 'RIM Projects'}
                width={705}
                height={354}
                className={cn(
                    'shrink-0 object-contain brightness-0 invert',
                    compact ? 'h-6 w-9' : 'h-8 w-auto max-w-[82px]',
                )}
            />
            {!compact && (
                <>
                    <span className="h-6 w-px shrink-0 bg-white/15" aria-hidden="true" />
                    <div className="leading-tight">
                        <p className="text-[13.5px] font-semibold tracking-tight text-white">
                            Studio
                        </p>
                        <p className="text-[10.5px] font-medium text-slate-300/75">
                            Arsitektur
                        </p>
                    </div>
                </>
            )}
        </div>
    );
}

export function SidebarContent({
    role,
    active,
    onNavigate,
    collapsed = false,
    onToggleCollapse,
    onCloseMobile,
}: SidebarContentProps) {
    const { auth, sidebarBadges } = usePage<PageProps>().props;
    const approvalsBadge = sidebarBadges?.approvals ?? 0;
    const dailyReviewsBadge = sidebarBadges?.daily_reviews ?? 0;
    const isSuperAdmin = isSuperAdminRole(auth?.user?.role);
    const isAdmin = isAdminRole(auth?.user?.role) || role === 'admin';
    const isFieldWorker = auth?.workType === 'lapangan';
    const isFreelancer = Boolean(auth?.isFreelancer);
    const canManagePlanningDocs = Boolean(auth?.canManagePlanningDocuments);
    const canAccessConstruction = isAdmin || isFieldWorker;

    const navGroups: NavGroup[] = isSuperAdmin
        ? superAdminNavGroups
        : isAdmin
        ? regularAdminNavGroups
        : karyawanNavGroups
              .map((group) => ({
                  ...group,
                  items: group.items.filter((item) => {
                      if (
                          (item.id === 'planning-documents' || item.id === 'prospect-surveys') &&
                          !canManagePlanningDocs
                      ) {
                          return false;
                      }
                      if (
                          isFreelancer &&
                          (item.id === 'presensi-harian' ||
                              item.id === 'presensi-saya' ||
                              item.id === 'slip-gaji')
                      ) {
                          return false;
                      }
                      if (isFieldWorker && item.id === 'projects') return false;
                      if (!isFieldWorker && item.id === 'field-projects') return false;
                      return true;
                  }),
              }))
              .filter((group) => group.items.length > 0);

    const displayName = auth?.user?.name || 'Tim Studio';
    const roleLabel =
        auth?.user?.employee?.position ||
        (isSuperAdmin ? 'Super Admin' : isAdmin ? 'Admin Studio' : 'Karyawan');

    const isCompact = !onCloseMobile && collapsed;

    return (
        <div className="flex h-full flex-col px-3.5 py-6 text-white">
            {/* Top Brand Header with generous spacing */}
            <div
                className={cn(
                    'flex shrink-0 items-center pb-5',
                    isCompact ? 'justify-center' : 'justify-between px-2.5',
                )}
            >
                <button
                    type="button"
                    onClick={() => onNavigate('dashboard')}
                    className="text-left outline-none"
                >
                    <BrandMark compact={isCompact} />
                </button>

                {onCloseMobile ? (
                    <button
                        type="button"
                        onClick={onCloseMobile}
                        className="rounded-lg p-1.5 text-slate-300/80 transition-colors hover:bg-white/10 hover:text-white"
                        aria-label="Tutup menu"
                    >
                        <X className="h-4 w-4" />
                    </button>
                ) : (
                    onToggleCollapse &&
                    !isCompact && (
                        <button
                            type="button"
                            onClick={onToggleCollapse}
                            title="Kecilkan sidebar"
                            className="rounded-lg p-1.5 text-slate-300/75 transition-colors hover:bg-white/10 hover:text-white"
                        >
                            <ChevronsLeft className="h-4 w-4" />
                        </button>
                    )
                )}
            </div>

            {isCompact && onToggleCollapse && (
                <button
                    type="button"
                    onClick={onToggleCollapse}
                    title="Lebarkan sidebar"
                    className="mx-auto mb-3 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300/75 transition-colors hover:bg-white/10 hover:text-white"
                >
                    <ChevronsRight className="h-4 w-4" />
                </button>
            )}

            {/* Middle Navigation Groups (flex-1 pushes WORKSPACE & Sign Out cleanly to bottom) */}
            <nav aria-label="Navigasi utama" className="flex flex-1 flex-col gap-4 overflow-y-auto pt-2 pb-4">
                    {navGroups.map((group) => (
                        <div key={group.title}>
                            {!isCompact && (
                                <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-slate-300/60 uppercase">
                                    {group.title}
                                </p>
                            )}
                            <ul className="flex flex-col gap-0.5">
                                {group.items.map((item) => {
                                    const Icon = item.icon;
                                    if (item.children) {
                                        const childActive = item.children.some((c) => c.id === active);
                                        if (isCompact) {
                                            const firstChild = item.children[0];
                                            return (
                                                <li key={item.id}>
                                                    <button
                                                        type="button"
                                                        onClick={() => firstChild && onNavigate(firstChild.id)}
                                                        title={item.label}
                                                        className={cn(
                                                            'flex w-full items-center justify-center rounded-full p-2.5 transition-all outline-none',
                                                            childActive
                                                                ? 'bg-white text-[#141E22] shadow-sm'
                                                                : 'text-slate-200/80 hover:bg-white/10 hover:text-white',
                                                        )}
                                                    >
                                                        <Icon className="h-4 w-4 shrink-0" />
                                                    </button>
                                                </li>
                                            );
                                        }

                                        return (
                                            <li key={item.id}>
                                                <Collapsible defaultOpen={childActive}>
                                                    <CollapsibleTrigger
                                                        className={cn(
                                                            'group flex w-full items-center gap-3 rounded-full px-3.5 py-2 text-[13px] transition-all outline-none',
                                                            childActive
                                                                ? 'bg-white/10 font-semibold text-white'
                                                                : 'font-medium text-slate-200/80 hover:bg-white/10 hover:text-white',
                                                        )}
                                                    >
                                                        <Icon
                                                            strokeWidth={1.65}
                                                            className={cn(
                                                                'h-4 w-4 shrink-0',
                                                                childActive ? 'text-[#8EC2C4]' : 'text-slate-300/70',
                                                            )}
                                                            aria-hidden="true"
                                                        />
                                                        <span className="flex-1 truncate text-left">
                                                            {item.label}
                                                        </span>
                                                        {item.id === 'presensi' && approvalsBadge > 0 && (
                                                            <span
                                                                aria-label={`${approvalsBadge} approval menunggu`}
                                                                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white tabular-nums"
                                                            >
                                                                {approvalsBadge > 99 ? '99+' : approvalsBadge}
                                                            </span>
                                                        )}
                                                        <ChevronDown
                                                            className="h-3.5 w-3.5 text-slate-300/70 transition-transform group-data-[panel-open]:rotate-180"
                                                            aria-hidden="true"
                                                        />
                                                    </CollapsibleTrigger>
                                                    <CollapsibleContent>
                                                        <ul className="mt-1 ml-5 flex flex-col gap-0.5 border-l border-white/15 pl-3">
                                                            {item.children.map((child) => {
                                                                const isChildActive = active === child.id;
                                                                return (
                                                                    <li key={child.id}>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => onNavigate(child.id)}
                                                                            aria-current={isChildActive ? 'page' : undefined}
                                                                            className={cn(
                                                                                'flex w-full items-center gap-2 rounded-full px-3 py-2 text-left text-[12.5px] transition-all outline-none',
                                                                                isChildActive
                                                                                    ? 'bg-white font-semibold text-[#141E22] shadow-sm'
                                                                                    : 'font-medium text-slate-300/80 hover:bg-white/10 hover:text-white',
                                                                            )}
                                                                        >
                                                                            <span className="flex-1 truncate">
                                                                                {child.label}
                                                                            </span>
                                                                            {child.id === 'presensi-approval' &&
                                                                                approvalsBadge > 0 && (
                                                                                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white tabular-nums">
                                                                                        {approvalsBadge > 99
                                                                                            ? '99+'
                                                                                            : approvalsBadge}
                                                                                    </span>
                                                                                )}
                                                                        </button>
                                                                    </li>
                                                                );
                                                            })}
                                                        </ul>
                                                    </CollapsibleContent>
                                                </Collapsible>
                                            </li>
                                        );
                                    }

                                    const isActive = active === item.id;
                                    return (
                                        <li key={item.id}>
                                            <button
                                                type="button"
                                                onClick={() => onNavigate(item.id)}
                                                title={isCompact ? item.label : undefined}
                                                aria-current={isActive ? 'page' : undefined}
                                                className={cn(
                                                    'flex w-full items-center gap-3 rounded-full transition-all duration-150 outline-none',
                                                    isCompact
                                                        ? 'justify-center p-2.5'
                                                        : 'px-3.5 py-2 text-[13px]',
                                                    isActive
                                                        ? 'bg-white font-semibold text-[#141E22] shadow-sm'
                                                        : 'font-medium text-slate-200/80 hover:bg-white/10 hover:text-white',
                                                )}
                                            >
                                                <Icon
                                                    strokeWidth={isActive && item.id === 'dashboard' ? 1.5 : 1.65}
                                                    fill={isActive && item.id === 'dashboard' ? 'currentColor' : 'none'}
                                                    className={cn(
                                                        'h-4 w-4 shrink-0',
                                                        isActive ? 'text-[#141E22]' : 'text-slate-300/70',
                                                    )}
                                                    aria-hidden="true"
                                                />
                                                {!isCompact && (
                                                    <>
                                                        <span className="flex-1 truncate text-left">
                                                            {item.label}
                                                        </span>
                                                        {item.id === 'daily-tasks' &&
                                                            dailyReviewsBadge > 0 && (
                                                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#46797B] px-1.5 text-[10px] font-bold text-white tabular-nums">
                                                                    {dailyReviewsBadge > 99
                                                                        ? '99+'
                                                                        : dailyReviewsBadge}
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
                    ))}
            </nav>

            {/* Bottom Docked Area: WORKSPACE directly above User Profile + Sign Out */}
            <div className="mt-auto flex shrink-0 flex-col gap-3.5 pt-2">
                {canAccessConstruction && (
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
                                    onClick={() => onNavigate('dashboard')}
                                    title={isCompact ? 'RIM Studio (Aktif)' : undefined}
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-xl bg-white/10 text-left text-[12.5px] font-medium text-white transition-colors',
                                        isCompact ? 'justify-center p-2.5' : 'px-3 py-2',
                                    )}
                                >
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#68B0B3] shadow-[0_0_8px_rgba(104,176,179,0.85)]" />
                                    {!isCompact && (
                                        <span className="flex-1 truncate">RIM Studio</span>
                                    )}
                                </button>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    onClick={() => router.visit(route('construction.index'))}
                                    title={isCompact ? 'Pindah ke RIM Konstruksi' : undefined}
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-xl text-left text-[12.5px] font-medium text-slate-200/80 transition-colors hover:bg-white/10 hover:text-white',
                                        isCompact ? 'justify-center p-2.5' : 'px-3 py-2',
                                    )}
                                >
                                    <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" />
                                    {!isCompact && (
                                        <span className="flex-1 truncate">RIM Konstruksi</span>
                                    )}
                                </button>
                            </li>
                        </ul>
                    </div>
                )}

                {/* Bottom User Profile Pill + Sign Out */}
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
                            title="Buka Profil Saya"
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none transition hover:opacity-90"
                        >
                            <MemberAvatar
                                id={auth?.user?.id ?? 0}
                                name={displayName}
                                photoUrl={auth?.user?.photo_url}
                                className={cn(
                                    'size-8 shrink-0 text-[11px] ring-1 ring-white/25',
                                    auth?.user?.photo_url && 'bg-white',
                                )}
                            />
                            {!isCompact && (
                                <div className="min-w-0 flex-1 leading-tight">
                                    <p className="truncate text-xs font-semibold text-white">
                                        {displayName}
                                    </p>
                                    <p className="truncate text-[10.5px] text-slate-300/75">
                                        {roleLabel}
                                    </p>
                                </div>
                            )}
                        </button>
                        {!isCompact && (
                            <button
                                type="button"
                                onClick={() => router.post(route('logout'))}
                                title="Keluar"
                                aria-label="Keluar dari akun"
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
}
