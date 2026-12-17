import * as React from 'react';
import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { Construction } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@/Components/ui/sheet';
import { FlashToast } from '@/Components/ui/flash-toast';
import { adminNav, isAdminRole, karyawanNav, type Role } from '@/lib/studio-data';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { AttendanceProvider } from './attendance-context';
import { DashboardOverview } from './dashboard-overview';
import { SidebarContent } from './sidebar-content';
import { TopHeader } from './top-header';

function findLabel(role: Role, id: string) {
    const nav = role === 'admin' ? adminNav : karyawanNav;
    for (const item of nav) {
        if (item.id === id) return item.label;
        const child = item.children?.find((c) => c.id === id);
        if (child) return child.label;
    }
    return '';
}

export function AppShell({
    initialRole = 'admin',
    initialActive = 'dashboard',
    children,
}: {
    initialRole?: Role;
    initialActive?: string;
    children?: React.ReactNode;
}) {
    const { auth } = usePage<PageProps>().props;
    const role: Role = auth?.user?.role
        ? isAdminRole(auth.user.role)
            ? 'admin'
            : 'karyawan'
        : initialRole;
    const [active, setActive] = useState(initialActive);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    const handleNavigate = (id: string) => {
        setMobileOpen(false);
        if (id === 'dashboard') {
            router.visit(route('dashboard'));
            return;
        }
        if (id === 'karyawan') {
            router.visit(route('employees.index'));
            return;
        }
        if (id === 'presensi-harian' || id === 'presensi-saya') {
            router.visit(route('attendance.index'));
            return;
        }
        if (id === 'presensi-approval') {
            router.visit(route('attendance.approvals'));
            return;
        }
        if (id === 'presensi-rekap') {
            router.visit(route('attendance.monitoring'));
            return;
        }
        if (id === 'projects') {
            router.visit(route('projects.index'));
            return;
        }
        if (id === 'evaluations') {
            router.visit(route('evaluations.index'));
            return;
        }
        if (id === 'prospect-surveys') {
            router.visit(route('prospect-surveys.index'));
            return;
        }
        if (id === 'planning-documents') {
            router.visit(route('planning-documents.index'));
            return;
        }
        if (id === 'field-projects') {
            router.visit(route('projects.field'));
            return;
        }
        if (id === 'daily-tasks') {
            router.visit(route('daily-tasks.index'));
            return;
        }
        if (id === 'kalender') {
            router.visit(route('calendar.index'));
            return;
        }
        if (id === 'payroll') {
            router.visit(route('payroll.index'));
            return;
        }
        if (id === 'profil' || id === 'slip') {
            router.visit(route('my-profile.index'));
            return;
        }
        if (id === 'pengaturan') {
            router.visit(route('settings.index'));
            return;
        }
        setActive(id);
    };

    const sidebarProps = {
        role,
        active,
        onNavigate: handleNavigate,
    };

    return (
        <AttendanceProvider>
            <div className="flex min-h-dvh w-full bg-[#EEF1F3] text-[#151A1C]">
                <aside
                    className={cn(
                        'sticky top-0 hidden h-dvh shrink-0 overflow-y-auto rounded-r-[24px] bg-gradient-to-b from-[#131C20] via-[#17282E] to-[#1E3B42] shadow-[4px_0_28px_-8px_rgba(19,28,32,0.28)] transition-all duration-200 lg:block',
                        collapsed ? 'w-[74px]' : 'w-[248px]',
                    )}
                >
                    <SidebarContent
                        {...sidebarProps}
                        collapsed={collapsed}
                        onToggleCollapse={() => setCollapsed((prev) => !prev)}
                    />
                </aside>

                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                    <SheetContent
                        side="left"
                        className="w-[264px] gap-0 border-r-0 bg-gradient-to-b from-[#131C20] via-[#17282E] to-[#1E3B42] p-0"
                        showCloseButton={false}
                    >
                        <SheetTitle className="sr-only">Navigasi</SheetTitle>
                        <SidebarContent
                            {...sidebarProps}
                            onCloseMobile={() => setMobileOpen(false)}
                        />
                    </SheetContent>
                </Sheet>

                <div className="flex min-w-0 flex-1 flex-col">
                    <TopHeader onOpenMenu={() => setMobileOpen(true)} />
                    <main className="flex-1 px-4 py-6 md:px-6 lg:px-8 lg:py-7">
                        {active === initialActive && children ? (
                            children
                        ) : active === 'dashboard' ? (
                            <DashboardOverview role={role} />
                        ) : (
                            <SectionPlaceholder
                                title={findLabel(role, active)}
                                onBack={() => handleNavigate('dashboard')}
                            />
                        )}
                    </main>
                </div>
            </div>
            <FlashToast />
        </AttendanceProvider>
    );
}

function SectionPlaceholder({ title, onBack }: { title: string; onBack: () => void }) {
    return (
        <div className="mx-auto flex max-w-lg flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-16 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Construction className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
            <p className="text-sm text-muted-foreground">
                Modul ini sedang disiapkan. Kembali ke ringkasan untuk melihat presensi dan proyek hari ini.
            </p>
            <button
                type="button"
                onClick={onBack}
                className="mt-2 rounded-full bg-[#161E22] px-4 py-2 text-sm font-medium text-white outline-none hover:bg-[#1F2D33]"
            >
                Kembali ke Ringkasan
            </button>
        </div>
    );
}
