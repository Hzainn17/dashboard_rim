import * as React from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeftRight,
    Banknote,
    CalendarCheck,
    ChevronRight,
    ClipboardList,
    CreditCard,
    Scale,
    Store,
    Users,
    Wrench,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { cn } from '@/lib/utils';

interface OfficeModuleCard {
    title: string;
    description: string;
    badge: string;
    badgeClass: string;
    icon: typeof CreditCard;
    iconBoxClass: string;
    hoverClass: string;
    footerHoverClass: string;
    href?: string;
    disabled?: boolean;
    footerText: string;
}

export default function ConstructionOfficeIndex() {
    const modules: OfficeModuleCard[] = [
        {
            title: 'Kas & Keuangan',
            description: 'Kas & bank, kas kecil, cashflow, alokasi dana — semua proyek + kantor.',
            badge: 'CAPITAL',
            badgeClass: 'bg-emerald-50 text-emerald-700',
            icon: CreditCard,
            iconBoxClass: 'bg-[#0284C7] text-white',
            hoverClass: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(2,132,199,0.28)]',
            footerHoverClass: 'group-hover:text-sky-700',
            href: route('construction.finance.index'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Pembayaran Klien',
            description: 'Termin, tagihan, dan pembayaran masuk seluruh proyek.',
            badge: 'CAPITAL',
            badgeClass: 'bg-emerald-50 text-emerald-700',
            icon: Banknote,
            iconBoxClass: 'bg-[#10B981] text-white',
            hoverClass: 'hover:border-emerald-300 hover:shadow-[0_8px_24px_-8px_rgba(16,185,129,0.28)]',
            footerHoverClass: 'group-hover:text-emerald-700',
            href: route('construction.office.client-payments'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Hutang & Piutang',
            description: 'Hutang supplier, piutang klien, kasbon — seluruh proyek.',
            badge: 'CAPITAL',
            badgeClass: 'bg-emerald-50 text-emerald-700',
            icon: Scale,
            iconBoxClass: 'bg-[#F59E0B] text-white',
            hoverClass: 'hover:border-amber-300 hover:shadow-[0_8px_24px_-8px_rgba(245,158,11,0.28)]',
            footerHoverClass: 'group-hover:text-amber-700',
            href: route('construction.debts.index'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Inventaris Alat',
            description: 'Alat milik perusahaan & sewa: posisi tiap alat & log keluar-masuk kantor.',
            badge: 'ASET',
            badgeClass: 'bg-sky-50 text-sky-700',
            icon: Wrench,
            iconBoxClass: 'bg-[#38BDF8] text-white',
            hoverClass: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(56,189,248,0.28)]',
            footerHoverClass: 'group-hover:text-sky-700',
            href: route('construction.office.equipment'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Stok Material',
            description: 'Sisa material Gudang Kantor dan penerimaan barang kiriman nota tanpa proyek.',
            badge: 'STOK',
            badgeClass: 'bg-violet-50 text-violet-700',
            icon: Store,
            iconBoxClass: 'bg-[#8B5CF6] text-white',
            hoverClass: 'hover:border-violet-300 hover:shadow-[0_8px_24px_-8px_rgba(139,92,246,0.28)]',
            footerHoverClass: 'group-hover:text-violet-700',
            href: route('construction.office.materials'),
            footerText: 'Buka Modul',
        },
        {
            title: 'LHP (Daily Reports)',
            description: 'Rekap laporan harian lapangan dari seluruh proyek.',
            badge: 'INSIGHT',
            badgeClass: 'bg-slate-100 text-slate-600 group-hover:bg-rose-50 group-hover:text-rose-700',
            icon: ClipboardList,
            iconBoxClass: 'bg-[#F43F5E] text-white',
            hoverClass: 'hover:border-rose-300 hover:shadow-[0_8px_24px_-8px_rgba(244,63,94,0.28)]',
            footerHoverClass: 'group-hover:text-rose-600',
            href: route('construction.office.daily-reports'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Absensi Kantor',
            description: 'Kehadiran khusus karyawan kantor / perusahaan.',
            badge: 'HUMAN',
            badgeClass: 'bg-sky-50 text-sky-700',
            icon: CalendarCheck,
            iconBoxClass: 'bg-[#14B8A6] text-white',
            hoverClass: 'hover:border-teal-300 hover:shadow-[0_8px_24px_-8px_rgba(20,184,166,0.28)]',
            footerHoverClass: 'group-hover:text-teal-700',
            href: route('construction.office.attendance'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Karyawan & Gaji',
            description: 'Daftar karyawan kantor & penugasannya, gaji, kasbon, dan penggajian.',
            badge: 'HUMAN',
            badgeClass: 'bg-sky-50 text-sky-700',
            icon: Users,
            iconBoxClass: 'bg-[#CA8A04] text-white',
            hoverClass: 'hover:border-yellow-400 hover:shadow-[0_8px_24px_-8px_rgba(202,138,4,0.26)]',
            footerHoverClass: 'group-hover:text-yellow-700',
            href: route('construction.office.workforce'),
            footerText: 'Buka Modul',
        },
        {
            title: 'Migrasi Data',
            description:
                'Impor otomatis data proyek berjalan dari file CSV ekspor Holsite (Pembayaran, Pembelian, Absensi, Payroll, Subkon, Material).',
            badge: 'MIGRASI',
            badgeClass: 'bg-orange-50 text-orange-700',
            icon: ArrowLeftRight,
            iconBoxClass: 'bg-[#EA580C] text-white',
            hoverClass: 'hover:border-orange-300 hover:shadow-[0_8px_24px_-8px_rgba(234,88,12,0.28)]',
            footerHoverClass: 'group-hover:text-orange-700',
            href: route('construction.office.migration'),
            footerText: 'Buka Modul',
        },
    ];

    return (
        <ConstructionShell activeNav="office">
            <Head title="Perusahaan / Kantor — RIM Konstruksi" />

            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Perusahaan / Kantor
                    </h1>
                    <p className="mt-1 text-xs text-slate-500 sm:text-[13px]">
                        Kelola keuangan, pembayaran klien, hutang &amp; piutang, LHP, serta absensi &amp; gaji karyawan kantor — tingkat perusahaan.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {modules.map((mod) => {
                        const Icon = mod.icon;
                        const content = (
                            <>
                                <div>
                                    <div className="flex items-start justify-between gap-2">
                                        <span
                                            className={cn(
                                                'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs',
                                                mod.iconBoxClass,
                                            )}
                                        >
                                            <Icon className="h-5 w-5" strokeWidth={1.9} />
                                        </span>
                                        <span
                                            className={cn(
                                                'rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider uppercase transition',
                                                mod.badgeClass,
                                            )}
                                        >
                                            {mod.badge}
                                        </span>
                                    </div>

                                    <h2
                                        className={cn(
                                            'mt-4 text-[15px] font-bold tracking-tight',
                                            mod.disabled ? 'text-slate-500' : 'text-slate-900',
                                        )}
                                    >
                                        {mod.title}
                                    </h2>
                                    <p
                                        className={cn(
                                            'mt-1.5 min-h-[36px] text-xs leading-relaxed',
                                            mod.disabled ? 'text-slate-400' : 'text-slate-500',
                                        )}
                                    >
                                        {mod.description}
                                    </p>
                                </div>

                                <div
                                    className={cn(
                                        'mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-semibold transition',
                                        mod.disabled
                                            ? 'text-slate-400'
                                            : cn('text-slate-600', mod.footerHoverClass),
                                    )}
                                >
                                    <span>{mod.footerText}</span>
                                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                                </div>
                            </>
                        );

                        if (mod.disabled || !mod.href) {
                            return (
                                <div
                                    key={mod.title}
                                    aria-disabled="true"
                                    className="flex cursor-not-allowed flex-col justify-between rounded-2xl border border-slate-200/70 bg-white/75 p-5 opacity-80 shadow-xs"
                                >
                                    {content}
                                </div>
                            );
                        }

                        return (
                            <Link
                                key={mod.title}
                                href={mod.href}
                                className={cn(
                                    'group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition duration-150',
                                    mod.hoverClass,
                                )}
                            >
                                {content}
                            </Link>
                        );
                    })}
                </div>
            </div>
        </ConstructionShell>
    );
}
