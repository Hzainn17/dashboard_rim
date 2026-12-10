import {
    Banknote,
    CalendarDays,
    ClipboardCheck,
    ClipboardList,
    FileSpreadsheet,
    FolderKanban,
    HardHat,
    LayoutDashboard,
    ListTodo,
    MapPinCheck,
    Settings,
    Star,
    User,
    Users,
    type LucideIcon,
} from 'lucide-react';

export type Role = 'admin' | 'karyawan';

export function isAdminRole(role?: string | null): boolean {
    return role === 'super_admin' || role === 'admin';
}

export function isSuperAdminRole(role?: string | null): boolean {
    return role === 'super_admin';
}

export type NavItem = {
    id: string;
    label: string;
    icon: LucideIcon;
    children?: { id: string; label: string }[];
};

export type NavGroup = {
    title: string;
    items: NavItem[];
};

export const superAdminNavGroups: NavGroup[] = [
    {
        title: 'Utama',
        items: [
            { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
            { id: 'daily-tasks', label: 'Kerja Tim', icon: ListTodo },
            { id: 'kalender', label: 'Kalender Studio', icon: CalendarDays },
        ],
    },
    {
        title: 'Proyek & Klien',
        items: [
            { id: 'prospect-surveys', label: 'Survey Prospek', icon: ClipboardList },
            { id: 'planning-documents', label: 'Penawaran & Invoice', icon: FileSpreadsheet },
            { id: 'projects', label: 'Proyek Perencanaan', icon: FolderKanban },
            { id: 'field-projects', label: 'Proyek Lapangan', icon: HardHat },
            { id: 'evaluations', label: 'Evaluasi Klien', icon: Star },
        ],
    },
    {
        title: 'SDM & Operasional',
        items: [
            {
                id: 'presensi',
                label: 'Presensi Tim',
                icon: ClipboardCheck,
                children: [
                    { id: 'presensi-saya', label: 'Presensi Saya' },
                    { id: 'presensi-approval', label: 'Pusat Approval' },
                    { id: 'presensi-rekap', label: 'Rekap & Monitoring' },
                ],
            },
            { id: 'karyawan', label: 'Data Karyawan', icon: Users },
            { id: 'payroll', label: 'Payroll Gaji', icon: Banknote },
        ],
    },
    {
        title: 'Sistem',
        items: [
            { id: 'pengaturan', label: 'Pengaturan Studio', icon: Settings },
        ],
    },
];

export const regularAdminNavGroups: NavGroup[] = [
    {
        title: 'Utama',
        items: [
            { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
            { id: 'daily-tasks', label: 'Kerja Tim', icon: ListTodo },
            { id: 'kalender', label: 'Kalender Tim', icon: CalendarDays },
        ],
    },
    {
        title: 'Proyek & Klien',
        items: [
            { id: 'prospect-surveys', label: 'Survey Prospek', icon: ClipboardList },
            { id: 'planning-documents', label: 'Penawaran & Invoice', icon: FileSpreadsheet },
            { id: 'projects', label: 'Proyek Perencanaan', icon: FolderKanban },
            { id: 'field-projects', label: 'Proyek Lapangan', icon: HardHat },
        ],
    },
    {
        title: 'Pribadi',
        items: [
            { id: 'presensi-harian', label: 'Presensi Harian', icon: MapPinCheck },
            { id: 'profil', label: 'Profil Saya', icon: User },
        ],
    },
];

export const karyawanNavGroups: NavGroup[] = [
    {
        title: 'Utama',
        items: [
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'daily-tasks', label: 'Kerja Tim', icon: ListTodo },
            { id: 'kalender', label: 'Kalender Tim', icon: CalendarDays },
        ],
    },
    {
        title: 'Proyek',
        items: [
            { id: 'prospect-surveys', label: 'Survey Prospek', icon: ClipboardList },
            { id: 'planning-documents', label: 'Penawaran & Invoice', icon: FileSpreadsheet },
            { id: 'projects', label: 'Proyek Perencanaan', icon: FolderKanban },
            { id: 'field-projects', label: 'Proyek Lapangan', icon: HardHat },
        ],
    },
    {
        title: 'Pribadi',
        items: [
            { id: 'presensi-harian', label: 'Presensi Harian', icon: MapPinCheck },
            { id: 'profil', label: 'Profil Saya', icon: User },
        ],
    },
];

export const adminNav: NavItem[] = superAdminNavGroups.flatMap((g) => g.items);
export const regularAdminNav: NavItem[] = regularAdminNavGroups.flatMap((g) => g.items);
export const karyawanNav: NavItem[] = karyawanNavGroups.flatMap((g) => g.items);

export type ProjectCategory = 'Residensial' | 'Komersial' | 'Interior';

export const avatarTones = [
    'bg-stone-800 text-stone-50',
    'bg-orange-200 text-orange-900',
    'bg-emerald-200 text-emerald-900',
    'bg-amber-200 text-amber-900',
    'bg-rose-200 text-rose-900',
    'bg-stone-300 text-stone-800',
];

export function getAvatarTone(id: number | string, name?: string): string {
    const seed =
        typeof id === 'number'
            ? Math.max(0, id - 1)
            : (name ?? '')
                  .split('')
                  .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return avatarTones[seed % avatarTones.length];
}
