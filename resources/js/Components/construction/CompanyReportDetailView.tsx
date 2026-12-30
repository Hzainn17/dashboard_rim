import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    BarChart3,
    ChevronDown,
    Database,
    Download,
    Filter,
    Search,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { CompanyReportExportModal } from '@/Components/construction/CompanyReportExportModal';
import {
    CompanyReportId,
    CompanyReportsPayload,
    findReportMeta,
} from '@/Components/construction/companyReportsTypes';
import {
    InteractiveAreaSparkline,
    InteractiveHorizontalBar,
    ReportTablePagination,
} from '@/Components/construction/ReportSparklineWidgets';
import { formatCompactRp, formatRp, PROJECT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';

interface CompanyReportDetailViewProps {
    reportId: CompanyReportId;
    payload: CompanyReportsPayload;
    onBack: () => void;
    onApplyFilters: (next: {
        start_date: string;
        end_date: string;
        project_id: string;
        pph_rate: string;
    }) => void;
}

const SELECT_CLASS =
    'h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

function toIsoDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatQty(val: number): string {
    return Number.isInteger(val)
        ? val.toLocaleString('id-ID')
        : val.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

function KpiCard({
    label,
    value,
    sub,
    tone = 'sky',
    badge,
}: {
    label: string;
    value: string;
    sub?: string;
    tone?: 'sky' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';
    badge?: string;
}) {
    const toneClass: Record<typeof tone, string> = {
        sky: 'border-sky-200/75 from-sky-50/90 via-white to-white',
        emerald: 'border-emerald-200/75 from-emerald-50/90 via-white to-white',
        amber: 'border-amber-200/75 from-amber-50/90 via-white to-white',
        rose: 'border-rose-200/75 from-rose-50/90 via-white to-white',
        violet: 'border-violet-200/75 from-violet-50/90 via-white to-white',
        slate: 'border-slate-200/80 from-slate-50 via-white to-white',
    };
    const valClass: Record<typeof tone, string> = {
        sky: 'text-slate-900',
        emerald: 'text-emerald-700',
        amber: 'text-amber-700',
        rose: 'text-rose-700',
        violet: 'text-violet-700',
        slate: 'text-slate-900',
    };

    return (
        <div className={cn('rounded-2xl border bg-gradient-to-b p-5 shadow-xs', toneClass[tone])}>
            <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-semibold text-slate-600">{label}</p>
                {badge && (
                    <span className="rounded-full border border-slate-200/80 bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {badge}
                    </span>
                )}
            </div>
            <p className={cn('font-num mt-2.5 text-[21px] font-bold tracking-tight', valClass[tone])}>
                {value}
            </p>
            {sub && <p className="mt-1 text-[11px] text-slate-400">{sub}</p>}
        </div>
    );
}

function DualBarCashflowChart({
    data,
}: {
    data: Array<{ month_key: string; label: string; short_label?: string; inflow: number; outflow: number; net: number }>;
}) {
    const [hovered, setHovered] = useState<number | null>(null);
    const maxVal = Math.max(1, ...data.flatMap((d) => [d.inflow, d.outflow]));
    const active = hovered !== null ? data[hovered] : null;

    return (
        <div className="relative rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 className="text-sm font-bold text-slate-900">Arus Kas 12 Bulan Terakhir</h3>
                    <p className="text-xs text-slate-500">Arahkan kursor ke batang untuk rincian masuk, keluar, dan selisih.</p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                        Masuk
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-xs bg-rose-400" />
                        Keluar
                    </span>
                </div>
            </div>

            {active && (
                <div className="mb-3 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-900 px-4 py-2 text-[11.5px] text-white shadow-sm">
                    <span className="font-bold text-sky-300">{active.label}</span>
                    <span className="font-num">Masuk: <strong className="text-emerald-300">{formatRp(active.inflow)}</strong></span>
                    <span className="font-num">Keluar: <strong className="text-rose-300">{formatRp(active.outflow)}</strong></span>
                    <span className="font-num">
                        Net: <strong className={active.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{active.net >= 0 ? '+' : ''}{formatRp(active.net)}</strong>
                    </span>
                </div>
            )}

            <div
                className="flex h-[200px] items-end gap-1.5 border-b border-slate-200 px-1 pt-4 sm:gap-2.5"
                onMouseLeave={() => setHovered(null)}
            >
                {data.map((m, idx) => {
                    const inH = m.inflow > 0 ? Math.max(6, Math.round((m.inflow / maxVal) * 165)) : 2;
                    const outH = m.outflow > 0 ? Math.max(6, Math.round((m.outflow / maxVal) * 165)) : 2;
                    const isActive = hovered === idx;
                    return (
                        <div
                            key={m.month_key}
                            onMouseEnter={() => setHovered(idx)}
                            className={cn(
                                'flex flex-1 cursor-pointer flex-col items-center justify-end gap-1 rounded-t-lg px-0.5 pt-2 transition',
                                isActive ? 'bg-slate-100/90' : 'hover:bg-slate-50',
                            )}
                        >
                            <div className="flex w-full items-end justify-center gap-0.5 sm:gap-1">
                                <div
                                    style={{ height: `${inH}px` }}
                                    className="w-2.5 rounded-t-sm bg-emerald-500 transition-all duration-300 sm:w-3.5"
                                />
                                <div
                                    style={{ height: `${outH}px` }}
                                    className="w-2.5 rounded-t-sm bg-rose-400 transition-all duration-300 sm:w-3.5"
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="mt-2 flex gap-1.5 px-1 text-[10px] font-semibold text-slate-400 sm:gap-2.5">
                {data.map((m, idx) => (
                    <span
                        key={m.month_key}
                        className={cn(
                            'flex-1 truncate text-center transition-colors',
                            hovered === idx ? 'font-bold text-slate-900' : 'text-slate-400',
                        )}
                    >
                        {m.short_label || m.label.slice(0, 3)}
                    </span>
                ))}
            </div>
        </div>
    );
}

function EmptyRow({ colSpan, label = 'Tidak ada data untuk filter ini.' }: { colSpan: number; label?: string }) {
    return (
        <tr>
            <td colSpan={colSpan} className="px-5 py-14 text-center">
                <Database className="mx-auto mb-2 h-8 w-8 text-slate-200" />
                <p className="text-xs font-semibold text-slate-500">{label}</p>
            </td>
        </tr>
    );
}

function AgingSummaryBars({
    b0,
    b31,
    b61,
    b90,
    total,
    title,
}: {
    b0: number;
    b31: number;
    b61: number;
    b90: number;
    total: number;
    title: string;
}) {
    const safeTotal = Math.max(1, total);
    return (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
            <h3 className="mb-3 text-sm font-bold text-slate-900">{title}</h3>
            <div className="space-y-3">
                <InteractiveHorizontalBar
                    label="0–30 Hari"
                    valueText={formatRp(b0)}
                    tooltipText={`${Math.round((b0 / safeTotal) * 100)}% dari total`}
                    percent={(b0 / safeTotal) * 100}
                    barClassName="bg-emerald-500"
                />
                <InteractiveHorizontalBar
                    label="31–60 Hari"
                    valueText={formatRp(b31)}
                    tooltipText={`${Math.round((b31 / safeTotal) * 100)}% dari total`}
                    percent={(b31 / safeTotal) * 100}
                    barClassName="bg-amber-400"
                />
                <InteractiveHorizontalBar
                    label="61–90 Hari"
                    valueText={formatRp(b61)}
                    tooltipText={`${Math.round((b61 / safeTotal) * 100)}% dari total`}
                    percent={(b61 / safeTotal) * 100}
                    barClassName="bg-orange-500"
                />
                <InteractiveHorizontalBar
                    label="> 90 Hari"
                    valueText={formatRp(b90)}
                    tooltipText={`${Math.round((b90 / safeTotal) * 100)}% dari total`}
                    percent={(b90 / safeTotal) * 100}
                    barClassName="bg-rose-500"
                />
            </div>
        </div>
    );
}

export function CompanyReportDetailView({
    reportId,
    payload,
    onBack,
    onApplyFilters,
}: CompanyReportDetailViewProps) {
    const meta = findReportMeta(reportId);
    const [startDate, setStartDate] = useState(payload.filters.start_date);
    const [endDate, setEndDate] = useState(payload.filters.end_date);
    const [projectId, setProjectId] = useState(payload.filters.project_id ? String(payload.filters.project_id) : '');
    const [pphRate, setPphRate] = useState(String(payload.filters.pph_rate));
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(20);
    const [exportOpen, setExportOpen] = useState(false);

    useEffect(() => {
        setStartDate(payload.filters.start_date);
        setEndDate(payload.filters.end_date);
        setProjectId(payload.filters.project_id ? String(payload.filters.project_id) : '');
        setPphRate(String(payload.filters.pph_rate));
    }, [payload.filters]);

    useEffect(() => {
        setSearch('');
        setPage(1);
    }, [reportId]);

    const applyQuickPreset = (preset: 'month' | 'quarter' | 'year') => {
        const now = new Date();
        let s = new Date(now.getFullYear(), now.getMonth(), 1);
        let e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        if (preset === 'quarter') {
            const q = Math.floor(now.getMonth() / 3) * 3;
            s = new Date(now.getFullYear(), q, 1);
            e = new Date(now.getFullYear(), q + 3, 0);
        } else if (preset === 'year') {
            s = new Date(now.getFullYear(), 0, 1);
            e = now;
        }
        const sIso = toIsoDate(s);
        const eIso = toIsoDate(e);
        setStartDate(sIso);
        setEndDate(eIso);
        onApplyFilters({ start_date: sIso, end_date: eIso, project_id: projectId, pph_rate: pphRate });
    };

    const handleSubmitFilters = (e: React.FormEvent) => {
        e.preventDefault();
        onApplyFilters({ start_date: startDate, end_date: endDate, project_id: projectId, pph_rate: pphRate });
    };

    const selectedProject = payload.filters.project_id
        ? payload.projects.find((p) => p.id === payload.filters.project_id)
        : null;
    const projectLabel = selectedProject
        ? `${selectedProject.code} · ${selectedProject.name}`
        : 'Semua Proyek';

    const { pnlCompany: pnl, pnlProjects, cashAndBank: cash, balanceSheet: bs, receivablesAndPayables: arAp, purchasesAndEquipment: pur, workforceAndSubcontracts: wf } = payload;

    const totalContractAll = useMemo(() => pnlProjects.reduce((acc, p) => acc + p.contract_value, 0), [pnlProjects]);
    const totalExpenseAll = useMemo(() => pnlProjects.reduce((acc, p) => acc + p.total_expenses, 0), [pnlProjects]);
    const totalMarginAll = useMemo(() => pnlProjects.reduce((acc, p) => acc + p.est_margin, 0), [pnlProjects]);
    const avgMarginPct = pnlProjects.length > 0 ? Math.round((pnlProjects.reduce((a, p) => a + p.margin_pct, 0) / pnlProjects.length) * 10) / 10 : 0;

    const q = search.trim().toLowerCase();
    const slicePage = <T,>(rows: T[]): T[] => {
        const start = (Math.max(1, page) - 1) * pageSize;
        return rows.slice(start, start + pageSize);
    };

    const renderBody = () => {
        switch (reportId) {
            case 'ringkasan-bisnis': {
                const sparkPts = cash.cashflow12m.slice(-6).map((m) => ({
                    label: m.short_label || m.label.slice(0, 3),
                    range: m.label,
                    value: m.net,
                }));
                const revPts = cash.cashflow12m.slice(-6).map((m) => ({
                    label: m.short_label || m.label.slice(0, 3),
                    range: m.label,
                    value: m.inflow,
                }));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Nilai Kontrak" value={formatRp(totalContractAll)} sub={`${pnlProjects.length} proyek`} tone="sky" badge="Portofolio" />
                            <KpiCard label="Pendapatan Periode" value={formatRp(pnl.total_revenue)} sub="Masuk klien + lainnya" tone="emerald" />
                            <KpiCard label="Saldo Kas & Bank" value={formatRp(cash.total_cash)} sub={`Bank ${formatCompactRp(cash.bank_cash)} · Kas ${formatCompactRp(cash.petty_cash)}`} tone="violet" />
                            <KpiCard label="Laba Bersih (Est.)" value={formatRp(pnl.net_profit)} sub={`Setelah PPh ${pnl.pph_rate}%`} tone={pnl.net_profit >= 0 ? 'emerald' : 'rose'} />
                        </div>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <div className="mb-2 flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-slate-900">Tren Pendapatan (6 Bulan)</h3>
                                    <span className="font-num text-xs font-bold text-emerald-700">{formatCompactRp(pnl.total_revenue)}</span>
                                </div>
                                <InteractiveAreaSparkline data={revPts} strokeColor="#10B981" formatValue={formatRp} heightClass="h-[110px]" />
                            </div>
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <div className="mb-2 flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-slate-900">Tren Arus Kas Bersih (6 Bulan)</h3>
                                    <span className="font-num text-xs font-bold text-sky-700">{formatCompactRp(cash.cashflow12m.slice(-6).reduce((a, b) => a + b.net, 0))}</span>
                                </div>
                                <InteractiveAreaSparkline data={sparkPts} strokeColor="#0284C7" formatValue={formatRp} showZeroBaseline heightClass="h-[110px]" />
                            </div>
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Ikhtisar Kinerja Portofolio Proyek</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Proyek</th>
                                            <th className="px-4 py-3 text-center">Progres</th>
                                            <th className="px-4 py-3 text-right">Kontrak</th>
                                            <th className="px-4 py-3 text-right">Realisasi Biaya</th>
                                            <th className="px-4 py-3 text-right">Piutang Klien</th>
                                            <th className="px-5 py-3 text-right">Est. Margin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pnlProjects.length === 0 ? <EmptyRow colSpan={6} /> : pnlProjects.map((p) => (
                                            <tr key={p.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3">
                                                    <Link href={route('construction.projects.show', p.id)} className="font-semibold text-slate-900 hover:text-blue-700 hover:underline">
                                                        {p.code} · {p.name}
                                                    </Link>
                                                    <p className="text-[11px] text-slate-400">{p.client_name}</p>
                                                </td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{p.progress_percent}%</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-700">{formatRp(p.contract_value)}</td>
                                                <td className="font-num px-4 py-3 text-right text-rose-700">{formatRp(p.total_expenses)}</td>
                                                <td className="font-num px-4 py-3 text-right text-amber-700">{formatRp(p.client_receivable)}</td>
                                                <td className="font-num px-5 py-3 text-right">
                                                    <span className={cn('font-bold', p.est_margin < 0 ? 'text-rose-700' : 'text-emerald-700')}>{formatRp(p.est_margin)}</span>
                                                    <span className="ml-1 text-[10.5px] text-slate-400">({p.margin_pct}%)</span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            }

            case 'laba-rugi': {
                const maxCat = Math.max(1, pnl.total_expense);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Pendapatan" value={formatRp(pnl.total_revenue)} sub={`Klien ${formatCompactRp(pnl.client_income)} · Lain ${formatCompactRp(pnl.other_income)}`} tone="emerald" />
                            <KpiCard label="Total Biaya" value={formatRp(pnl.total_expense)} sub={`Laba Kotor ${formatCompactRp(pnl.gross_profit)}`} tone="rose" />
                            <KpiCard label={`Est. PPh 4(2) (${pnl.pph_rate}%)`} value={formatRp(pnl.pph_final_estimate)} sub="Estimasi pajak jasa konstruksi" tone="amber" />
                            <KpiCard label="Laba Bersih" value={formatRp(pnl.net_profit)} sub={`Periode lalu: ${formatCompactRp(pnl.previous.net_profit)}`} tone={pnl.net_profit >= 0 ? 'sky' : 'rose'} />
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <h3 className="mb-4 text-sm font-bold text-slate-900">Komposisi Biaya Periode</h3>
                                <div className="space-y-3">
                                    {pnl.expense_categories.map((cat) => (
                                        <InteractiveHorizontalBar
                                            key={cat.key}
                                            label={cat.label}
                                            valueText={formatCompactRp(cat.amount)}
                                            tooltipText={`${formatRp(cat.amount)} (${Math.round((cat.amount / maxCat) * 100)}%)`}
                                            percent={(cat.amount / maxCat) * 100}
                                            barClassName="bg-[#1D63DC]"
                                            labelWidthClass="w-[105px]"
                                        />
                                    ))}
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:col-span-2">
                                <div className="border-b border-slate-100 px-5 py-4">
                                    <h3 className="text-sm font-bold text-slate-900">Rincian Laba Rugi</h3>
                                </div>
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Kelompok</th>
                                            <th className="px-4 py-3">Pos Akun</th>
                                            <th className="px-5 py-3 text-right">Nominal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        <tr>
                                            <td className="px-5 py-2.5"><span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">Pendapatan</span></td>
                                            <td className="px-4 py-2.5 font-medium text-slate-800">Pembayaran Termin Klien</td>
                                            <td className="font-num px-5 py-2.5 text-right font-semibold text-emerald-700">{formatRp(pnl.client_income)}</td>
                                        </tr>
                                        <tr>
                                            <td className="px-5 py-2.5"><span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">Pendapatan</span></td>
                                            <td className="px-4 py-2.5 font-medium text-slate-800">Pendapatan Lainnya</td>
                                            <td className="font-num px-5 py-2.5 text-right font-semibold text-emerald-700">{formatRp(pnl.other_income)}</td>
                                        </tr>
                                        {pnl.expense_categories.map((cat) => (
                                            <tr key={cat.key}>
                                                <td className="px-5 py-2.5"><span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10.5px] font-bold text-rose-700">Beban</span></td>
                                                <td className="px-4 py-2.5 text-slate-700">{cat.label}</td>
                                                <td className="font-num px-5 py-2.5 text-right text-slate-800">{formatRp(cat.amount)}</td>
                                            </tr>
                                        ))}
                                        <tr>
                                            <td className="px-5 py-2.5"><span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-700">Pajak</span></td>
                                            <td className="px-4 py-2.5 text-slate-700">Estimasi PPh Final 4(2) ({pnl.pph_rate}%)</td>
                                            <td className="font-num px-5 py-2.5 text-right text-amber-700">{formatRp(pnl.pph_final_estimate)}</td>
                                        </tr>
                                        <tr className="bg-slate-50 font-bold">
                                            <td className="px-5 py-3 text-slate-900" colSpan={2}>Laba Bersih Periode</td>
                                            <td className={cn('font-num px-5 py-3 text-right text-sm', pnl.net_profit >= 0 ? 'text-emerald-700' : 'text-rose-700')}>
                                                {formatRp(pnl.net_profit)}
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            }

            case 'laba-rugi-proyek':
            case 'margin-proyek': {
                const rows = pnlProjects.filter((p) => !q || `${p.code} ${p.name} ${p.client_name}`.toLowerCase().includes(q));
                const maxBar = Math.max(1, ...rows.map((p) => Math.max(p.contract_value, p.total_expenses + p.unpaid_payables)));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Nilai Kontrak" value={formatRp(totalContractAll)} sub={`${pnlProjects.length} proyek`} tone="sky" />
                            <KpiCard label="Realisasi Biaya" value={formatRp(totalExpenseAll)} sub="Pengeluaran kas proyek" tone="rose" />
                            <KpiCard label="Proyeksi Margin" value={formatRp(totalMarginAll)} sub="Kontrak − Biaya − Hutang" tone={totalMarginAll >= 0 ? 'emerald' : 'rose'} />
                            <KpiCard label="Rata-Rata Margin" value={`${avgMarginPct}%`} sub="Persentase margin portofolio" tone="amber" />
                        </div>

                        {reportId === 'margin-proyek' && rows.length > 0 && (
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <h3 className="mb-3 text-sm font-bold text-slate-900">Perbandingan Serapan Biaya vs Kontrak</h3>
                                <div className="space-y-3">
                                    {rows.slice(0, 8).map((p) => {
                                        const cost = p.total_expenses + p.unpaid_payables;
                                        return (
                                            <InteractiveHorizontalBar
                                                key={p.id}
                                                label={`${p.code}`}
                                                valueText={`${p.margin_pct}%`}
                                                tooltipText={`${p.name} · Biaya ${formatRp(cost)} / Kontrak ${formatRp(p.contract_value)}`}
                                                percent={(cost / maxBar) * 100}
                                                barClassName={p.margin_pct < 0 ? 'bg-rose-500' : p.margin_pct < 15 ? 'bg-amber-400' : 'bg-emerald-500'}
                                            />
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">{meta.title}</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari proyek atau klien..." className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Proyek</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3 text-center">Progres</th>
                                            <th className="px-4 py-3 text-right">Kontrak</th>
                                            <th className="px-4 py-3 text-right">Termin Masuk</th>
                                            <th className="px-4 py-3 text-right">Biaya</th>
                                            <th className="px-4 py-3 text-right">Hutang</th>
                                            <th className="px-5 py-3 text-right">Est. Margin</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={8} /> : slicePage(rows).map((p) => {
                                            const st = PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                                            return (
                                                <tr key={p.id} className="hover:bg-slate-50/60">
                                                    <td className="px-5 py-3">
                                                        <Link href={route('construction.projects.show', p.id)} className="font-semibold text-slate-900 hover:text-blue-700 hover:underline">{p.code} · {p.name}</Link>
                                                        <p className="text-[11px] text-slate-400">{p.client_name}</p>
                                                    </td>
                                                    <td className="px-4 py-3"><span className={cn('inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold', st.badgeClass)}>{st.label}</span></td>
                                                    <td className="px-4 py-3 text-center font-semibold text-slate-700">{p.progress_percent}%</td>
                                                    <td className="font-num px-4 py-3 text-right text-slate-700">{formatRp(p.contract_value)}</td>
                                                    <td className="font-num px-4 py-3 text-right text-emerald-700">{formatRp(p.client_paid)}</td>
                                                    <td className="font-num px-4 py-3 text-right text-rose-700">{formatRp(p.total_expenses)}</td>
                                                    <td className="font-num px-4 py-3 text-right text-amber-700">{formatRp(p.unpaid_payables)}</td>
                                                    <td className="font-num px-5 py-3 text-right">
                                                        <span className={cn('font-bold', p.est_margin < 0 ? 'text-rose-700' : p.margin_pct < 15 ? 'text-amber-700' : 'text-emerald-700')}>{formatRp(p.est_margin)}</span>
                                                        <span className="ml-1 text-[10.5px] text-slate-400">({p.margin_pct}%)</span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'arus-kas': {
                const totalIn = cash.cashflow12m.reduce((a, b) => a + b.inflow, 0);
                const totalOut = cash.cashflow12m.reduce((a, b) => a + b.outflow, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Kas Masuk (12 Bln)" value={formatRp(totalIn)} tone="emerald" />
                            <KpiCard label="Total Kas Keluar (12 Bln)" value={formatRp(totalOut)} tone="rose" />
                            <KpiCard label="Arus Kas Bersih" value={formatRp(totalIn - totalOut)} tone={totalIn - totalOut >= 0 ? 'sky' : 'rose'} />
                            <KpiCard label="Saldo Kas Saat Ini" value={formatRp(cash.total_cash)} tone="violet" />
                        </div>
                        <DualBarCashflowChart data={cash.cashflow12m} />
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="border-b border-slate-100 px-5 py-4"><h3 className="text-sm font-bold text-slate-900">Rincian Arus Kas Bulanan</h3></div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Bulan</th>
                                            <th className="px-4 py-3 text-right">Kas Masuk</th>
                                            <th className="px-4 py-3 text-right">Kas Keluar</th>
                                            <th className="px-4 py-3 text-right">Arus Kas Bersih</th>
                                            <th className="px-5 py-3 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {cash.cashflow12m.map((m) => (
                                            <tr key={m.month_key} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-semibold text-slate-800">{m.label}</td>
                                                <td className="font-num px-4 py-3 text-right text-emerald-700">{formatRp(m.inflow)}</td>
                                                <td className="font-num px-4 py-3 text-right text-rose-700">{formatRp(m.outflow)}</td>
                                                <td className={cn('font-num px-4 py-3 text-right font-bold', m.net >= 0 ? 'text-emerald-700' : 'text-rose-700')}>
                                                    {m.net >= 0 ? '+' : ''}{formatRp(m.net)}
                                                </td>
                                                <td className="px-5 py-3 text-center">
                                                    <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-semibold', m.net >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700')}>
                                                        {m.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            }

            case 'mutasi-bank': {
                const rows = cash.transactions.filter((t) => !q || `${t.ref_no} ${t.account_name} ${t.project_code} ${t.category_label} ${t.description}`.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Kas & Bank" value={formatRp(cash.total_cash)} tone="sky" />
                            <KpiCard label="Saldo Bank" value={formatRp(cash.bank_cash)} tone="emerald" />
                            <KpiCard label="Kas Kecil / Tunai" value={formatRp(cash.petty_cash)} tone="amber" />
                            <KpiCard label="Mutasi Periode" value={`${cash.transactions.length} Transaksi`} tone="violet" />
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {cash.accounts.map((acc) => (
                                <div key={acc.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="font-mono text-[10.5px] font-bold text-slate-400">{acc.code}</p>
                                            <p className="text-sm font-bold text-slate-900">{acc.name}</p>
                                        </div>
                                        <p className="font-num text-sm font-bold text-slate-900">{formatRp(acc.balance)}</p>
                                    </div>
                                    {acc.allocations.length > 0 && (
                                        <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px]">
                                            {acc.allocations.slice(0, 4).map((al) => (
                                                <div key={al.key} className="flex justify-between gap-2">
                                                    <span className="truncate text-slate-500">{al.code} · {al.label}</span>
                                                    <span className="font-num shrink-0 font-semibold text-slate-700">{formatCompactRp(al.balance)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Jurnal Mutasi Rekening</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari ref, rekening, ket..." className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Rekening</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Kategori</th>
                                            <th className="px-4 py-3">Keterangan</th>
                                            <th className="px-5 py-3 text-right">Nominal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} /> : slicePage(rows).map((t) => (
                                            <tr key={t.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 whitespace-nowrap font-mono text-[11px] font-semibold text-slate-700">{t.ref_no}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{t.date_formatted}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-800">{t.account_name}</td>
                                                <td className="px-4 py-3 whitespace-nowrap"><span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">{t.project_code}</span></td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{t.category_label}</td>
                                                <td className="max-w-[220px] truncate px-4 py-3 text-slate-500">{t.description}</td>
                                                <td className={cn('font-num px-5 py-3 text-right font-bold whitespace-nowrap', t.type === 'expense' ? 'text-rose-600' : t.type === 'income' ? 'text-emerald-700' : 'text-blue-700')}>
                                                    {t.type === 'expense' ? '-' : t.type === 'income' ? '+' : ''}{formatRp(t.amount)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'arus-kas-proyek': {
                const rows = cash.projectCashflows.filter((pc) => !q || `${pc.code} ${pc.name} ${pc.client_name}`.toLowerCase().includes(q));
                const totIn = rows.reduce((a, b) => a + b.inflow, 0);
                const totOut = rows.reduce((a, b) => a + b.outflow, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Masuk Proyek" value={formatRp(totIn)} tone="emerald" />
                            <KpiCard label="Total Keluar Proyek" value={formatRp(totOut)} tone="rose" />
                            <KpiCard label="Net Cashflow Proyek" value={formatRp(totIn - totOut)} tone={totIn - totOut >= 0 ? 'sky' : 'rose'} />
                            <KpiCard label="Alokasi Dana CMPNY" value={formatRp(cash.company_virtual_balance)} tone="violet" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Arus Kas &amp; Saldo Virtual per Proyek</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari proyek..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Proyek</th>
                                            <th className="px-4 py-3 text-right">Kas Masuk</th>
                                            <th className="px-4 py-3 text-right">Kas Keluar</th>
                                            <th className="px-4 py-3 text-right">Net Periode</th>
                                            <th className="px-5 py-3 text-right">Saldo Virtual</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={5} /> : slicePage(rows).map((pc) => (
                                            <tr key={pc.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3">
                                                    <Link href={`${route('construction.projects.show', pc.id)}?tab=finance`} className="font-semibold text-slate-900 hover:text-blue-700 hover:underline">{pc.code} · {pc.name}</Link>
                                                    <p className="text-[11px] text-slate-400">{pc.client_name}</p>
                                                </td>
                                                <td className="font-num px-4 py-3 text-right text-emerald-700">{formatRp(pc.inflow)}</td>
                                                <td className="font-num px-4 py-3 text-right text-rose-700">{formatRp(pc.outflow)}</td>
                                                <td className={cn('font-num px-4 py-3 text-right font-bold', pc.net >= 0 ? 'text-emerald-700' : 'text-rose-700')}>{pc.net >= 0 ? '+' : ''}{formatRp(pc.net)}</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">{formatRp(pc.virtual_balance)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'neraca': {
                const maxSide = Math.max(1, bs.assets.total_assets, bs.liabilities.total_liabilities + Math.max(0, bs.equity.net_equity));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Aset" value={formatRp(bs.assets.total_assets)} sub="Kas + Piutang + Stok + Kasbon" tone="sky" />
                            <KpiCard label="Total Kewajiban" value={formatRp(bs.liabilities.total_liabilities)} sub="Hutang + Retensi Subkon" tone="rose" />
                            <KpiCard label="Ekuitas Bersih" value={formatRp(bs.equity.net_equity)} sub="Total Aset − Kewajiban" tone={bs.equity.net_equity >= 0 ? 'emerald' : 'rose'} />
                            <KpiCard label="Retensi Klien (Info)" value={formatRp(bs.equity.client_retention_held)} sub="Dana ditahan masa pemeliharaan" tone="amber" />
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                                <div className="border-b border-slate-100 bg-sky-50/60 px-5 py-4">
                                    <h3 className="text-sm font-bold text-slate-900">Aset (Aktiva)</h3>
                                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                                        <div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.round((bs.assets.total_assets / maxSide) * 100)}%` }} />
                                    </div>
                                </div>
                                <table className="w-full text-xs">
                                    <tbody className="divide-y divide-slate-100">
                                        <tr><td className="px-5 py-3 text-slate-700">Saldo Bank</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.assets.bank_cash)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Kas Kecil / Tunai</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.assets.petty_cash)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Piutang Klien (Sisa Kontrak)</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.assets.client_receivables)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Piutang Lainnya</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.assets.other_receivables)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Kasbon Pekerja Aktif</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.assets.worker_advances)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Persediaan Stok Material Aktual</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.assets.inventory_value)}</td></tr>
                                        <tr className="bg-sky-50/70 font-bold text-slate-900">
                                            <td className="px-5 py-3">Total Aset</td>
                                            <td className="font-num px-5 py-3 text-right text-sm">{formatRp(bs.assets.total_assets)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                                <div className="border-b border-slate-100 bg-rose-50/60 px-5 py-4">
                                    <h3 className="text-sm font-bold text-slate-900">Kewajiban &amp; Ekuitas (Pasiva)</h3>
                                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                                        <div className="h-full rounded-full bg-rose-400" style={{ width: `${Math.round((bs.liabilities.total_liabilities / maxSide) * 100)}%` }} />
                                    </div>
                                </div>
                                <table className="w-full text-xs">
                                    <tbody className="divide-y divide-slate-100">
                                        <tr><td className="px-5 py-3 text-slate-700">Hutang Supplier Material</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.liabilities.supplier_payables)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Hutang Subkontraktor (SPK)</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.liabilities.subcontract_payables)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Hutang Sewa Alat</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.liabilities.equipment_payables)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Hutang Lainnya</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.liabilities.other_payables)}</td></tr>
                                        <tr><td className="px-5 py-3 text-slate-700">Retensi Subkontraktor Ditahan</td><td className="font-num px-5 py-3 text-right font-semibold">{formatRp(bs.liabilities.subcontract_retention)}</td></tr>
                                        <tr className="bg-emerald-50/70 font-bold text-emerald-800">
                                            <td className="px-5 py-3">Ekuitas Bersih (Aset − Kewajiban)</td>
                                            <td className="font-num px-5 py-3 text-right">{formatRp(bs.equity.net_equity)}</td>
                                        </tr>
                                        <tr className="bg-slate-50 font-bold text-slate-900">
                                            <td className="px-5 py-3">Total Kewajiban + Ekuitas</td>
                                            <td className="font-num px-5 py-3 text-right text-sm">{formatRp(bs.liabilities.total_liabilities + bs.equity.net_equity)}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                );
            }

            case 'pembayaran-klien': {
                const rows = arAp.clientPayments.filter((cp) => !q || `${cp.ref_no} ${cp.project_code} ${cp.project_name} ${cp.client_name} ${cp.term_name}`.toLowerCase().includes(q));
                const totalIn = rows.reduce((a, b) => a + b.amount, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Pembayaran Masuk" value={formatRp(totalIn)} tone="emerald" />
                            <KpiCard label="Jumlah Kwitansi" value={`${rows.length} Kwitansi`} tone="sky" />
                            <KpiCard label="Total Piutang Klien" value={formatRp(arAp.receivableAging.total_receivable)} tone="amber" />
                            <KpiCard label="Retensi Klien" value={formatRp(arAp.retentions.total_client_retention)} tone="violet" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Riwayat Pembayaran Termin Klien</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari kwitansi, klien..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">No. Kwitansi</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Klien</th>
                                            <th className="px-4 py-3">Termin</th>
                                            <th className="px-4 py-3">Rekening</th>
                                            <th className="px-5 py-3 text-right">Nominal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} /> : slicePage(rows).map((cp) => (
                                            <tr key={cp.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{cp.ref_no}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{cp.payment_date_formatted}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-800">{cp.project_code} · {cp.project_name}</td>
                                                <td className="px-4 py-3 text-slate-700">{cp.client_name}</td>
                                                <td className="px-4 py-3 text-slate-600">{cp.term_name}</td>
                                                <td className="px-4 py-3 text-slate-600">{cp.account_name}</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-emerald-700">{formatRp(cp.amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'aging-piutang': {
                const ag = arAp.receivableAging;
                const rows = ag.items.filter((it) => !q || `${it.project_code} ${it.project_name} ${it.client_name} ${it.term_name}`.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="0–30 Hari" value={formatRp(ag.current_0_30)} tone="emerald" />
                            <KpiCard label="31–60 Hari" value={formatRp(ag.days_31_60)} tone="amber" />
                            <KpiCard label="61–90 Hari" value={formatRp(ag.days_61_90)} tone="amber" />
                            <KpiCard label="> 90 Hari" value={formatRp(ag.over_90)} tone="rose" />
                        </div>
                        <AgingSummaryBars b0={ag.current_0_30} b31={ag.days_31_60} b61={ag.days_61_90} b90={ag.over_90} total={ag.total_receivable} title="Distribusi Umur Piutang Klien" />
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Rincian Termin Belum Lunas ({rows.length})</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari proyek atau klien..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Proyek</th>
                                            <th className="px-4 py-3">Klien</th>
                                            <th className="px-4 py-3">Termin</th>
                                            <th className="px-4 py-3">Target</th>
                                            <th className="px-4 py-3 text-center">Umur</th>
                                            <th className="px-4 py-3 text-right">Nilai</th>
                                            <th className="px-5 py-3 text-right">Sisa Piutang</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} label="Tidak ada piutang tertagih." /> : slicePage(rows).map((it, idx) => (
                                            <tr key={`${it.project_id}-${idx}`} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-semibold text-slate-900">{it.project_code} · {it.project_name}</td>
                                                <td className="px-4 py-3 text-slate-700">{it.client_name}</td>
                                                <td className="px-4 py-3 text-slate-600">{it.term_name}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                                    {it.target_date_formatted}
                                                    {it.is_overdue && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600"><AlertTriangle className="h-2.5 w-2.5" />Lewat</span>}
                                                </td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{it.age_days} hr</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">{formatRp(it.amount)}</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-amber-700">{formatRp(it.remaining_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'retensi': {
                const rt = arAp.retentions;
                const combined = [
                    ...rt.client_retentions.map((r) => ({ ...r, kind: 'Klien' as const, subLabel: r.name })),
                    ...rt.subcontract_retentions.map((r) => ({ ...r, kind: 'Subkon' as const, subLabel: `${r.project_code} · ${r.name}` })),
                ].filter((r) => !q || `${r.code} ${r.name} ${r.party_name} ${r.kind}`.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Retensi Klien" value={formatRp(rt.total_client_retention)} sub={`${rt.client_retentions.length} proyek`} tone="sky" />
                            <KpiCard label="Total Retensi Subkon" value={formatRp(rt.total_subcontract_retention)} sub={`${rt.subcontract_retentions.length} SPK`} tone="violet" />
                            <KpiCard label="Selisih Retensi" value={formatRp(rt.total_client_retention - rt.total_subcontract_retention)} sub="Klien − Subkon" tone="emerald" />
                            <KpiCard label="Total Kontrak Beretensi" value={`${combined.length} Kontrak`} tone="amber" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Daftar Retensi Klien &amp; Subkontraktor</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari kode, pihak..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Jenis</th>
                                            <th className="px-4 py-3">Kode</th>
                                            <th className="px-4 py-3">Nama / Lingkup</th>
                                            <th className="px-4 py-3">Pihak</th>
                                            <th className="px-4 py-3 text-right">Kontrak</th>
                                            <th className="px-4 py-3 text-center">Retensi</th>
                                            <th className="px-5 py-3 text-right">Nilai Retensi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {combined.length === 0 ? <EmptyRow colSpan={7} label="Belum ada kontrak dengan retensi." /> : slicePage(combined).map((r, i) => (
                                            <tr key={`${r.kind}-${r.id}-${i}`} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3"><span className={cn('rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', r.kind === 'Klien' ? 'bg-sky-50 text-sky-700' : 'bg-violet-50 text-violet-700')}>{r.kind}</span></td>
                                                <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700">{r.code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-800">{r.subLabel}</td>
                                                <td className="px-4 py-3 text-slate-700">{r.party_name}</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">{formatRp(r.contract_value)}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{r.retention_percent}%</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">{formatRp(r.retention_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={combined.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'aging-hutang': {
                const ag = arAp.payableAging;
                const rows = arAp.unpaidPayables.filter((d) => !q || `${d.ref_no} ${d.project_code} ${d.counterparty_name} ${d.category}`.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="0–30 Hari" value={formatRp(ag.current_0_30)} tone="emerald" />
                            <KpiCard label="31–60 Hari" value={formatRp(ag.days_31_60)} tone="amber" />
                            <KpiCard label="61–90 Hari" value={formatRp(ag.days_61_90)} tone="amber" />
                            <KpiCard label="> 90 Hari" value={formatRp(ag.over_90)} tone="rose" />
                        </div>
                        <AgingSummaryBars b0={ag.current_0_30} b31={ag.days_31_60} b61={ag.days_61_90} b90={ag.over_90} total={ag.total_unpaid} title="Distribusi Umur Hutang Usaha" />
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Rincian Hutang Belum Lunas ({rows.length})</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari ref, supplier..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Pihak</th>
                                            <th className="px-4 py-3">Kategori</th>
                                            <th className="px-4 py-3">Jatuh Tempo</th>
                                            <th className="px-4 py-3 text-center">Umur</th>
                                            <th className="px-5 py-3 text-right">Sisa Hutang</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} label="Tidak ada hutang berjalan." /> : slicePage(rows).map((d) => (
                                            <tr key={d.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{d.ref_no}</td>
                                                <td className="px-4 py-3 text-slate-700">{d.project_code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{d.counterparty_name}</td>
                                                <td className="px-4 py-3 uppercase text-[10.5px] font-semibold text-slate-500">{d.category}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                                    {d.due_date_formatted}
                                                    {d.is_overdue && <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-md bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-600">Lewat</span>}
                                                </td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">{d.age_days} hr</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-rose-700">{formatRp(d.remaining_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'laporan-pembelian': {
                const rows = pur.purchasesList.filter((p) => !q || `${p.ref_no} ${p.project_code} ${p.supplier_name} ${p.invoice_number}`.toLowerCase().includes(q));
                const maxCat = Math.max(1, ...pur.purchasesByCategory.map((c) => c.total));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Belanja Material" value={formatRp(pur.total_purchases)} tone="amber" />
                            <KpiCard label="Jumlah Nota" value={`${pur.purchases_count} Nota`} tone="sky" />
                            <KpiCard label="Supplier Aktif" value={`${pur.topSuppliers.length} Supplier`} tone="emerald" />
                            <KpiCard label="Kategori Material" value={`${pur.purchasesByCategory.length} Kategori`} tone="violet" />
                        </div>

                        {pur.purchasesByCategory.length > 0 && (
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <h3 className="mb-3 text-sm font-bold text-slate-900">Belanja per Kategori Material</h3>
                                <div className="space-y-2.5">
                                    {pur.purchasesByCategory.slice(0, 6).map((c) => (
                                        <InteractiveHorizontalBar key={c.category} label={c.category} valueText={formatRp(c.total)} tooltipText={`${c.items_count} item`} percent={(c.total / maxCat) * 100} barClassName="bg-amber-500" labelWidthClass="w-[120px]" />
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Daftar Transaksi Pembelian ({rows.length})</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari ref, supplier, nota..." className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Supplier</th>
                                            <th className="px-4 py-3">No. Nota</th>
                                            <th className="px-4 py-3 text-center">Metode</th>
                                            <th className="px-5 py-3 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} /> : slicePage(rows).map((p) => (
                                            <tr key={p.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{p.ref_no}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{p.purchase_date_formatted}</td>
                                                <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-700">{p.project_code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{p.supplier_name}</td>
                                                <td className="px-4 py-3 text-slate-500">{p.invoice_number}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', p.payment_type === 'cash' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700')}>{p.payment_type}</span>
                                                </td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">{formatRp(p.total_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'laporan-supplier': {
                const rows = pur.topSuppliers.filter((s) => !q || s.supplier_name.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Supplier" value={`${pur.topSuppliers.length}`} tone="sky" />
                            <KpiCard label="Total Belanja" value={formatRp(pur.total_purchases)} tone="emerald" />
                            <KpiCard label="Total Nota" value={`${pur.purchases_count}`} tone="amber" />
                            <KpiCard label="Hutang Supplier" value={formatRp(bs.liabilities.supplier_payables)} tone="rose" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Peringkat &amp; Transaksi Supplier</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama supplier..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Supplier</th>
                                            <th className="px-4 py-3 text-center">Jumlah Nota</th>
                                            <th className="px-4 py-3 text-center">Nota Kredit</th>
                                            <th className="px-4 py-3 text-right">Total Belanja</th>
                                            <th className="px-5 py-3 text-right">Sisa Hutang</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={5} /> : slicePage(rows).map((s) => (
                                            <tr key={s.supplier_name} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-semibold text-slate-900">{s.supplier_name}</td>
                                                <td className="px-4 py-3 text-center text-slate-700">{s.invoices_count}</td>
                                                <td className="px-4 py-3 text-center text-amber-700">{s.credit_count}</td>
                                                <td className="font-num px-4 py-3 text-right font-semibold text-slate-900">{formatRp(s.total)}</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-rose-600">{formatRp(s.unpaid_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'sewa-alat': {
                const rows = pur.equipmentRentals.filter((r) => !q || `${r.ref_no} ${r.equipment_name} ${r.project_code} ${r.vendor_name}`.toLowerCase().includes(q));
                const activeCount = pur.equipmentRentals.filter((r) => r.status === 'active').length;
                const totCost = pur.equipmentRentals.reduce((a, b) => a + b.total_cost, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Rental" value={`${pur.equipmentRentals.length} Kontrak`} tone="sky" />
                            <KpiCard label="Masih Aktif" value={`${activeCount} Alat`} tone="amber" />
                            <KpiCard label="Total Biaya Sewa" value={formatRp(totCost)} tone="emerald" />
                            <KpiCard label="Hutang Sewa Alat" value={formatRp(bs.liabilities.equipment_payables)} tone="rose" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Daftar Sewa Alat Proyek</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari alat, vendor, ref..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-4 py-3">Nama Alat</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Vendor</th>
                                            <th className="px-4 py-3">Periode</th>
                                            <th className="px-4 py-3 text-center">Status</th>
                                            <th className="px-5 py-3 text-right">Biaya</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} /> : slicePage(rows).map((r) => (
                                            <tr key={r.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{r.ref_no}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{r.equipment_name}</td>
                                                <td className="px-4 py-3 font-mono text-[11px] text-slate-700">{r.project_code}</td>
                                                <td className="px-4 py-3 text-slate-600">{r.vendor_name}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{r.start_date_formatted} – {r.end_date_formatted}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-semibold', r.status === 'active' ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700')}>
                                                        {r.status === 'active' ? 'Aktif' : 'Kembali'}
                                                    </span>
                                                </td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">{formatRp(r.total_cost)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'stok-opname': {
                const st = pur.stockSummary;
                const rows = st.stocks.filter((s) => !q || `${s.material_name} ${s.location_code} ${s.location_name} ${s.category}`.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total SKU Tercatat" value={`${st.total_sku} SKU`} tone="sky" />
                            <KpiCard label="Estimasi Nilai Stok" value={formatRp(st.total_estimated_value)} tone="emerald" />
                            <KpiCard label="Total Stok Opname" value={`${st.opname_count} Kali`} tone="violet" />
                            <KpiCard label="Total Transfer Stok" value={`${st.transfer_count} Kali`} tone="amber" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Stok Aktual &amp; Selisih Opname Lintas Lokasi</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari material, lokasi..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Material</th>
                                            <th className="px-4 py-3">Lokasi</th>
                                            <th className="px-4 py-3">Kategori</th>
                                            <th className="px-4 py-3 text-right">Masuk (Beli)</th>
                                            <th className="px-4 py-3 text-right">Selisih Opname</th>
                                            <th className="px-4 py-3 text-right">Stok Aktual</th>
                                            <th className="px-5 py-3 text-right">Est. Nilai</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} /> : slicePage(rows).map((s) => (
                                            <tr key={s.key} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-semibold text-slate-900">{s.material_name}</td>
                                                <td className="px-4 py-3"><span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700">{s.location_code}</span></td>
                                                <td className="px-4 py-3 text-slate-600">{s.category}</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">{formatQty(s.purchased_qty)} {s.unit}</td>
                                                <td className={cn('font-num px-4 py-3 text-right font-semibold', s.opname_delta_qty > 0 ? 'text-emerald-700' : s.opname_delta_qty < 0 ? 'text-rose-600' : 'text-slate-400')}>
                                                    {s.opname_delta_qty > 0 ? '+' : ''}{formatQty(s.opname_delta_qty)} {s.unit}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">{formatQty(s.current_qty)} {s.unit}</td>
                                                <td className="font-num px-5 py-3 text-right font-semibold text-slate-800">{formatRp(s.estimated_value)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'laporan-absensi': {
                const att = wf.attendanceSummary;
                const rows = att.by_worker.filter((w) => !q || `${w.worker_code} ${w.worker_name} ${w.role_type} ${w.project_codes}`.toLowerCase().includes(q));
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Hadir Penuh" value={`${att.present_count} Hari`} tone="emerald" />
                            <KpiCard label="Setengah Hari" value={`${att.half_day_count} Hari`} tone="amber" />
                            <KpiCard label="Total Lembur" value={`${att.total_overtime_hours} Jam`} tone="sky" />
                            <KpiCard label="Est. Upah Absensi" value={formatRp(att.total_wage)} tone="violet" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Rekap Kehadiran Pekerja</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari nama, kode, peran..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Kode</th>
                                            <th className="px-4 py-3">Nama Pekerja</th>
                                            <th className="px-4 py-3">Peran</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3 text-center">Hadir</th>
                                            <th className="px-4 py-3 text-center">1/2 Hari</th>
                                            <th className="px-4 py-3 text-center">Lembur</th>
                                            <th className="px-5 py-3 text-right">Est. Upah</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={8} /> : slicePage(rows).map((w) => (
                                            <tr key={w.worker_id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{w.worker_code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{w.worker_name}</td>
                                                <td className="px-4 py-3 capitalize text-slate-600">{w.role_type}</td>
                                                <td className="px-4 py-3 font-mono text-[11px] text-slate-600">{w.project_codes}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-emerald-700">{w.days_present}</td>
                                                <td className="px-4 py-3 text-center text-amber-700">{w.half_days}</td>
                                                <td className="px-4 py-3 text-center text-sky-700">{w.overtime_hours} j</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">{formatRp(w.total_wage)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'laporan-payroll': {
                const rows = wf.payrollRuns.filter((p) => !q || `${p.ref_no} ${p.project_code} ${p.project_name} ${p.period_label}`.toLowerCase().includes(q));
                const gross = wf.payrollRuns.reduce((a, b) => a + b.gross_total, 0);
                const kasbonCut = wf.payrollRuns.reduce((a, b) => a + b.kasbon_deduction_total, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Jumlah Payroll" value={`${wf.payrollRuns.length} Run`} tone="sky" />
                            <KpiCard label="Total Upah Bruto" value={formatRp(gross)} tone="violet" />
                            <KpiCard label="Potongan Kasbon" value={formatRp(kasbonCut)} tone="amber" />
                            <KpiCard label="Total Netto Dibayar" value={formatRp(wf.total_payroll_net)} tone="emerald" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Riwayat Pencairan Upah (Payroll)</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari ref, proyek..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-4 py-3">Tgl Bayar</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Periode</th>
                                            <th className="px-4 py-3 text-right">Bruto</th>
                                            <th className="px-4 py-3 text-right">Pot. Kasbon</th>
                                            <th className="px-5 py-3 text-right">Netto</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={7} /> : slicePage(rows).map((p) => (
                                            <tr key={p.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{p.ref_no}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{p.payment_date_formatted}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-800">{p.project_code} · {p.project_name}</td>
                                                <td className="px-4 py-3 text-slate-600">{p.period_label}</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-700">{formatRp(p.gross_total)}</td>
                                                <td className="font-num px-4 py-3 text-right text-amber-700">{formatRp(p.kasbon_deduction_total)}</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-emerald-700">{formatRp(p.net_paid_total)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'laporan-kasbon': {
                const rows = wf.allAdvances.filter((a) => !q || `${a.ref_no} ${a.worker_name} ${a.project_code}`.toLowerCase().includes(q));
                const totalIssued = wf.allAdvances.reduce((a, b) => a + b.amount, 0);
                const totalRepaid = wf.allAdvances.reduce((a, b) => a + b.repaid_amount, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Kasbon Aktif" value={`${wf.openAdvances.length} Transaksi`} tone="amber" />
                            <KpiCard label="Total Dicairkan" value={formatRp(totalIssued)} tone="sky" />
                            <KpiCard label="Sudah Kembali" value={formatRp(totalRepaid)} tone="emerald" />
                            <KpiCard label="Sisa Belum Lunas" value={formatRp(wf.total_open_advances)} tone="rose" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Daftar Kasbon Pekerja</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari pekerja, ref..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Ref</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Pekerja</th>
                                            <th className="px-4 py-3 text-right">Jumlah</th>
                                            <th className="px-4 py-3 text-right">Terbayar</th>
                                            <th className="px-4 py-3 text-right">Sisa</th>
                                            <th className="px-5 py-3 text-center">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={8} /> : slicePage(rows).map((a) => (
                                            <tr key={a.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{a.ref_no}</td>
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-600">{a.advance_date_formatted}</td>
                                                <td className="px-4 py-3 font-mono text-[11px] text-slate-700">{a.project_code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{a.worker_name}</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-700">{formatRp(a.amount)}</td>
                                                <td className="font-num px-4 py-3 text-right text-emerald-700">{formatRp(a.repaid_amount)}</td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-rose-600">{formatRp(a.remaining_amount)}</td>
                                                <td className="px-5 py-3 text-center">
                                                    <span className={cn('rounded-full px-2 py-0.5 text-[10.5px] font-semibold', a.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : a.status === 'partial' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700')}>
                                                        {a.status === 'paid' ? 'Lunas' : a.status === 'partial' ? 'Sebagian' : 'Aktif'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }

            case 'subkontraktor': {
                const rows = wf.subcontracts.filter((s) => !q || `${s.ref_no} ${s.vendor_name} ${s.scope_title} ${s.project_code}`.toLowerCase().includes(q));
                const totVal = wf.subcontracts.reduce((a, b) => a + b.contract_value, 0);
                const totPaid = wf.subcontracts.reduce((a, b) => a + b.paid_total, 0);
                const totRem = wf.subcontracts.reduce((a, b) => a + b.remaining_amount, 0);
                return (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <KpiCard label="Total Kontrak SPK" value={`${wf.subcontracts.length} SPK`} tone="sky" />
                            <KpiCard label="Nilai Kontrak" value={formatRp(totVal)} tone="violet" />
                            <KpiCard label="Sudah Dibayar" value={formatRp(totPaid)} tone="emerald" />
                            <KpiCard label="Sisa Kewajiban" value={formatRp(totRem)} tone="rose" />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                <h3 className="text-sm font-bold text-slate-900">Daftar Kontrak Subkontraktor (SPK)</h3>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari SPK, vendor, proyek..." className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-500 focus:bg-white" />
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">No. SPK</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Subkontraktor</th>
                                            <th className="px-4 py-3">Lingkup</th>
                                            <th className="px-4 py-3 text-center">Progres</th>
                                            <th className="px-4 py-3 text-right">Kontrak</th>
                                            <th className="px-4 py-3 text-right">Terbayar</th>
                                            <th className="px-5 py-3 text-right">Sisa</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {rows.length === 0 ? <EmptyRow colSpan={8} /> : slicePage(rows).map((s) => (
                                            <tr key={s.id} className="hover:bg-slate-50/60">
                                                <td className="px-5 py-3 font-mono text-[11px] font-semibold text-slate-700">{s.ref_no}</td>
                                                <td className="px-4 py-3 font-mono text-[11px] text-slate-700">{s.project_code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{s.vendor_name}</td>
                                                <td className="max-w-[200px] truncate px-4 py-3 text-slate-600">{s.scope_title}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-sky-700">{s.progress_percent}%</td>
                                                <td className="font-num px-4 py-3 text-right text-slate-700">{formatRp(s.contract_value)}</td>
                                                <td className="font-num px-4 py-3 text-right text-emerald-700">{formatRp(s.paid_total)}</td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-rose-600">{formatRp(s.remaining_amount)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <ReportTablePagination total={rows.length} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={setPageSize} />
                        </div>
                    </div>
                );
            }
        }
    };

    return (
        <div className="space-y-5">
            {/* Top Bar */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                    <button
                        type="button"
                        onClick={onBack}
                        aria-label="Kembali ke Katalog Laporan"
                        className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div>
                        <div className="mb-0.5 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                            <BarChart3 className="h-3.5 w-3.5 text-blue-600" />
                            <span>Laporan &amp; Analisis</span>
                            <span>/</span>
                            <span className="text-slate-700">{projectLabel}</span>
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{meta.title}</h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">{meta.description}</p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => setExportOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                >
                    <Download className="h-3.5 w-3.5" />
                    Ekspor PDF / CSV
                </button>
            </div>

            {/* Global Filter Bar */}
            <form
                onSubmit={handleSubmitFilters}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs"
            >
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-[8px] border border-slate-200 bg-slate-100/80 p-0.5 text-[11px] font-semibold">
                        <button type="button" onClick={() => applyQuickPreset('month')} className="rounded-[6px] px-2.5 py-1 text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-2xs">Bulan Ini</button>
                        <button type="button" onClick={() => applyQuickPreset('quarter')} className="rounded-[6px] px-2.5 py-1 text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-2xs">Kuartal</button>
                        <button type="button" onClick={() => applyQuickPreset('year')} className="rounded-[6px] px-2.5 py-1 text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-2xs">Tahun Ini</button>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <ConstructionDatePicker compact value={startDate} onChange={setStartDate} ariaLabel="Tanggal mulai" className="h-9 rounded-[8px] border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700" />
                        <span className="text-xs text-slate-400">s/d</span>
                        <ConstructionDatePicker compact value={endDate} onChange={setEndDate} ariaLabel="Tanggal akhir" className="h-9 rounded-[8px] border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700" />
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                        <select
                            value={projectId}
                            onChange={(e) => setProjectId(e.target.value)}
                            aria-label="Filter proyek"
                            className={cn(SELECT_CLASS, 'max-w-[220px]')}
                        >
                            <option value="">Semua Proyek</option>
                            {payload.projects.map((p) => (
                                <option key={p.id} value={String(p.id)}>
                                    {p.code} · {p.name}
                                </option>
                            ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    </div>

                    {meta.showPphFilter && (
                        <div className="relative">
                            <select
                                value={pphRate}
                                onChange={(e) => setPphRate(e.target.value)}
                                aria-label="Tarif PPh 4(2)"
                                className={SELECT_CLASS}
                            >
                                <option value="0">PPh 4(2) 0%</option>
                                <option value="1.75">PPh 4(2) 1.75%</option>
                                <option value="2">PPh 4(2) 2.00%</option>
                                <option value="2.65">PPh 4(2) 2.65%</option>
                                <option value="3">PPh 4(2) 3.00%</option>
                                <option value="4">PPh 4(2) 4.00%</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        </div>
                    )}

                    <button
                        type="submit"
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[#12203B] px-3.5 text-xs font-semibold text-white transition hover:bg-[#1B3158]"
                    >
                        <Filter className="h-3.5 w-3.5" />
                        Terapkan
                    </button>
                </div>
            </form>

            {renderBody()}

            <CompanyReportExportModal
                open={exportOpen}
                reportId={reportId}
                startDate={payload.filters.start_date}
                endDate={payload.filters.end_date}
                projectId={payload.filters.project_id}
                projectLabel={projectLabel}
                pphRate={payload.filters.pph_rate}
                onClose={() => setExportOpen(false)}
            />
        </div>
    );
}
