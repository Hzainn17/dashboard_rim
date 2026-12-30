import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeftRight,
    Banknote,
    BarChart3,
    Boxes,
    Briefcase,
    Building2,
    CalendarCheck,
    ChevronRight,
    Clock,
    CreditCard,
    Handshake,
    PieChart,
    Receipt,
    Scale,
    Search,
    ShieldCheck,
    ShoppingCart,
    TrendingUp,
    Truck,
    Users,
    Wallet,
} from 'lucide-react';
import { CompanyReportDetailView } from '@/Components/construction/CompanyReportDetailView';
import {
    COMPANY_REPORT_GROUPS,
    CompanyReportIconKey,
    CompanyReportId,
    CompanyReportsPayload,
} from '@/Components/construction/companyReportsTypes';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface Props extends PageProps, CompanyReportsPayload {
    initialReport?: string;
}

const ICON_MAP: Record<CompanyReportIconKey, typeof Briefcase> = {
    briefcase: Briefcase,
    'trending-up': TrendingUp,
    'bar-chart-3': BarChart3,
    'pie-chart': PieChart,
    'arrow-left-right': ArrowLeftRight,
    wallet: Wallet,
    'building-2': Building2,
    scale: Scale,
    'credit-card': CreditCard,
    clock: Clock,
    'shield-check': ShieldCheck,
    'alert-circle': AlertCircle,
    'shopping-cart': ShoppingCart,
    users: Users,
    truck: Truck,
    boxes: Boxes,
    'calendar-check': CalendarCheck,
    banknote: Banknote,
    receipt: Receipt,
    handshake: Handshake,
};

export default function ConstructionReportsIndex({
    initialReport = '',
    ...payload
}: Props) {
    const [activeReport, setActiveReport] = useState<CompanyReportId | null>(
        initialReport ? (initialReport as CompanyReportId) : null,
    );
    const [catalogSearch, setCatalogSearch] = useState('');

    useEffect(() => {
        setActiveReport(initialReport ? (initialReport as CompanyReportId) : null);
    }, [initialReport]);

    const openReport = (id: CompanyReportId) => {
        setActiveReport(id);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.set('report', id);
            window.history.replaceState(null, '', url.toString());
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    const backToCatalog = () => {
        setActiveReport(null);
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('report');
            window.history.replaceState(null, '', url.toString());
        }
    };

    const handleApplyFilters = (next: {
        start_date: string;
        end_date: string;
        project_id: string;
        pph_rate: string;
    }) => {
        const params: Record<string, string> = {
            start_date: next.start_date,
            end_date: next.end_date,
            pph_rate: next.pph_rate,
        };
        if (next.project_id) {
            params.project_id = next.project_id;
        }
        if (activeReport) {
            params.report = activeReport;
        }
        router.get(route('construction.reports.index'), params, {
            preserveScroll: true,
            preserveState: true,
        });
    };

    const q = catalogSearch.trim().toLowerCase();
    const filteredGroups = useMemo(() => {
        if (!q) return COMPANY_REPORT_GROUPS;
        return COMPANY_REPORT_GROUPS.map((g) => ({
            ...g,
            cards: g.cards.filter(
                (c) =>
                    c.title.toLowerCase().includes(q) ||
                    c.description.toLowerCase().includes(q) ||
                    g.title.toLowerCase().includes(q),
            ),
        })).filter((g) => g.cards.length > 0);
    }, [q]);

    return (
        <ConstructionShell
            activeNav="reports"
            searchQuery={activeReport ? '' : catalogSearch}
            onSearchChange={activeReport ? undefined : setCatalogSearch}
            searchPlaceholder="Cari jenis laporan (mis. Neraca, Aging, Stok...)"
        >
            <Head title="Laporan & Analisis — RIM Konstruksi" />

            {activeReport ? (
                <CompanyReportDetailView
                    reportId={activeReport}
                    payload={payload}
                    onBack={backToCatalog}
                    onApplyFilters={handleApplyFilters}
                />
            ) : (
                <div className="space-y-7">
                    {/* Header */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Laporan &amp; Analisis
                            </h1>
                            <p className="mt-1 text-xs text-slate-500 sm:text-[13px]">
                                Pusat laporan dan analisis data perusahaan — 20 laporan aktif lintas proyek tanpa fitur terkunci.
                            </p>
                        </div>

                        <div className="relative w-full sm:w-64">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={catalogSearch}
                                onChange={(e) => setCatalogSearch(e.target.value)}
                                placeholder="Cari laporan..."
                                className="h-9 w-full rounded-[8px] border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-700 shadow-2xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                            />
                        </div>
                    </div>

                    {/* 5 Holsite Category Grids */}
                    {filteredGroups.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-14 text-center shadow-xs">
                            <BarChart3 className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                            <p className="text-sm font-bold text-slate-700">Laporan tidak ditemukan</p>
                            <p className="mt-1 text-xs text-slate-400">
                                Coba kata kunci lain seperti <strong>Laba Rugi</strong>, <strong>Neraca</strong>, atau <strong>Stok</strong>.
                            </p>
                        </div>
                    ) : (
                        filteredGroups.map((group) => (
                            <section key={group.id} className="space-y-3.5">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="text-[16px] font-bold tracking-tight text-slate-900">
                                        {group.title}
                                    </h2>
                                    <span
                                        className={cn(
                                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                            group.badgeClass,
                                        )}
                                    >
                                        {group.cards.length} laporan
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    {group.cards.map((card) => {
                                        const Icon = ICON_MAP[card.icon];
                                        return (
                                            <button
                                                key={card.id}
                                                type="button"
                                                onClick={() => openReport(card.id)}
                                                className={cn(
                                                    'group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition duration-150 hover:-translate-y-0.5',
                                                    card.hoverClass,
                                                )}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <span
                                                        className={cn(
                                                            'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs transition-transform duration-150 group-hover:scale-105',
                                                            card.iconBoxClass,
                                                        )}
                                                    >
                                                        <Icon className="h-5 w-5" strokeWidth={1.9} />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <h3 className="truncate text-[14px] font-bold tracking-tight text-slate-900">
                                                            {card.title}
                                                        </h3>
                                                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-slate-500">
                                                            {card.description}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div
                                                    className={cn(
                                                        'mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600 transition',
                                                        card.footerHoverClass,
                                                    )}
                                                >
                                                    <span>Buka Laporan</span>
                                                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </section>
                        ))
                    )}
                </div>
            )}
        </ConstructionShell>
    );
}
