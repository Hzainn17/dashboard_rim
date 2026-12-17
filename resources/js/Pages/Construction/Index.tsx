import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Building2,
    CalendarClock,
    CheckCircle2,
    Database,
    FolderPlus,
    Landmark,
    Receipt,
    ShoppingCart,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import {
    formatCompactRp,
    formatRp,
    PROJECT_STATUS_META,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface DashboardProject {
    id: number;
    project_code: string;
    name: string;
    client_name: string;
    location: string | null;
    project_type: string;
    construction_type: string;
    status: string;
    progress_percent: number;
    estimated_budget: number | null;
    retention_percent: number | null;
    total_expenses: number | null;
    unpaid_payables: number | null;
    est_margin: number | null;
    est_margin_percent: number | null;
    billing_percent: number | null;
    health: string | null;
    start_date: string | null;
    due_date: string | null;
    owner_name: string;
}

interface CashflowPoint {
    month_key: string;
    label: string;
    short_label: string;
    inflow: number;
    outflow: number;
    net: number;
    status: string;
}

interface AttentionItem {
    id: string;
    kind: string;
    severity: 'danger' | 'warning';
    title: string;
    subtitle: string;
    amount: number;
    url: string;
}

interface Props extends PageProps {
    canViewFinancials: boolean;
    todayIso: string;
    stats: {
        upcoming_count: number;
        in_progress_count: number;
        completed_count: number;
        avg_progress_rate: number;
        total_projects: number;
        total_contract_value: number;
        total_cash: number;
        total_receivable: number;
        running_profit: number;
        total_unpaid_payables: number;
        today_site_visits: number;
    };
    projects: DashboardProject[];
    cashflow12m: CashflowPoint[];
    attentionItems: AttentionItem[];
    upcomingEvents: Array<{
        id: number;
        title: string;
        type: string;
        time: string;
        date: string;
        project_name: string;
    }>;
    recentActivities: Array<{
        id: number;
        user_name: string;
        user_photo_url: string | null;
        description: string;
        time_ago: string;
    }>;
}

export default function ConstructionIndex({
    canViewFinancials,
    stats,
    projects,
    cashflow12m,
    attentionItems,
    upcomingEvents,
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');

    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return projects.filter((p) => {
            if (statusFilter !== 'all' && p.status !== statusFilter) return false;
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.client_name.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                (p.location || '').toLowerCase().includes(q)
            );
        });
    }, [projects, searchQuery, statusFilter]);

    const maxCashflowVal = useMemo(() => {
        const vals = cashflow12m.flatMap((c) => [c.inflow, c.outflow]);
        return Math.max(1, ...vals);
    }, [cashflow12m]);

    return (
        <ConstructionShell
            activeNav="dashboard"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari proyek, kode PRJ, klien, atau lokasi..."
            headerActions={
                canViewFinancials ? (
                    <Link
                        href={route('construction.projects.index')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B26A14]"
                    >
                        <FolderPlus className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Proyek Baru</span>
                    </Link>
                ) : null
            }
        >
            <Head title="Dashboard — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Page Header + Quick Actions */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-[11px] font-semibold tracking-[0.14em] text-[#C97A1A] uppercase">
                            RIM Konstruksi · Ringkasan Perusahaan
                        </p>
                        <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                            Dashboard Operasional Lapangan
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Pantau portofolio konstruksi, saldo kas riil, arus kas 12 bulan, dan estimasi margin proyek secara langsung.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={route('construction.purchases.index')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                        >
                            <ShoppingCart className="h-3.5 w-3.5 text-[#1B3158]" />
                            Input Belanja / Bulk Nota
                        </Link>
                        {canViewFinancials && (
                            <Link
                                href={route('construction.master-data.index')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
                            >
                                <Database className="h-3.5 w-3.5 text-[#C97A1A]" />
                                Master Data
                            </Link>
                        )}
                    </div>
                </div>

                {/* 4 Top KPI Cards */}
                {canViewFinancials ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-500">
                                    Total Nilai Portofolio
                                </span>
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#12203B]/10 text-[#12203B]">
                                    <Building2 className="h-4 w-4" />
                                </span>
                            </div>
                            <p className="font-num mt-2 text-xl font-bold text-slate-900">
                                {formatCompactRp(stats.total_contract_value)}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                                {stats.total_projects} proyek · {stats.in_progress_count} aktif · rata-rata progres {stats.avg_progress_rate}%
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-500">
                                    Saldo Kas Utama
                                </span>
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                                    <Landmark className="h-4 w-4" />
                                </span>
                            </div>
                            <p
                                className={cn(
                                    'font-num mt-2 text-xl font-bold',
                                    stats.total_cash < 0 ? 'text-rose-600' : 'text-slate-900',
                                )}
                            >
                                {formatCompactRp(stats.total_cash)}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                                Bank + Kas Lapangan ·{' '}
                                <Link
                                    href={route('construction.finance.index')}
                                    className="font-semibold text-[#1B3158] hover:underline"
                                >
                                    Rincian Saldo →
                                </Link>
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-500">
                                    Total Piutang Klien
                                </span>
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                                    <Receipt className="h-4 w-4" />
                                </span>
                            </div>
                            <p className="font-num mt-2 text-xl font-bold text-slate-900">
                                {formatCompactRp(stats.total_receivable)}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                                Hutang berjalan:{' '}
                                <strong className="font-num text-rose-600">
                                    {formatCompactRp(stats.total_unpaid_payables)}
                                </strong>
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#0F1D36] to-[#1D3560] p-4 text-white shadow-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-slate-300">
                                    Total Laba Berjalan
                                </span>
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-amber-300">
                                    <TrendingUp className="h-4 w-4" />
                                </span>
                            </div>
                            <p className="font-num mt-2 text-xl font-bold text-white">
                                {formatCompactRp(stats.running_profit)}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-300/85">
                                Dana masuk klien − seluruh pengeluaran terbayar
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500">Proyek Ditugaskan</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.total_projects}</p>
                            <p className="mt-1 text-[11px] text-slate-500">{stats.in_progress_count} sedang berjalan</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500">Rata-rata Progres</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.avg_progress_rate}%</p>
                            <p className="mt-1 text-[11px] text-slate-500">{stats.completed_count} proyek selesai</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                            <p className="text-xs font-semibold text-slate-500">Site Visit Hari Ini</p>
                            <p className="mt-2 text-2xl font-bold text-slate-900">{stats.today_site_visits}</p>
                            <p className="mt-1 text-[11px] text-slate-500">Absensi lapangan aktif</p>
                        </div>
                    </div>
                )}

                {/* Middle Row: 12-Month Cashflow Chart + Attention Alerts */}
                {canViewFinancials && (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-8">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Arus Kas Perusahaan (12 Bulan Terakhir)
                                    </h2>
                                    <p className="text-[11px] text-slate-500">
                                        Perbandingan pemasukan termin klien vs pengeluaran konstruksi per bulan
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] font-semibold">
                                    <span className="inline-flex items-center gap-1.5 text-emerald-700">
                                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                                        Pemasukan
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 text-rose-700">
                                        <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                                        Pengeluaran
                                    </span>
                                </div>
                            </div>

                            <div className="mt-5 grid grid-cols-12 items-end gap-1.5 sm:gap-2.5" style={{ height: 180 }}>
                                {cashflow12m.map((pt) => {
                                    const inH = Math.max(4, Math.round((pt.inflow / maxCashflowVal) * 145));
                                    const outH = Math.max(4, Math.round((pt.outflow / maxCashflowVal) * 145));
                                    return (
                                        <div
                                            key={pt.month_key}
                                            title={`${pt.label}\nMasuk: ${formatRp(pt.inflow)}\nKeluar: ${formatRp(pt.outflow)}\nNet: ${formatRp(pt.net)}`}
                                            className="group flex h-full flex-col items-center justify-end gap-1.5"
                                        >
                                            <div className="flex w-full items-end justify-center gap-1">
                                                <div
                                                    style={{ height: `${inH}px` }}
                                                    className="w-2.5 rounded-t-md bg-emerald-500/85 transition-all group-hover:bg-emerald-600 sm:w-3.5"
                                                />
                                                <div
                                                    style={{ height: `${outH}px` }}
                                                    className="w-2.5 rounded-t-md bg-rose-500/80 transition-all group-hover:bg-rose-600 sm:w-3.5"
                                                />
                                            </div>
                                            <span className="text-[10px] font-medium text-slate-400">
                                                {pt.short_label}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                                    <h2 className="text-sm font-bold text-slate-900">Butuh Perhatian</h2>
                                </div>
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                                    {attentionItems.length} item
                                </span>
                            </div>
                            <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
                                {attentionItems.length === 0 ? (
                                    <div className="flex h-36 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center">
                                        <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                                        <p className="mt-1.5 text-xs font-semibold text-slate-700">
                                            Semua jadwal &amp; hutang aman
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            Tidak ada termin atau hutang yang jatuh tempo dalam 7 hari ke depan.
                                        </p>
                                    </div>
                                ) : (
                                    attentionItems.map((item) => (
                                        <Link
                                            key={item.id}
                                            href={item.url}
                                            className={cn(
                                                'flex items-start justify-between gap-2 rounded-xl border p-2.5 transition hover:shadow-xs',
                                                item.severity === 'danger'
                                                    ? 'border-rose-200 bg-rose-50/60 hover:bg-rose-50'
                                                    : 'border-amber-200 bg-amber-50/60 hover:bg-amber-50',
                                            )}
                                        >
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-semibold text-slate-900">
                                                    {item.title}
                                                </p>
                                                <p className="truncate text-[10.5px] text-slate-600">
                                                    {item.subtitle}
                                                </p>
                                            </div>
                                            <span className="font-num shrink-0 text-[11px] font-bold text-slate-900">
                                                {formatCompactRp(item.amount)}
                                            </span>
                                        </Link>
                                    ))
                                )}
                            </div>

                            {upcomingEvents.length > 0 && (
                                <div className="mt-3 border-t border-slate-100 pt-3">
                                    <p className="mb-1.5 flex items-center gap-1 text-[10.5px] font-semibold text-slate-400 uppercase">
                                        <CalendarClock className="h-3 w-3" /> Agenda Site Visit Terdekat
                                    </p>
                                    <div className="space-y-1">
                                        {upcomingEvents.slice(0, 2).map((ev) => (
                                            <div
                                                key={ev.id}
                                                className="flex items-center justify-between text-[11px] text-slate-600"
                                            >
                                                <span className="truncate font-medium">{ev.title}</span>
                                                <span className="font-num shrink-0 text-[10px] text-slate-400">
                                                    {ev.date} · {ev.time}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Bottom Operational Projects Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <h2 className="text-sm font-bold text-slate-900">
                                Status Operasional Proyek Berjalan
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                Klik proyek untuk membuka Hub Proyek (Overview, Keuangan, Termin, Pembelian, Material &amp; Hutang).
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5 text-[11px]">
                                {[
                                    { key: 'all', label: 'Semua' },
                                    { key: 'ongoing', label: 'Aktif' },
                                    { key: 'on_hold', label: 'Ditahan' },
                                    { key: 'done', label: 'Selesai' },
                                ].map((f) => (
                                    <button
                                        key={f.key}
                                        type="button"
                                        onClick={() => setStatusFilter(f.key)}
                                        className={cn(
                                            'rounded-full px-3 py-1 font-semibold transition',
                                            statusFilter === f.key
                                                ? 'bg-[#12203B] text-white shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900',
                                        )}
                                    >
                                        {f.label}
                                    </button>
                                ))}
                            </div>
                            <Link
                                href={route('construction.projects.index')}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B3158] hover:underline"
                            >
                                Lihat Semua <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/70 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Proyek &amp; Klien</th>
                                    {canViewFinancials && (
                                        <>
                                            <th className="px-4 py-3 text-right">Nilai Kontrak</th>
                                            <th className="px-4 py-3 text-right">Terpakai</th>
                                            <th className="px-4 py-3 text-right">Est. Margin</th>
                                        </>
                                    )}
                                    <th className="px-4 py-3">Target</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Hub</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredProjects.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={canViewFinancials ? 7 : 4}
                                            className="px-5 py-10 text-center text-slate-400"
                                        >
                                            Belum ada proyek konstruksi yang cocok. Klik{' '}
                                            <Link
                                                href={route('construction.projects.index')}
                                                className="font-semibold text-[#1B3158] underline"
                                            >
                                                Proyek Baru
                                            </Link>{' '}
                                            untuk mulai mencatat proyek lapangan.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredProjects.map((p) => {
                                        const stMeta =
                                            PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                                        return (
                                            <tr
                                                key={p.id}
                                                onClick={() =>
                                                    router.visit(route('construction.projects.show', p.id))
                                                }
                                                className="cursor-pointer transition hover:bg-slate-50/90"
                                            >
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="rounded bg-[#12203B]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#12203B]">
                                                            {p.project_code}
                                                        </span>
                                                        <span className="font-bold text-slate-900">
                                                            {p.name}
                                                        </span>
                                                    </div>
                                                    <p className="mt-0.5 text-[11px] text-slate-500">
                                                        {p.client_name} · {p.construction_type}
                                                        {p.location ? ` · ${p.location}` : ''}
                                                    </p>
                                                </td>
                                                {canViewFinancials && (
                                                    <>
                                                        <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-800">
                                                            {formatRp(p.estimated_budget)}
                                                            <p className="text-[10px] font-normal text-slate-400">
                                                                Masuk {p.billing_percent ?? 0}%
                                                            </p>
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right text-slate-700">
                                                            {formatRp(p.total_expenses)}
                                                            {(p.unpaid_payables ?? 0) > 0 && (
                                                                <p className="text-[10px] text-rose-600">
                                                                    +Hutang {formatCompactRp(p.unpaid_payables)}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right">
                                                            <span
                                                                className={cn(
                                                                    'font-bold',
                                                                    (p.est_margin ?? 0) < 0
                                                                        ? 'text-rose-600'
                                                                        : (p.est_margin_percent ?? 0) < 15
                                                                          ? 'text-amber-700'
                                                                          : 'text-emerald-700',
                                                                )}
                                                            >
                                                                {formatRp(p.est_margin)}
                                                            </span>
                                                            <p className="text-[10px] text-slate-400">
                                                                {p.est_margin_percent ?? 0}% · {p.health}
                                                            </p>
                                                        </td>
                                                    </>
                                                )}
                                                <td className="font-num px-4 py-3.5 text-[11px] text-slate-600">
                                                    {p.due_date || '—'}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            stMeta.badgeClass,
                                                        )}
                                                    >
                                                        <span className={cn('h-1.5 w-1.5 rounded-full', stMeta.dotClass)} />
                                                        {stMeta.label}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#12203B]/5 px-2.5 py-1 text-[11px] font-semibold text-[#12203B]">
                                                        <Wallet className="h-3 w-3" />
                                                        Buka
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </ConstructionShell>
    );
}
