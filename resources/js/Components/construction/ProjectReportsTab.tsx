import * as React from 'react';
import { useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart3,
    Briefcase,
    Calendar,
    CheckCircle2,
    Clock,
    Database,
    Download,
    ReceiptText,
    ShoppingCart,
    TrendingDown,
    TrendingUp,
    Truck,
    Users,
    Wallet,
    Wrench,
    XCircle,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ProjectReportExportModal } from '@/Components/construction/ProjectReportExportModal';
import {
    InteractiveAreaSparkline,
    InteractiveHorizontalBar,
    ReportTablePagination,
} from '@/Components/construction/ReportSparklineWidgets';
import { formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { ProjectReportData } from './types';

type ReportSection =
    | 'overview'
    | 'pnl'
    | 'purchases'
    | 'attendance'
    | 'payroll'
    | 'payments'
    | 'subcontracts'
    | 'equipment';

type PeriodPreset = 'bulanan' | 'mingguan' | 'kuartalan' | 'tahunan' | 'kustom';

interface ProjectReportsTabProps {
    projectId: number;
    projectCode: string;
    projectName: string;
    clientName?: string;
    contractValue?: number;
    report: ProjectReportData;
    onBackToHub: () => void;
}

const SECTION_TABS: Array<{ id: ReportSection; label: string; title: string; subtitle: string }> = [
    { id: 'overview', label: 'Overview', title: 'Laporan Proyek', subtitle: 'Generate dan export laporan proyek dalam berbagai format.' },
    { id: 'pnl', label: 'Laba Rugi', title: 'Laba Rugi', subtitle: 'Laporan laba rugi komparatif dan posisi hutang proyek.' },
    { id: 'purchases', label: 'Pembelian', title: 'Pembelian Material', subtitle: 'Pembelian material vs anggaran proyek.' },
    { id: 'attendance', label: 'Absensi', title: 'Absensi Pekerja', subtitle: 'Rekap kehadiran harian dan akumulasi jam lembur pekerja.' },
    { id: 'payroll', label: 'Payroll', title: 'Upah Pekerja', subtitle: 'Upah, lembur, kasbon, dan pencairan gaji pekerja.' },
    { id: 'payments', label: 'Pembayaran', title: 'Pembayaran Klien', subtitle: 'Termin, tagihan, dan pembayaran klien.' },
    { id: 'subcontracts', label: 'Subkon', title: 'Subkontraktor', subtitle: 'Kontrak SPK, progres fisik, dan sisa kewajiban subkontraktor.' },
    { id: 'equipment', label: 'Sewa Alat', title: 'Alat Proyek', subtitle: 'Laporan sewa alat proyek.' },
];

function toIsoDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function computePresetDates(preset: PeriodPreset, anchorIso: string): { from: string; to: string } | null {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(anchorIso) ? new Date(`${anchorIso}T00:00:00`) : new Date();
    if (preset === 'bulanan') {
        const s = new Date(base.getFullYear(), base.getMonth(), 1);
        const e = new Date(base.getFullYear(), base.getMonth() + 1, 0);
        return { from: toIsoDate(s), to: toIsoDate(e) };
    }
    if (preset === 'mingguan') {
        const dow = (base.getDay() + 6) % 7;
        const s = new Date(base);
        s.setDate(base.getDate() - dow);
        const e = new Date(s);
        e.setDate(s.getDate() + 6);
        return { from: toIsoDate(s), to: toIsoDate(e) };
    }
    if (preset === 'kuartalan') {
        const qStart = Math.floor(base.getMonth() / 3) * 3;
        const s = new Date(base.getFullYear(), qStart, 1);
        const e = new Date(base.getFullYear(), qStart + 3, 0);
        return { from: toIsoDate(s), to: toIsoDate(e) };
    }
    if (preset === 'tahunan') {
        return { from: `${base.getFullYear()}-01-01`, to: `${base.getFullYear()}-12-31` };
    }
    return null;
}

function signedRpDelta(cur: number, prev: number): { text: string; tone: 'pos' | 'neg' | 'neutral' } {
    if (prev === 0 && cur === 0) {
        return { text: '-', tone: 'neutral' };
    }
    if (prev === 0) {
        return { text: '-', tone: 'neutral' };
    }
    const diff = cur - prev;
    if (diff === 0) {
        return { text: 'Rp 0', tone: 'neutral' };
    }
    return {
        text: diff > 0 ? `+${formatRp(diff)}` : `-${formatRp(Math.abs(diff))}`,
        tone: diff > 0 ? 'pos' : 'neg',
    };
}

function EmptyTableState({ message = 'Tidak ada data ditemukan', sub = 'Belum ada catatan data yang tersedia untuk periode ini.' }: { message?: string; sub?: string }) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-300">
                <Database className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-bold text-slate-800">{message}</p>
            <p className="mt-1 text-xs text-slate-400">{sub}</p>
        </div>
    );
}

export function ProjectReportsTab({
    projectId,
    projectCode,
    projectName,
    clientName,
    contractValue,
    report,
    onBackToHub,
}: ProjectReportsTabProps) {
    const [section, setSection] = useState<ReportSection>('overview');
    const [dateFrom, setDateFrom] = useState(report.date_from);
    const [dateTo, setDateTo] = useState(report.date_to);
    const [pphRate, setPphRate] = useState(String(report.pph_rate));
    const [preset, setPreset] = useState<PeriodPreset>('bulanan');

    // Pagination states
    const [tablePage, setTablePage] = useState<Record<string, number>>({});
    const [tableSize, setTableSize] = useState<Record<string, number>>({});

    // Full A4 Export preview modal
    const [exportOpen, setExportOpen] = useState(false);

    const activeTabMeta = SECTION_TABS.find((t) => t.id === section) ?? SECTION_TABS[0];
    const effectiveContract = contractValue ?? report.contract_value ?? 0;

    const getPage = (key: string) => tablePage[key] ?? 1;
    const getSize = (key: string) => tableSize[key] ?? 20;
    const paginate = <T,>(key: string, rows: T[]): T[] => {
        const page = getPage(key);
        const size = getSize(key);
        const start = (Math.max(1, page) - 1) * size;
        return rows.slice(start, start + size);
    };

    const applyFilter = (from = dateFrom, to = dateTo, rate = pphRate) => {
        router.get(
            route('construction.projects.show', projectId),
            { tab: 'reports', report_from: from, report_to: to, pph_rate: rate },
            { preserveScroll: true, preserveState: true },
        );
    };

    const handlePresetChange = (next: PeriodPreset) => {
        setPreset(next);
        const computed = computePresetDates(next, dateFrom);
        if (computed) {
            setDateFrom(computed.from);
            setDateTo(computed.to);
            applyFilter(computed.from, computed.to, pphRate);
        }
    };

    const openExport = () => {
        setExportOpen(true);
    };

    const deltaBadge = (val: number | null | undefined) => {
        if (val === null || val === undefined) {
            return (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                    Baru
                </span>
            );
        }
        const isPos = val > 0;
        const isNeg = val < 0;
        return (
            <span
                className={cn(
                    'inline-flex items-center gap-0.5 rounded-full border px-2 py-0.5 text-[10px] font-bold',
                    isPos
                        ? 'border-emerald-200/80 bg-white/90 text-emerald-700'
                        : isNeg
                          ? 'border-rose-200/80 bg-white/90 text-rose-700'
                          : 'border-slate-200 bg-white/90 text-slate-500',
                )}
            >
                {isPos ? <TrendingUp className="h-2.5 w-2.5" /> : isNeg ? <TrendingDown className="h-2.5 w-2.5" /> : null}
                {Math.abs(val)}%
            </span>
        );
    };

    // Normalized sparkline series with ranges for hover tooltips
    const expenseSeries = useMemo(
        () => report.sparklines.map((s) => ({ label: s.label, range: s.range, value: s.expenses })),
        [report.sparklines],
    );
    const revenueSeries = useMemo(
        () => report.sparklines.map((s) => ({ label: s.label, range: s.range, value: s.revenue })),
        [report.sparklines],
    );
    const profitSeries = useMemo(
        () => report.sparklines.map((s) => ({ label: s.label, range: s.range, value: s.net_profit })),
        [report.sparklines],
    );

    const expPct = effectiveContract > 0 ? (report.current.total_expenses / effectiveContract) * 100 : 0;
    const revPct = effectiveContract > 0 ? (report.current.total_revenue / effectiveContract) * 100 : 0;
    const marginBarPct = effectiveContract > 0 ? Math.max(0, (report.current.net_profit / effectiveContract) * 100) : 0;

    // Fallback-safe section KPIs
    const kpiPurchases = report.section_kpis?.purchases ?? {
        total_orders: report.slices.purchases.length,
        total_value: report.slices.purchases.reduce((a, r) => a + r.total_amount, 0),
        total_tax: 0,
        unpaid_remaining: report.slices.purchases.reduce((a, r) => a + (r.remaining_amount ?? 0), 0),
        sparkline_orders: [],
        sparkline_values: [],
    };
    const kpiAttendance = report.section_kpis?.attendance ?? {
        present_records: report.slices.attendance.reduce((a, r) => a + r.h, 0),
        absent_records: report.slices.attendance.reduce((a, r) => a + r.s + r.i + r.a, 0),
        total_overtime_hours: report.slices.attendance.reduce((a, r) => a + r.overtime_hours, 0),
        registered_workers: report.slices.attendance.length,
        full_attendance_workers: 0,
        partial_attendance_workers: 0,
        zero_attendance_workers: 0,
        sparkline_present: [],
        sparkline_absent: [],
        sparkline_overtime: [],
    };
    const kpiPayroll = report.section_kpis?.payroll ?? {
        total_items: report.slices.payroll_items?.length ?? report.slices.payrolls.length,
        gross_total: report.slices.payrolls.reduce((a, r) => a + r.gross_total, 0),
        deduction_total: report.slices.payrolls.reduce((a, r) => a + r.kasbon_deduction_total, 0),
        net_total: report.slices.payrolls.reduce((a, r) => a + r.net_paid_total, 0),
        with_deduction_count: 0,
        without_deduction_count: 0,
        sparkline_count: [],
        sparkline_gross: [],
        sparkline_net: [],
    };
    const kpiPayments = report.section_kpis?.payments ?? {
        total_received: report.slices.payments.reduce((a, r) => a + r.amount, 0),
        tx_count: report.slices.payments.length,
        termin_total: report.slices.payments.reduce((a, r) => a + r.amount, 0),
        termin_count: report.slices.payments.length,
        termin_avg: report.slices.payments.length > 0 ? Math.round(report.slices.payments.reduce((a, r) => a + r.amount, 0) / report.slices.payments.length) : 0,
        retention_total: 0,
        retention_count: 0,
        retention_avg: 0,
        other_total: 0,
        other_count: 0,
        other_avg: 0,
        sparkline_received: [],
    };
    const kpiSubcontracts = report.section_kpis?.subcontracts ?? {
        total_contracts: report.slices.subcontracts.length,
        completed_contracts: report.slices.subcontracts.filter((s) => s.status === 'completed').length,
        total_value: report.slices.subcontracts.reduce((a, s) => a + s.contract_value, 0),
        avg_value: 0,
        paid_in_period: report.slices.subcontracts.reduce((a, s) => a + (s.paid_in_period ?? s.paid_amount), 0),
        paid_percent: 0,
        fully_paid_count: report.slices.subcontracts.filter((s) => s.remaining_amount <= 0).length,
        remaining_total: report.slices.subcontracts.reduce((a, s) => a + s.remaining_amount, 0),
        remaining_percent: 0,
        unpaid_count: report.slices.subcontracts.filter((s) => s.remaining_amount > 0).length,
        sparkline_contracts: [],
    };
    const kpiEquipment = report.section_kpis?.equipment ?? {
        total_rentals: report.slices.equipments.length,
        total_estimate: report.slices.equipments.reduce((a, e) => a + e.total_cost, 0),
        remaining_total: report.slices.equipments.reduce((a, e) => a + (e.remaining_amount ?? 0), 0),
        paid_in_period: report.slices.equipments.reduce((a, e) => a + (e.paid_in_period ?? 0), 0),
        sparkline_rentals: [],
    };

    const outstandingGroups = report.outstanding_liabilities.by_category ?? [];
    const dailyAttendanceRows = report.slices.attendance_daily ?? [];
    const payrollItemRows = report.slices.payroll_items ?? [];

    return (
        <div className="space-y-5">
            {/* Dynamic Holsite Clean Header */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                    <button
                        type="button"
                        onClick={onBackToHub}
                        aria-label="Kembali ke Menu Proyek"
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                            {activeTabMeta.title}
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            {activeTabMeta.subtitle}
                        </p>
                    </div>
                </div>
            </div>

            {/* 8 Centered Pill Tabs */}
            <div className="flex justify-center">
                <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/85 p-1 shadow-2xs">
                    {SECTION_TABS.map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setSection(t.id)}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                                section === t.id
                                    ? 'border border-slate-200/90 bg-white text-blue-600 shadow-xs'
                                    : 'border border-transparent text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Right-aligned Period Filter Bar */}
            <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="inline-flex flex-wrap items-center gap-1.5">
                    <ConstructionDatePicker
                        compact
                        value={dateFrom}
                        onChange={(val) => {
                            setPreset('kustom');
                            setDateFrom(val);
                        }}
                        ariaLabel="Tanggal mulai laporan"
                        className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs"
                    />
                    <span className="text-xs text-slate-400">–</span>
                    <ConstructionDatePicker
                        compact
                        value={dateTo}
                        onChange={(val) => {
                            setPreset('kustom');
                            setDateTo(val);
                        }}
                        ariaLabel="Tanggal akhir laporan"
                        className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs"
                    />
                </div>
                <select
                    value={preset}
                    onChange={(e) => handlePresetChange(e.target.value as PeriodPreset)}
                    aria-label="Periode laporan"
                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs outline-none focus:border-blue-400"
                >
                    <option value="bulanan">Bulanan</option>
                    <option value="mingguan">Mingguan</option>
                    <option value="kuartalan">Kuartalan</option>
                    <option value="tahunan">Tahunan</option>
                    <option value="kustom">Kustom</option>
                </select>
                {(section === 'overview' || section === 'pnl') && (
                    <select
                        value={pphRate}
                        onChange={(e) => {
                            setPphRate(e.target.value);
                            applyFilter(dateFrom, dateTo, e.target.value);
                        }}
                        aria-label="Tarif PPh 4(2) Final"
                        className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs outline-none focus:border-blue-400"
                    >
                        <option value="0">PPh 0% (Non-PPh)</option>
                        <option value="1.75">PPh 1.75% (Kecil)</option>
                        <option value="2.65">PPh 2.65% (Menengah)</option>
                        <option value="4">PPh 4% (Non-SBU)</option>
                    </select>
                )}
                {preset === 'kustom' && (
                    <button
                        type="button"
                        onClick={() => applyFilter()}
                        className="h-9 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700"
                    >
                        Terapkan
                    </button>
                )}
                <button
                    type="button"
                    onClick={openExport}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:text-blue-700"
                >
                    <Download className="h-3.5 w-3.5" />
                    Ekspor
                </button>
            </div>

            {/* ===================== 1. OVERVIEW TAB ===================== */}
            {section === 'overview' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        {/* Nilai Kontrak */}
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <ReceiptText className="h-3.5 w-3.5" />
                                    </span>
                                    Nilai Kontrak
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(effectiveContract)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Kontrak proyek</p>
                            </div>
                            <div className="mt-5 space-y-2.5 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Pengeluaran"
                                    valueText={formatCompactRp(report.current.total_expenses)}
                                    tooltipText={`Pengeluaran: ${formatRp(report.current.total_expenses)} (${expPct.toFixed(1)}%)`}
                                    percent={expPct}
                                    barClassName="bg-gradient-to-r from-rose-400 to-rose-500"
                                    labelWidthClass="w-[74px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Pendapatan"
                                    valueText={formatCompactRp(report.current.total_revenue)}
                                    tooltipText={`Pendapatan: ${formatRp(report.current.total_revenue)} (${revPct.toFixed(1)}%)`}
                                    percent={revPct}
                                    barClassName="bg-gradient-to-r from-emerald-400 to-emerald-500"
                                    labelWidthClass="w-[74px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Margin"
                                    valueText={formatCompactRp(report.current.net_profit)}
                                    tooltipText={`Laba/Rugi: ${formatRp(report.current.net_profit)} (${marginBarPct.toFixed(1)}%)`}
                                    percent={marginBarPct}
                                    barClassName={report.current.net_profit >= 0 ? 'bg-gradient-to-r from-teal-400 to-emerald-500' : 'bg-gradient-to-r from-rose-400 to-rose-600'}
                                    labelWidthClass="w-[74px]"
                                />
                            </div>
                        </div>

                        {/* Total Pengeluaran */}
                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                            <Wallet className="h-3.5 w-3.5" />
                                        </span>
                                        Total Pengeluaran
                                    </div>
                                    {deltaBadge(report.deltas.total_expenses)}
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(report.current.total_expenses)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Semua biaya</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={expenseSeries}
                                    strokeColor="#F59E0B"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        {/* Total Pendapatan */}
                        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                            <Wallet className="h-3.5 w-3.5" />
                                        </span>
                                        Total Pendapatan
                                    </div>
                                    {deltaBadge(report.deltas.total_revenue)}
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(report.current.total_revenue)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Pembayaran klien</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={revenueSeries}
                                    strokeColor="#10B981"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        {/* Laba / Rugi */}
                        <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-gradient-to-b from-violet-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                                            <BarChart3 className="h-3.5 w-3.5" />
                                        </span>
                                        Laba / Rugi
                                    </div>
                                    {deltaBadge(report.deltas.net_profit)}
                                </div>
                                <p
                                    className={cn(
                                        'font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap',
                                        report.current.net_profit < 0 ? 'text-rose-700' : 'text-slate-900',
                                    )}
                                >
                                    {formatRp(report.current.net_profit)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">
                                    Margin: {report.margin_percent}%
                                </p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={profitSeries}
                                    strokeColor="#8B5CF6"
                                    showZeroBaseline
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Ringkasan Keuangan */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                    <BarChart3 className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">Ringkasan Keuangan</h2>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                                {report.date_from} s/d {report.date_to}
                            </span>
                        </div>
                        <div className="divide-y divide-slate-100 px-6 py-4 text-xs">
                            <div className="space-y-2.5 pb-4">
                                <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">Pendapatan</p>
                                <div className="flex items-center justify-between text-slate-700">
                                    <span>{projectName}</span>
                                    <span className="font-num font-semibold text-slate-900">{formatRp(report.current.pembayaran_klien)}</span>
                                </div>
                                {report.current.other_income > 0 && (
                                    <div className="flex items-center justify-between text-slate-700">
                                        <span>Pendapatan Lainnya</span>
                                        <span className="font-num font-semibold text-slate-900">{formatRp(report.current.other_income)}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2.5 font-bold text-slate-900">
                                    <span>Total Pendapatan</span>
                                    <span className="font-num">{formatRp(report.current.total_revenue)}</span>
                                </div>
                            </div>
                            <div className="space-y-2.5 py-4">
                                <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">Biaya</p>
                                {[
                                    { label: 'Pembelian Material', value: report.current.pembelian_material },
                                    { label: 'Gaji & Upah', value: report.current.gaji_upah },
                                    { label: 'Subkontraktor', value: report.current.subkon },
                                    { label: 'Alat Berat', value: report.current.sewa_alat },
                                    { label: 'Operasional & Lainnya', value: report.current.operasional },
                                    { label: `PPh 4(2) Final (${report.pph_rate}%)`, value: report.current.pph_final },
                                ].map((row) => (
                                    <div key={row.label} className="flex items-center justify-between text-slate-700">
                                        <span>{row.label}</span>
                                        <span className="font-num font-semibold text-slate-900">{formatRp(row.value)}</span>
                                    </div>
                                ))}
                                <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2.5 font-bold text-slate-900">
                                    <span>Total Pengeluaran</span>
                                    <span className="font-num">{formatRp(report.current.total_expenses)}</span>
                                </div>
                            </div>
                            <div className="flex items-center justify-between pt-4 text-sm font-bold">
                                <span className="text-slate-900">Laba / Rugi Bersih</span>
                                <span className={cn('font-num text-base', report.current.net_profit >= 0 ? 'text-blue-700' : 'text-rose-700')}>
                                    {formatRp(report.current.net_profit)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================== 2. LABA RUGI TAB (Holsite 3 Wide Cards) ===================== */}
            {section === 'pnl' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        {/* Pendapatan */}
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                            <Wallet className="h-3.5 w-3.5" />
                                        </span>
                                        Pendapatan
                                    </div>
                                    {deltaBadge(report.deltas.total_revenue)}
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(report.current.total_revenue)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Total pendapatan periode ini</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={revenueSeries}
                                    strokeColor="#0284C7"
                                    heightClass="h-[82px]"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        {/* Total Biaya */}
                        <div className="flex flex-col justify-between rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                            <ShoppingCart className="h-3.5 w-3.5" />
                                        </span>
                                        Total Biaya
                                    </div>
                                    {deltaBadge(report.deltas.total_expenses)}
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(report.current.total_expenses)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Total pengeluaran periode ini</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={expenseSeries}
                                    strokeColor="#E11D48"
                                    heightClass="h-[82px]"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        {/* Laba / Rugi Bersih */}
                        <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-gradient-to-b from-violet-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                                            <BarChart3 className="h-3.5 w-3.5" />
                                        </span>
                                        Laba / Rugi Bersih
                                    </div>
                                    {deltaBadge(report.deltas.net_profit)}
                                </div>
                                <p
                                    className={cn(
                                        'font-num mt-3 text-[26px] font-bold tracking-tight whitespace-nowrap',
                                        report.current.net_profit < 0 ? 'text-rose-700' : 'text-slate-900',
                                    )}
                                >
                                    {formatRp(report.current.net_profit)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Margin: {report.margin_percent}%</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={profitSeries}
                                    strokeColor="#7C3AED"
                                    heightClass="h-[82px]"
                                    showZeroBaseline
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Holsite Laporan Laba Rugi Table */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <TrendingUp className="h-4 w-4" />
                                </span>
                                <h3 className="text-sm font-bold text-slate-900">Laporan Laba Rugi</h3>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600">
                                {report.date_from} s/d {report.date_to} vs {report.prev_from} s/d {report.prev_to}
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/70 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                    <tr>
                                        <th className="px-6 py-3">Keterangan</th>
                                        <th className="px-4 py-3 text-right">Periode Ini</th>
                                        <th className="px-4 py-3 text-right">Periode Lalu</th>
                                        <th className="px-6 py-3 text-right">Perubahan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    <tr className="bg-slate-50/50">
                                        <td colSpan={4} className="px-6 py-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            Pendapatan
                                        </td>
                                    </tr>
                                    <tr>
                                        <td className="px-6 py-2.5 text-slate-700">{projectName}</td>
                                        <td className="font-num px-4 py-2.5 text-right font-semibold text-slate-900">
                                            {report.current.pembayaran_klien > 0 ? formatRp(report.current.pembayaran_klien) : '-'}
                                        </td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-400">-</td>
                                        <td className="px-6 py-2.5 text-right text-slate-400">-</td>
                                    </tr>
                                    {report.current.other_income > 0 && (
                                        <tr>
                                            <td className="px-6 py-2.5 text-slate-700">Pendapatan Lainnya</td>
                                            <td className="font-num px-4 py-2.5 text-right font-semibold text-slate-900">
                                                {formatRp(report.current.other_income)}
                                            </td>
                                            <td className="font-num px-4 py-2.5 text-right text-slate-400">-</td>
                                            <td className="px-6 py-2.5 text-right text-slate-400">-</td>
                                        </tr>
                                    )}
                                    <tr className="bg-slate-50/40 font-bold">
                                        <td className="px-6 py-2.5 text-slate-900">Total Pendapatan</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-900">{formatRp(report.current.total_revenue)}</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-700">{formatRp(report.previous.total_revenue)}</td>
                                        <td className="font-num px-6 py-2.5 text-right text-slate-900">
                                            {signedRpDelta(report.current.total_revenue, report.previous.total_revenue).text}
                                        </td>
                                    </tr>

                                    <tr className="bg-slate-50/50">
                                        <td colSpan={4} className="px-6 py-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            Biaya
                                        </td>
                                    </tr>
                                    {[
                                        { label: 'Pembelian Material', key: 'pembelian_material' as const },
                                        { label: 'Gaji & Upah', key: 'gaji_upah' as const },
                                        { label: 'Subkontraktor', key: 'subkon' as const },
                                        { label: 'Alat Berat', key: 'sewa_alat' as const },
                                        { label: 'Operasional & Lainnya', key: 'operasional' as const },
                                        { label: `PPh 4(2) Final${report.pph_rate > 0 ? ` (${report.pph_rate}%)` : ''}`, key: 'pph_final' as const },
                                    ].map((row) => (
                                        <tr key={row.key}>
                                            <td className="px-6 py-2.5 text-slate-700">{row.label}</td>
                                            <td className="font-num px-4 py-2.5 text-right font-semibold text-slate-900">
                                                {report.current[row.key] > 0 ? formatRp(report.current[row.key]) : '-'}
                                            </td>
                                            <td className="font-num px-4 py-2.5 text-right text-slate-400">-</td>
                                            <td className="px-6 py-2.5 text-right text-slate-400">-</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-slate-50/40 font-bold">
                                        <td className="px-6 py-2.5 text-slate-900">Total Biaya</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-900">{formatRp(report.current.total_expenses)}</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-700">{formatRp(report.previous.total_expenses)}</td>
                                        <td
                                            className={cn(
                                                'font-num px-6 py-2.5 text-right',
                                                report.current.total_expenses < report.previous.total_expenses
                                                    ? 'text-rose-600'
                                                    : 'text-slate-900',
                                            )}
                                        >
                                            {signedRpDelta(report.current.total_expenses, report.previous.total_expenses).text}
                                        </td>
                                    </tr>
                                    <tr className="border-t border-slate-200 bg-sky-50/40 text-xs font-bold">
                                        <td className="px-6 py-3.5 text-blue-700 uppercase">LABA/RUGI BERSIH</td>
                                        <td className={cn('font-num px-4 py-3.5 text-right', report.current.net_profit >= 0 ? 'text-blue-700' : 'text-rose-700')}>
                                            {formatRp(report.current.net_profit)}
                                        </td>
                                        <td className="font-num px-4 py-3.5 text-right text-blue-700">
                                            {formatRp(report.previous.net_profit)}
                                        </td>
                                        <td className="font-num px-6 py-3.5 text-right text-blue-700">
                                            {signedRpDelta(report.current.net_profit, report.previous.net_profit).text}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Holsite Grouped Hutang Outstanding Card */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                                <ReceiptText className="h-4 w-4" />
                            </span>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Hutang Outstanding</h3>
                                <p className="text-[11px] text-slate-400">Kewajiban yang belum dibayar (snapshot saat ini)</p>
                            </div>
                        </div>
                        <div className="overflow-x-auto px-6 py-4">
                            <div className="overflow-hidden rounded-xl border border-slate-200/80">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                        <tr>
                                            <th className="px-4 py-2.5">Kategori</th>
                                            <th className="px-4 py-2.5 text-right">Jumlah</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        <tr className="bg-slate-50/40">
                                            <td colSpan={2} className="px-4 py-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                                Hutang Outstanding
                                            </td>
                                        </tr>
                                        {outstandingGroups.length === 0 ? (
                                            <tr>
                                                <td colSpan={2} className="px-4 py-4 text-center text-slate-400">
                                                    Tidak ada hutang outstanding.
                                                </td>
                                            </tr>
                                        ) : (
                                            outstandingGroups.map((g) => (
                                                <tr key={g.label}>
                                                    <td className="px-4 py-3 text-slate-700">{g.label}</td>
                                                    <td className="font-num px-4 py-3 text-right font-semibold text-slate-900">
                                                        {formatRp(g.amount)}
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                        <tr className="bg-slate-50/60 font-bold">
                                            <td className="px-4 py-3 text-slate-900">Total Hutang</td>
                                            <td className="font-num px-4 py-3 text-right text-slate-900">
                                                {formatRp(report.outstanding_liabilities.total)}
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================== 3. PEMBELIAN TAB (Holsite 3-Col Bento) ===================== */}
            {section === 'purchases' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <ShoppingCart className="h-3.5 w-3.5" />
                                    </span>
                                    Total Pembelian
                                </div>
                                <p className="font-num mt-3 text-[28px] font-bold tracking-tight text-slate-900">
                                    {kpiPurchases.total_orders}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Jumlah order</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiPurchases.sparkline_orders}
                                    strokeColor="#0284C7"
                                    heightClass="h-[78px]"
                                    formatValue={(v) => `${v} order`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                        <Wallet className="h-3.5 w-3.5" />
                                    </span>
                                    Total Nilai
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiPurchases.total_value)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Nilai pembelian</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiPurchases.sparkline_values}
                                    strokeColor="#F59E0B"
                                    heightClass="h-[78px]"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-4">
                            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-4 shadow-xs">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                        <ReceiptText className="h-3.5 w-3.5" />
                                    </span>
                                    Total Pajak
                                </div>
                                <p className="font-num mt-2 text-xl font-bold text-slate-900">{formatRp(kpiPurchases.total_tax)}</p>
                                <p className="text-[11px] text-slate-400">Akumulasi PPN</p>
                            </div>
                            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-4 shadow-xs">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                        <Clock className="h-3.5 w-3.5" />
                                    </span>
                                    Sisa Nota Periode Ini
                                </div>
                                <p className="font-num mt-2 text-xl font-bold text-slate-900">{formatRp(kpiPurchases.unpaid_remaining)}</p>
                                <p className="text-[11px] text-slate-400">Belum terbayar dari nota periode ini</p>
                            </div>
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                                <ShoppingCart className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Riwayat Pembelian</h3>
                        </div>
                        {report.slices.purchases.length === 0 ? (
                            <EmptyTableState message="Tidak ada pembelian ditemukan" />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                                                <th className="px-3 py-3 whitespace-nowrap">No. Invoice</th>
                                                <th className="px-3 py-3">Supplier</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Subtotal</th>
                                                <th className="px-3 py-3 text-right">Diskon</th>
                                                <th className="px-3 py-3 text-right">PPN</th>
                                                <th className="px-3 py-3 text-right">Total</th>
                                                <th className="px-3 py-3 text-right">Terbayar</th>
                                                <th className="px-3 py-3 text-right">Sisa</th>
                                                <th className="px-3 py-3 whitespace-nowrap">Metode</th>
                                                <th className="px-4 py-3 text-center">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('purchases', report.slices.purchases).map((p) => {
                                                const status = p.status_label ?? (p.payment_type === 'cash' ? 'Paid' : 'Unpaid');
                                                return (
                                                    <tr key={p.ref_no} className="hover:bg-slate-50/70">
                                                        <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{p.date}</td>
                                                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">{p.invoice_number || '-'}</td>
                                                        <td className="px-3 py-2.5 font-medium text-slate-900">{p.supplier_name}</td>
                                                        <td className="font-num px-3 py-2.5 text-right whitespace-nowrap">{formatRp(p.subtotal ?? p.total_amount)}</td>
                                                        <td className="font-num px-3 py-2.5 text-right text-slate-400">
                                                            {(p.discount_amount ?? 0) > 0 ? formatRp(p.discount_amount ?? 0) : '-'}
                                                        </td>
                                                        <td className="font-num px-3 py-2.5 text-right text-slate-400">-</td>
                                                        <td className="font-num px-3 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">
                                                            {formatRp(p.total_amount)}
                                                        </td>
                                                        <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-700">
                                                            {formatRp(p.paid_amount ?? (p.payment_type === 'cash' ? p.total_amount : 0))}
                                                        </td>
                                                        <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-600">
                                                            {formatRp(p.remaining_amount ?? 0)}
                                                        </td>
                                                        <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{p.account_name || p.payment_type}</td>
                                                        <td className="px-4 py-2.5 text-center">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                    status === 'Paid'
                                                                        ? 'bg-emerald-50 text-emerald-700'
                                                                        : status === 'Partial'
                                                                          ? 'bg-amber-50 text-amber-700'
                                                                          : 'bg-rose-50 text-rose-700',
                                                                )}
                                                            >
                                                                {status}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={report.slices.purchases.length}
                                    page={getPage('purchases')}
                                    pageSize={getSize('purchases')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, purchases: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, purchases: sz }))}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== 4. ABSENSI TAB ===================== */}
            {section === 'attendance' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                    </span>
                                    Hadir
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold text-slate-900">{kpiAttendance.present_records}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Record hadir dalam periode</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiAttendance.sparkline_present}
                                    strokeColor="#10B981"
                                    formatValue={(v) => `${v} hadir`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                        <XCircle className="h-3.5 w-3.5" />
                                    </span>
                                    Tidak Hadir
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold text-slate-900">{kpiAttendance.absent_records}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Izin / sakit / alpa</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiAttendance.sparkline_absent}
                                    strokeColor="#E11D48"
                                    formatValue={(v) => `${v} tidak hadir`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                        <Clock className="h-3.5 w-3.5" />
                                    </span>
                                    Total Lembur
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold text-slate-900">{kpiAttendance.total_overtime_hours} jam</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Total jam lembur periode</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiAttendance.sparkline_overtime}
                                    strokeColor="#F59E0B"
                                    formatValue={(v) => `${v} jam`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <Users className="h-3.5 w-3.5" />
                                    </span>
                                    Pekerja Terdaftar
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold text-slate-900">{kpiAttendance.registered_workers}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Semua pekerja aktif</p>
                            </div>
                            <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Hadir Penuh"
                                    valueText={String(kpiAttendance.full_attendance_workers)}
                                    tooltipText={`${kpiAttendance.full_attendance_workers} pekerja hadir penuh`}
                                    percent={kpiAttendance.registered_workers > 0 ? (kpiAttendance.full_attendance_workers / kpiAttendance.registered_workers) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-emerald-400 to-emerald-500"
                                    labelWidthClass="w-[74px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Parsial"
                                    valueText={String(kpiAttendance.partial_attendance_workers)}
                                    tooltipText={`${kpiAttendance.partial_attendance_workers} pekerja hadir parsial`}
                                    percent={kpiAttendance.registered_workers > 0 ? (kpiAttendance.partial_attendance_workers / kpiAttendance.registered_workers) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-amber-300 to-amber-500"
                                    labelWidthClass="w-[74px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Nihil"
                                    valueText={String(kpiAttendance.zero_attendance_workers)}
                                    tooltipText={`${kpiAttendance.zero_attendance_workers} pekerja tanpa hadir`}
                                    percent={kpiAttendance.registered_workers > 0 ? (kpiAttendance.zero_attendance_workers / kpiAttendance.registered_workers) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-rose-400 to-rose-500"
                                    labelWidthClass="w-[74px]"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Detail Absensi Harian */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <Calendar className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Detail Absensi Harian</h3>
                        </div>
                        {dailyAttendanceRows.length === 0 ? (
                            <EmptyTableState message="Tidak ada detail absensi di periode ini." />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                                                <th className="px-3 py-3">Pekerja</th>
                                                <th className="px-3 py-3">Jabatan</th>
                                                <th className="px-3 py-3">Status</th>
                                                <th className="px-3 py-3">Masuk</th>
                                                <th className="px-3 py-3">Keluar</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Lembur (Jam)</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Nominal Lembur</th>
                                                <th className="px-4 py-3 text-right whitespace-nowrap">Gaji Hari Ini</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('att_daily', dailyAttendanceRows).map((r) => (
                                                <tr key={r.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{r.date}</td>
                                                    <td className="px-3 py-2.5 font-medium text-slate-900">{r.worker_name}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{r.role_label}</td>
                                                    <td className="px-3 py-2.5">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold capitalize',
                                                                r.status === 'present' || r.status === 'half_day'
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : r.status === 'permit'
                                                                      ? 'bg-amber-50 text-amber-700'
                                                                      : 'bg-rose-50 text-rose-700',
                                                            )}
                                                        >
                                                            {r.status_label}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{r.clock_in}</td>
                                                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">{r.clock_out}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{r.overtime_hours}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap">{formatRp(r.overtime_wage)}</td>
                                                    <td className="font-num px-4 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">{formatRp(r.total_wage)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={dailyAttendanceRows.length}
                                    page={getPage('att_daily')}
                                    pageSize={getSize('att_daily')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, att_daily: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, att_daily: sz }))}
                                />
                            </>
                        )}
                    </div>

                    {/* Rekapitulasi Per Pekerja */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <Users className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Rekapitulasi Per Pekerja</h3>
                        </div>
                        {report.slices.attendance.length === 0 ? (
                            <EmptyTableState message="Tidak ada rekapitulasi absensi di periode ini." />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Pekerja</th>
                                                <th className="px-3 py-3">Jabatan</th>
                                                <th className="px-3 py-3 text-right">Hadir</th>
                                                <th className="px-3 py-3 text-right">Izin</th>
                                                <th className="px-3 py-3 text-right">Sakit</th>
                                                <th className="px-3 py-3 text-right">Alpa</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Total Hari</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Lembur (Jam)</th>
                                                <th className="px-4 py-3 text-right whitespace-nowrap">Total Gaji</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('att_recap', report.slices.attendance).map((a) => (
                                                <tr key={a.worker_code || a.worker_name} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 font-medium text-slate-900">{a.worker_name}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{a.role_label || '-'}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{a.h}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{a.i}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{a.s}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{a.a}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{a.total_days ?? a.h + a.i + a.s + a.a}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{a.overtime_hours}</td>
                                                    <td className="font-num px-4 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">{formatRp(a.total_wage)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={report.slices.attendance.length}
                                    page={getPage('att_recap')}
                                    pageSize={getSize('att_recap')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, att_recap: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, att_recap: sz }))}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== 5. PAYROLL TAB ===================== */}
            {section === 'payroll' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <Users className="h-3.5 w-3.5" />
                                    </span>
                                    Total Payroll
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold text-slate-900">{kpiPayroll.total_items}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Jumlah penggajian</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiPayroll.sparkline_count}
                                    strokeColor="#0284C7"
                                    formatValue={(v) => `${v} slip`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                        <Wallet className="h-3.5 w-3.5" />
                                    </span>
                                    Total Gaji Bruto
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiPayroll.gross_total)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Gaji kotor</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiPayroll.sparkline_gross}
                                    strokeColor="#F59E0B"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                        <ReceiptText className="h-3.5 w-3.5" />
                                    </span>
                                    Total Potongan
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiPayroll.deduction_total)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Total potongan kasbon</p>
                            </div>
                            <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Kena Potongan"
                                    valueText={String(kpiPayroll.with_deduction_count)}
                                    tooltipText={`${kpiPayroll.with_deduction_count} slip kena potongan`}
                                    percent={kpiPayroll.total_items > 0 ? (kpiPayroll.with_deduction_count / kpiPayroll.total_items) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-rose-400 to-rose-500"
                                    labelWidthClass="w-[92px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Bebas Potongan"
                                    valueText={String(kpiPayroll.without_deduction_count)}
                                    tooltipText={`${kpiPayroll.without_deduction_count} slip bebas potongan`}
                                    percent={kpiPayroll.total_items > 0 ? (kpiPayroll.without_deduction_count / kpiPayroll.total_items) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-emerald-400 to-emerald-500"
                                    labelWidthClass="w-[92px]"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                        <Wallet className="h-3.5 w-3.5" />
                                    </span>
                                    Total Gaji Bersih
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiPayroll.net_total)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Take home pay</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiPayroll.sparkline_net}
                                    strokeColor="#10B981"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <Wallet className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Riwayat Penggajian</h3>
                        </div>
                        {payrollItemRows.length === 0 ? (
                            <EmptyTableState message="Tidak ada riwayat penggajian di periode ini." />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3 whitespace-nowrap">Periode</th>
                                                <th className="px-3 py-3">Pekerja</th>
                                                <th className="px-3 py-3">Jabatan</th>
                                                <th className="px-3 py-3">PTKP</th>
                                                <th className="px-3 py-3">Tipe</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Gaji Bruto</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Potongan Kasbon</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Gaji Bersih</th>
                                                <th className="px-3 py-3 text-center">Status</th>
                                                <th className="px-4 py-3 whitespace-nowrap">Dibayar</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('payroll_items', payrollItemRows).map((item) => (
                                                <tr key={item.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{item.period_end_formatted}</td>
                                                    <td className="px-3 py-2.5 font-medium text-slate-900">{item.worker_name}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{item.role_label}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{item.ptkp_status}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{item.cycle_label}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap">{formatRp(item.gross_wage)}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-rose-600">
                                                        {formatRp(item.kasbon_deduction)}
                                                    </td>
                                                    <td className="font-num px-3 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">
                                                        {formatRp(item.net_wage)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-center">
                                                        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                                            {item.status_label}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{item.payment_date_formatted}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={payrollItemRows.length}
                                    page={getPage('payroll_items')}
                                    pageSize={getSize('payroll_items')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, payroll_items: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, payroll_items: sz }))}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== 6. PEMBAYARAN TAB ===================== */}
            {section === 'payments' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <Wallet className="h-3.5 w-3.5" />
                                    </span>
                                    Total Penerimaan
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiPayments.total_received)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">{kpiPayments.tx_count} transaksi</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiPayments.sparkline_received}
                                    strokeColor="#0284C7"
                                    formatValue={(v) => formatRp(v)}
                                />
                            </div>
                        </div>

                        {[
                            {
                                title: 'Total Termin',
                                subtitle: 'Pembayaran termin proyek',
                                total: kpiPayments.termin_total,
                                count: kpiPayments.termin_count,
                                avg: kpiPayments.termin_avg,
                                border: 'border-emerald-200/70 from-emerald-50/90',
                                iconBg: 'bg-emerald-100 text-emerald-600',
                                bar: 'bg-gradient-to-r from-emerald-400 to-emerald-500',
                            },
                            {
                                title: 'Total Retensi',
                                subtitle: 'Pencairan retensi',
                                total: kpiPayments.retention_total,
                                count: kpiPayments.retention_count,
                                avg: kpiPayments.retention_avg,
                                border: 'border-amber-200/70 from-amber-50/90',
                                iconBg: 'bg-amber-100 text-amber-600',
                                bar: 'bg-gradient-to-r from-amber-400 to-amber-500',
                            },
                            {
                                title: 'Piutang & Lainnya',
                                subtitle: 'Piutang & ad-hoc',
                                total: kpiPayments.other_total,
                                count: kpiPayments.other_count,
                                avg: kpiPayments.other_avg,
                                border: 'border-rose-200/70 from-rose-50/90',
                                iconBg: 'bg-rose-100 text-rose-600',
                                bar: 'bg-gradient-to-r from-rose-400 to-rose-500',
                            },
                        ].map((card) => (
                            <div
                                key={card.title}
                                className={cn('flex flex-col justify-between rounded-2xl border bg-gradient-to-b via-white to-white p-5 shadow-xs', card.border)}
                            >
                                <div>
                                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                        <span className={cn('flex h-6 w-6 items-center justify-center rounded-lg', card.iconBg)}>
                                            <ReceiptText className="h-3.5 w-3.5" />
                                        </span>
                                        {card.title}
                                    </div>
                                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                        {formatRp(card.total)}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-slate-400">{card.subtitle}</p>
                                </div>
                                <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                    <InteractiveHorizontalBar
                                        label="Transaksi"
                                        valueText={String(card.count)}
                                        tooltipText={`${card.count} transaksi`}
                                        percent={kpiPayments.tx_count > 0 ? (card.count / kpiPayments.tx_count) * 100 : 0}
                                        barClassName="bg-gradient-to-r from-sky-400 to-cyan-500"
                                        labelWidthClass="w-[62px]"
                                    />
                                    <InteractiveHorizontalBar
                                        label="Rata-rata"
                                        valueText={card.avg > 0 ? formatCompactRp(card.avg) : '0'}
                                        tooltipText={`Rata-rata: ${formatRp(card.avg)}`}
                                        percent={card.avg > 0 && kpiPayments.total_received > 0 ? (card.avg / kpiPayments.total_received) * 100 : 0}
                                        barClassName={card.bar}
                                        labelWidthClass="w-[62px]"
                                    />
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <Wallet className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Riwayat Pembayaran</h3>
                        </div>
                        {report.slices.payments.length === 0 ? (
                            <EmptyTableState message="Tidak ada pembayaran klien di periode ini." />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3 whitespace-nowrap">Tanggal</th>
                                                <th className="px-3 py-3">Klien</th>
                                                <th className="px-3 py-3">Kategori</th>
                                                <th className="px-3 py-3">Milestone</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Jumlah</th>
                                                <th className="px-3 py-3">Metode</th>
                                                <th className="px-4 py-3">Referensi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('payments', report.slices.payments).map((p) => (
                                                <tr key={p.ref_no} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-600">{p.date}</td>
                                                    <td className="px-3 py-2.5 font-medium text-slate-900">{p.client_name || '-'}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{p.category_label || 'Termin'}</td>
                                                    <td className="px-3 py-2.5 text-slate-700">{p.term_name}</td>
                                                    <td className="font-num px-3 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">
                                                        {formatRp(p.amount)}
                                                    </td>
                                                    <td className="px-3 py-2.5 text-slate-600">{p.account_name}</td>
                                                    <td className="px-4 py-2.5 text-slate-500">{p.reference_number || '-'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={report.slices.payments.length}
                                    page={getPage('payments')}
                                    pageSize={getSize('payments')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, payments: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, payments: sz }))}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== 7. SUBKON TAB ===================== */}
            {section === 'subcontracts' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <Briefcase className="h-3.5 w-3.5" />
                                    </span>
                                    Total Kontrak
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold text-slate-900">{kpiSubcontracts.total_contracts}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">{kpiSubcontracts.completed_contracts} selesai</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiSubcontracts.sparkline_contracts}
                                    strokeColor="#0284C7"
                                    formatValue={(v) => `${v} kontrak`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                        <Wallet className="h-3.5 w-3.5" />
                                    </span>
                                    Total Nilai Kontrak
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiSubcontracts.total_value)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Nilai total</p>
                            </div>
                            <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Rata-rata Kontrak"
                                    valueText={kpiSubcontracts.avg_value > 0 ? formatCompactRp(kpiSubcontracts.avg_value) : '0'}
                                    tooltipText={`Rata-rata: ${formatRp(kpiSubcontracts.avg_value)}`}
                                    percent={kpiSubcontracts.total_value > 0 ? (kpiSubcontracts.avg_value / kpiSubcontracts.total_value) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-sky-400 to-cyan-500"
                                    labelWidthClass="w-[96px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Kontrak Selesai"
                                    valueText={String(kpiSubcontracts.completed_contracts)}
                                    tooltipText={`${kpiSubcontracts.completed_contracts} kontrak selesai`}
                                    percent={kpiSubcontracts.total_contracts > 0 ? (kpiSubcontracts.completed_contracts / kpiSubcontracts.total_contracts) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-emerald-400 to-emerald-500"
                                    labelWidthClass="w-[96px]"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                    </span>
                                    Total Terbayar
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiSubcontracts.paid_in_period)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Dibayar dalam periode</p>
                            </div>
                            <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Porsi Nilai"
                                    valueText={`${kpiSubcontracts.paid_percent}%`}
                                    tooltipText={`Terbayar ${kpiSubcontracts.paid_percent}% dari total kontrak`}
                                    percent={kpiSubcontracts.paid_percent}
                                    barClassName="bg-gradient-to-r from-emerald-400 to-emerald-500"
                                    labelWidthClass="w-[82px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Kontrak Lunas"
                                    valueText={String(kpiSubcontracts.fully_paid_count)}
                                    tooltipText={`${kpiSubcontracts.fully_paid_count} kontrak lunas`}
                                    percent={kpiSubcontracts.total_contracts > 0 ? (kpiSubcontracts.fully_paid_count / kpiSubcontracts.total_contracts) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-teal-400 to-emerald-500"
                                    labelWidthClass="w-[82px]"
                                />
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                        <Clock className="h-3.5 w-3.5" />
                                    </span>
                                    Sisa Tagihan
                                </div>
                                <p className="font-num mt-3 text-[22px] font-bold tracking-tight whitespace-nowrap text-slate-900">
                                    {formatRp(kpiSubcontracts.remaining_total)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Sisa hutang per akhir periode</p>
                            </div>
                            <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Porsi Nilai"
                                    valueText={`${kpiSubcontracts.remaining_percent}%`}
                                    tooltipText={`Sisa hutang ${kpiSubcontracts.remaining_percent}% dari total kontrak`}
                                    percent={kpiSubcontracts.remaining_percent}
                                    barClassName="bg-gradient-to-r from-rose-400 to-rose-500"
                                    labelWidthClass="w-[74px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Belum Lunas"
                                    valueText={String(kpiSubcontracts.unpaid_count)}
                                    tooltipText={`${kpiSubcontracts.unpaid_count} kontrak belum lunas`}
                                    percent={kpiSubcontracts.total_contracts > 0 ? (kpiSubcontracts.unpaid_count / kpiSubcontracts.total_contracts) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-amber-300 to-amber-500"
                                    labelWidthClass="w-[74px]"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <Briefcase className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Subkontraktor</h3>
                        </div>
                        {report.slices.subcontracts.length === 0 ? (
                            <EmptyTableState message="Tidak ada data subkontraktor" />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3 whitespace-nowrap">Subkontraktor</th>
                                                <th className="px-3 py-3">Lingkup Pekerjaan</th>
                                                <th className="px-3 py-3 whitespace-nowrap">Mulai</th>
                                                <th className="px-3 py-3 whitespace-nowrap">Selesai</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Nilai Kontrak</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Terbayar (Periode)</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Sisa Hutang</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Retensi Ditahan</th>
                                                <th className="px-3 py-3 whitespace-nowrap">Progress</th>
                                                <th className="px-4 py-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('subcontracts', report.slices.subcontracts).map((s) => (
                                                <tr key={s.ref_no} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 font-medium whitespace-nowrap text-slate-900">{s.vendor_name}</td>
                                                    <td className="px-3 py-2.5 text-slate-700">{s.scope_title}</td>
                                                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{s.start_date || '-'}</td>
                                                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{s.end_date || '-'}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap font-semibold text-slate-900">
                                                        {formatRp(s.contract_value)}
                                                    </td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-700">
                                                        {formatRp(s.paid_in_period ?? 0)}
                                                    </td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap font-semibold text-rose-700">
                                                        {formatRp(s.remaining_amount)}
                                                    </td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-600">
                                                        {formatRp(s.retention_amount ?? 0)} ({s.retention_percent ?? 0}%)
                                                    </td>
                                                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                                                        {s.progress_percent}% ({s.terms_paid_count ?? 0}/{s.terms_total_count ?? 0} termin)
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-sky-700">
                                                            {s.status_label || (s.status === 'completed' ? 'Selesai' : 'Aktif')}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={report.slices.subcontracts.length}
                                    page={getPage('subcontracts')}
                                    pageSize={getSize('subcontracts')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, subcontracts: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, subcontracts: sz }))}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== 8. SEWA ALAT TAB (Holsite 3-Col Bento) ===================== */}
            {section === 'equipment' && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                        <Truck className="h-3.5 w-3.5" />
                                    </span>
                                    Total Sewa
                                </div>
                                <p className="font-num mt-3 text-[28px] font-bold text-slate-900">{kpiEquipment.total_rentals}</p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Alat disewa</p>
                            </div>
                            <div className="mt-4">
                                <InteractiveAreaSparkline
                                    data={kpiEquipment.sparkline_rentals}
                                    strokeColor="#0284C7"
                                    heightClass="h-[78px]"
                                    formatValue={(v) => `${v} sewa`}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-4">
                            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-4 shadow-xs">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                        <Wallet className="h-3.5 w-3.5" />
                                    </span>
                                    Total Estimasi
                                </div>
                                <p className="font-num mt-2 text-xl font-bold text-slate-900">{formatRp(kpiEquipment.total_estimate)}</p>
                                <p className="text-[11px] text-slate-400">Estimasi biaya</p>
                            </div>
                            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-4 shadow-xs">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                        <Clock className="h-3.5 w-3.5" />
                                    </span>
                                    Sisa Tagihan
                                </div>
                                <p className="font-num mt-2 text-xl font-bold text-slate-900">{formatRp(kpiEquipment.remaining_total)}</p>
                                <p className="text-[11px] text-slate-400">Tagihan netto – dibayar s.d. akhir periode</p>
                            </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                        <BarChart3 className="h-3.5 w-3.5" />
                                    </span>
                                    Dibayar (Periode)
                                </div>
                                <p className="font-num mt-3 text-[26px] font-bold whitespace-nowrap text-slate-900">
                                    {formatRp(kpiEquipment.paid_in_period)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-400">Cicilan sewa dalam periode</p>
                            </div>
                            <div className="mt-4 space-y-2 border-t border-slate-100/80 pt-3">
                                <InteractiveHorizontalBar
                                    label="Estimasi"
                                    valueText={kpiEquipment.total_estimate > 0 ? formatCompactRp(kpiEquipment.total_estimate) : '0'}
                                    tooltipText={`Estimasi: ${formatRp(kpiEquipment.total_estimate)}`}
                                    percent={kpiEquipment.total_estimate > 0 ? 100 : 0}
                                    barClassName="bg-gradient-to-r from-sky-400 to-cyan-500"
                                    labelWidthClass="w-[62px]"
                                />
                                <InteractiveHorizontalBar
                                    label="Dibayar"
                                    valueText={kpiEquipment.paid_in_period > 0 ? formatCompactRp(kpiEquipment.paid_in_period) : '0'}
                                    tooltipText={`Dibayar: ${formatRp(kpiEquipment.paid_in_period)}`}
                                    percent={kpiEquipment.total_estimate > 0 ? (kpiEquipment.paid_in_period / kpiEquipment.total_estimate) * 100 : 0}
                                    barClassName="bg-gradient-to-r from-emerald-400 to-emerald-500"
                                    labelWidthClass="w-[62px]"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Wrench className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Sewa Alat</h3>
                        </div>
                        {report.slices.equipments.length === 0 ? (
                            <EmptyTableState message="Tidak ada data ditemukan" sub="Belum ada catatan data yang tersedia untuk saat ini." />
                        ) : (
                            <>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Alat</th>
                                                <th className="px-3 py-3">Vendor</th>
                                                <th className="px-3 py-3 text-right">Qty</th>
                                                <th className="px-3 py-3 text-right">Tarif</th>
                                                <th className="px-3 py-3 whitespace-nowrap">Mulai</th>
                                                <th className="px-3 py-3 whitespace-nowrap">Selesai</th>
                                                <th className="px-3 py-3 text-right">Estimasi</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Dibayar (Periode)</th>
                                                <th className="px-3 py-3 text-right whitespace-nowrap">Sisa Tagihan</th>
                                                <th className="px-4 py-3">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {paginate('equipment', report.slices.equipments).map((e) => (
                                                <tr key={e.ref_no} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-2.5 font-medium text-slate-900">{e.equipment_name}</td>
                                                    <td className="px-3 py-2.5 text-slate-600">{e.vendor_name}</td>
                                                    <td className="font-num px-3 py-2.5 text-right">{e.quantity ?? 1}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap">{formatRp(e.unit_rate ?? e.total_cost)}</td>
                                                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{e.start_date || '-'}</td>
                                                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{e.end_date || '-'}</td>
                                                    <td className="font-num px-3 py-2.5 text-right font-semibold whitespace-nowrap">{formatRp(e.total_cost)}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-emerald-700">{formatRp(e.paid_in_period ?? 0)}</td>
                                                    <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-rose-700">{formatRp(e.remaining_amount ?? 0)}</td>
                                                    <td className="px-4 py-2.5">
                                                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-700">
                                                            {e.status_label || e.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                <ReportTablePagination
                                    total={report.slices.equipments.length}
                                    page={getPage('equipment')}
                                    pageSize={getSize('equipment')}
                                    onPageChange={(pg) => setTablePage((prev) => ({ ...prev, equipment: pg }))}
                                    onPageSizeChange={(sz) => setTableSize((prev) => ({ ...prev, equipment: sz }))}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== FULL A4 EXPORT PREVIEW MODAL ===================== */}
            <ProjectReportExportModal
                open={exportOpen}
                projectId={projectId}
                projectCode={projectCode}
                projectName={projectName}
                clientName={clientName}
                section={section}
                report={report}
                onClose={() => setExportOpen(false)}
            />
        </div>
    );
}
