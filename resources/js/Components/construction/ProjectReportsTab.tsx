import * as React from 'react';
import { useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Download,
    MessageCircle,
    X,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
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

interface ProjectReportsTabProps {
    projectId: number;
    projectCode: string;
    projectName: string;
    report: ProjectReportData;
}

const SECTION_TABS: Array<{ id: ReportSection; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'pnl', label: 'Laba Rugi' },
    { id: 'purchases', label: 'Pembelian' },
    { id: 'attendance', label: 'Absensi' },
    { id: 'payroll', label: 'Payroll' },
    { id: 'payments', label: 'Pembayaran' },
    { id: 'subcontracts', label: 'Subkon' },
    { id: 'equipment', label: 'Sewa Alat' },
];

export function ProjectReportsTab({
    projectId,
    projectCode,
    projectName,
    report,
}: ProjectReportsTabProps) {
    const [section, setSection] = useState<ReportSection>('overview');
    const [dateFrom, setDateFrom] = useState(report.date_from);
    const [dateTo, setDateTo] = useState(report.date_to);
    const [pphRate, setPphRate] = useState(String(report.pph_rate));

    // Holsite Export Modal state
    const [exportOpen, setExportOpen] = useState(false);
    const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('pdf');
    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
    const [paper, setPaper] = useState<'a4' | 'letter'>('a4');
    const [fileName, setFileName] = useState(`Laporan-${projectCode}-overview`);
    const [zoom, setZoom] = useState(100);

    const applyFilter = (from = dateFrom, to = dateTo, rate = pphRate) => {
        router.get(
            route('construction.projects.show', projectId),
            { tab: 'reports', report_from: from, report_to: to, pph_rate: rate },
            { preserveScroll: true, preserveState: true },
        );
    };

    const buildExportUrl = () => {
        const routeName =
            exportFormat === 'pdf'
                ? 'construction.projects.reports.pdf'
                : 'construction.projects.reports.csv';
        return route(routeName, {
            project: projectId,
            section,
            from: report.date_from,
            to: report.date_to,
            pph_rate: report.pph_rate,
            orientation,
            paper,
            filename: fileName,
        });
    };

    const openExport = () => {
        setFileName(`Laporan-${projectCode}-${section}-${report.date_to}`);
        setExportOpen(true);
    };

    const shareViaWhatsApp = () => {
        const text = [
            `*Laporan Proyek ${projectCode} — ${projectName}*`,
            `Periode: ${report.date_from} s/d ${report.date_to}`,
            `Pendapatan: ${formatRp(report.current.total_revenue)}`,
            `Total Biaya (incl. PPh 4(2) ${report.pph_rate}%): ${formatRp(report.current.total_expenses)}`,
            `Laba/Rugi Bersih: ${formatRp(report.current.net_profit)} (${report.margin_percent}%)`,
            `Hutang Outstanding: ${formatRp(report.outstanding_liabilities.total)}`,
        ].join('\n');
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
    };

    const maxSpark = Math.max(
        1,
        ...report.sparklines.map((s) => Math.max(Math.abs(s.revenue), Math.abs(s.expenses), Math.abs(s.net_profit))),
    );

    const deltaBadge = (val: number | null | undefined) => {
        if (val === null || val === undefined) {
            return <span className="text-[10.5px] font-semibold text-slate-400">Baru</span>;
        }
        return (
            <span
                className={cn(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                    val > 0
                        ? 'bg-emerald-50 text-emerald-700'
                        : val < 0
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-500',
                )}
            >
                {val > 0 ? `+${val}%` : `${val}%`}
            </span>
        );
    };

    return (
        <div className="space-y-4">
            {/* 8 Sub-Tabs + Date Range + PPh 4(2) + Ekspor CTA */}
            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1">
                        {SECTION_TABS.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setSection(t.id)}
                                className={cn(
                                    'rounded-full px-3 py-1.5 text-xs font-semibold transition',
                                    section === t.id ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={openExport}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14]"
                    >
                        <Download className="h-3.5 w-3.5" />
                        Ekspor Laporan
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
                    <span className="font-semibold text-slate-500">Periode:</span>
                    <input
                        type="date"
                        value={dateFrom}
                        onChange={(e) => setDateFrom(e.target.value)}
                        className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
                    />
                    <span className="text-slate-400">s/d</span>
                    <input
                        type="date"
                        value={dateTo}
                        onChange={(e) => setDateTo(e.target.value)}
                        className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
                    />
                    <span className="ml-2 font-semibold text-slate-500">PPh 4(2) Final:</span>
                    <select
                        value={pphRate}
                        onChange={(e) => {
                            setPphRate(e.target.value);
                            applyFilter(dateFrom, dateTo, e.target.value);
                        }}
                        className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold"
                    >
                        <option value="0">0% (Non-PPh)</option>
                        <option value="1.75">1.75% (SBU Kecil)</option>
                        <option value="2.65">2.65% (SBU Menengah/Besar)</option>
                        <option value="4">4% (Non-SBU)</option>
                    </select>
                    <button
                        type="button"
                        onClick={() => applyFilter()}
                        className="rounded-full bg-[#12203B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1B3158]"
                    >
                        Terapkan
                    </button>
                </div>
            </div>

            {/* OVERVIEW & LABA RUGI */}
            {(section === 'overview' || section === 'pnl') && (
                <div className="space-y-4">
                    {/* 3 Holsite Sparkline Cards */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                        {(
                            [
                                { label: 'Pendapatan', key: 'revenue' as const, val: report.current.total_revenue, delta: report.deltas.total_revenue, bar: 'bg-emerald-500', text: 'text-emerald-700' },
                                { label: 'Total Biaya (incl. PPh)', key: 'expenses' as const, val: report.current.total_expenses, delta: report.deltas.total_expenses, bar: 'bg-rose-500', text: 'text-rose-700' },
                                { label: 'Laba / Rugi Bersih', key: 'net_profit' as const, val: report.current.net_profit, delta: report.deltas.net_profit, bar: 'bg-[#1B3158]', text: report.current.net_profit >= 0 ? 'text-[#12203B]' : 'text-rose-700' },
                            ]
                        ).map((card) => (
                            <div key={card.key} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <p className="text-[11px] font-semibold text-slate-500">{card.label}</p>
                                    {deltaBadge(card.delta)}
                                </div>
                                <p className={cn('font-num mt-1 text-xl font-bold', card.text)}>
                                    {formatCompactRp(card.val)}
                                </p>
                                <div className="mt-3 flex h-12 items-end gap-2">
                                    {report.sparklines.map((sp) => {
                                        const pct = Math.max(8, Math.round((Math.abs(sp[card.key]) / maxSpark) * 100));
                                        return (
                                            <div key={sp.label} className="flex flex-1 flex-col items-center gap-1">
                                                <div className={cn('w-full rounded-t-md opacity-85', card.bar)} style={{ height: `${pct}%` }} />
                                                <span className="text-[9.5px] font-semibold text-slate-400">{sp.label}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Comparative Laba Rugi Table */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                            <div>
                                <h3 className="text-xs font-bold text-slate-900">Laporan Laba Rugi Komparatif</h3>
                                <p className="text-[11px] text-slate-500">
                                    {report.date_from} s/d {report.date_to} vs {report.prev_from} s/d {report.prev_to}
                                </p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
                                Margin {report.margin_percent}% · Biaya/Kontrak {report.cost_to_contract_percent}%
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Keterangan</th>
                                        <th className="px-4 py-3 text-right">Periode Ini</th>
                                        <th className="px-4 py-3 text-right">Periode Lalu</th>
                                        <th className="px-5 py-3 text-right">Perubahan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    <tr className="bg-slate-50/60 font-bold text-[#12203B]">
                                        <td colSpan={4} className="px-5 py-2 text-[10.5px] uppercase tracking-wider">Pendapatan</td>
                                    </tr>
                                    <tr>
                                        <td className="px-5 py-2.5 pl-8">Pembayaran Klien (Termin)</td>
                                        <td className="font-num px-4 py-2.5 text-right">{formatRp(report.current.pembayaran_klien)}</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-500">{formatRp(report.previous.pembayaran_klien)}</td>
                                        <td className="px-5 py-2.5 text-right">-</td>
                                    </tr>
                                    <tr>
                                        <td className="px-5 py-2.5 pl-8">Pendapatan Lainnya</td>
                                        <td className="font-num px-4 py-2.5 text-right">{formatRp(report.current.other_income)}</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-500">{formatRp(report.previous.other_income)}</td>
                                        <td className="px-5 py-2.5 text-right">-</td>
                                    </tr>
                                    <tr className="bg-emerald-50/50 font-bold">
                                        <td className="px-5 py-2.5">Total Pendapatan</td>
                                        <td className="font-num px-4 py-2.5 text-right text-emerald-700">{formatRp(report.current.total_revenue)}</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-600">{formatRp(report.previous.total_revenue)}</td>
                                        <td className="px-5 py-2.5 text-right">{deltaBadge(report.deltas.total_revenue)}</td>
                                    </tr>

                                    <tr className="bg-slate-50/60 font-bold text-[#12203B]">
                                        <td colSpan={4} className="px-5 py-2 text-[10.5px] uppercase tracking-wider">Biaya Operasional &amp; Pajak</td>
                                    </tr>
                                    {[
                                        { label: 'Pembelian Material', key: 'pembelian_material' as const },
                                        { label: 'Gaji, Upah & Kasbon', key: 'gaji_upah' as const },
                                        { label: 'Subkontraktor (SPK)', key: 'subkon' as const },
                                        { label: 'Sewa Alat & Equipment', key: 'sewa_alat' as const },
                                        { label: 'Operasional & Lainnya', key: 'operasional' as const },
                                        { label: `PPh 4(2) Final (${report.pph_rate}%)`, key: 'pph_final' as const },
                                    ].map((row) => (
                                        <tr key={row.key}>
                                            <td className="px-5 py-2.5 pl-8">{row.label}</td>
                                            <td className="font-num px-4 py-2.5 text-right">{formatRp(report.current[row.key])}</td>
                                            <td className="font-num px-4 py-2.5 text-right text-slate-500">{formatRp(report.previous[row.key])}</td>
                                            <td className="px-5 py-2.5 text-right">{deltaBadge(report.deltas[row.key])}</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-rose-50/50 font-bold">
                                        <td className="px-5 py-2.5">Total Biaya</td>
                                        <td className="font-num px-4 py-2.5 text-right text-rose-700">{formatRp(report.current.total_expenses)}</td>
                                        <td className="font-num px-4 py-2.5 text-right text-slate-600">{formatRp(report.previous.total_expenses)}</td>
                                        <td className="px-5 py-2.5 text-right">{deltaBadge(report.deltas.total_expenses)}</td>
                                    </tr>
                                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-sm">
                                        <td className="px-5 py-3.5 text-[#0F1D36]">LABA / RUGI BERSIH</td>
                                        <td className={cn('font-num px-4 py-3.5 text-right', report.current.net_profit >= 0 ? 'text-emerald-700' : 'text-rose-700')}>
                                            {formatRp(report.current.net_profit)}
                                        </td>
                                        <td className="font-num px-4 py-3.5 text-right text-slate-600">
                                            {formatRp(report.previous.net_profit)}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">{deltaBadge(report.deltas.net_profit)}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Unfiltered Hutang Outstanding Snapshot */}
                    <div className="overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50/50 px-5 py-3">
                            <div>
                                <h3 className="text-xs font-bold text-amber-900">Hutang Outstanding (Snapshot Saat Ini)</h3>
                                <p className="text-[11px] text-amber-800/80">
                                    Tidak terpengaruh filter tanggal agar kewajiban belum lunas selalu terlihat.
                                </p>
                            </div>
                            <span className="font-num text-sm font-bold text-rose-700">
                                {formatRp(report.outstanding_liabilities.total)}
                            </span>
                        </div>
                        {report.outstanding_liabilities.items.length === 0 ? (
                            <p className="px-5 py-6 text-center text-xs text-slate-400">Tidak ada hutang outstanding.</p>
                        ) : (
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-2">Referensi</th>
                                        <th className="px-3 py-2">Pihak / Keterangan</th>
                                        <th className="px-3 py-2">Jatuh Tempo</th>
                                        <th className="px-5 py-2 text-right">Sisa Kewajiban</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {report.outstanding_liabilities.items.map((item, idx) => (
                                        <tr key={idx}>
                                            <td className="px-5 py-2.5 font-mono text-[11px] font-bold text-[#12203B]">{item.ref_no}</td>
                                            <td className="px-3 py-2.5">{item.counterparty}</td>
                                            <td className="px-3 py-2.5 text-slate-500">{item.due_date}</td>
                                            <td className="font-num px-5 py-2.5 text-right font-bold text-rose-700">{formatRp(item.remaining_amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}

            {/* DETAIL SECTION TABLES */}
            {section === 'purchases' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                            <tr><th className="px-5 py-3">Ref</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Supplier</th><th className="px-3 py-3">Tipe</th><th className="px-5 py-3 text-right">Total</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {report.slices.purchases.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Tidak ada pembelian di periode ini.</td></tr> : report.slices.purchases.map((p) => (
                                <tr key={p.ref_no}><td className="px-5 py-3 font-mono font-bold">{p.ref_no}</td><td className="px-3 py-3">{p.date}</td><td className="px-3 py-3">{p.supplier_name}</td><td className="px-3 py-3 capitalize">{p.payment_type}</td><td className="font-num px-5 py-3 text-right font-bold">{formatRp(p.total_amount)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {section === 'attendance' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                            <tr><th className="px-5 py-3">Pekerja</th><th className="px-3 py-3 text-right">H</th><th className="px-3 py-3 text-right">S</th><th className="px-3 py-3 text-right">I</th><th className="px-3 py-3 text-right">A</th><th className="px-3 py-3 text-right">Lembur</th><th className="px-5 py-3 text-right">Total Upah</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {report.slices.attendance.length === 0 ? <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-400">Tidak ada absensi di periode ini.</td></tr> : report.slices.attendance.map((a) => (
                                <tr key={a.worker_code}><td className="px-5 py-3 font-semibold">{a.worker_name}</td><td className="font-num px-3 py-3 text-right">{a.h}</td><td className="font-num px-3 py-3 text-right">{a.s}</td><td className="font-num px-3 py-3 text-right">{a.i}</td><td className="font-num px-3 py-3 text-right">{a.a}</td><td className="font-num px-3 py-3 text-right">{a.overtime_hours}j</td><td className="font-num px-5 py-3 text-right font-bold">{formatRp(a.total_wage)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {section === 'payroll' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                            <tr><th className="px-5 py-3">Ref</th><th className="px-3 py-3">Tgl Bayar</th><th className="px-3 py-3">Periode</th><th className="px-3 py-3 text-right">Kotor</th><th className="px-3 py-3 text-right">Pot. Kasbon</th><th className="px-5 py-3 text-right">Neto</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {report.slices.payrolls.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Tidak ada payroll di periode ini.</td></tr> : report.slices.payrolls.map((p) => (
                                <tr key={p.ref_no}><td className="px-5 py-3 font-mono font-bold">{p.ref_no}</td><td className="px-3 py-3">{p.date}</td><td className="px-3 py-3">{p.period}</td><td className="font-num px-3 py-3 text-right">{formatRp(p.gross_total)}</td><td className="font-num px-3 py-3 text-right text-rose-600">{formatRp(p.kasbon_deduction_total)}</td><td className="font-num px-5 py-3 text-right font-bold">{formatRp(p.net_paid_total)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {section === 'payments' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                            <tr><th className="px-5 py-3">Ref</th><th className="px-3 py-3">Tanggal</th><th className="px-3 py-3">Termin</th><th className="px-3 py-3">Rekening</th><th className="px-5 py-3 text-right">Nominal</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {report.slices.payments.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Tidak ada pembayaran klien di periode ini.</td></tr> : report.slices.payments.map((p) => (
                                <tr key={p.ref_no}><td className="px-5 py-3 font-mono font-bold">{p.ref_no}</td><td className="px-3 py-3">{p.date}</td><td className="px-3 py-3">{p.term_name}</td><td className="px-3 py-3">{p.account_name}</td><td className="font-num px-5 py-3 text-right font-bold text-emerald-700">{formatRp(p.amount)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {section === 'subcontracts' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                            <tr><th className="px-5 py-3">SPK</th><th className="px-3 py-3">Vendor &amp; Lingkup</th><th className="px-3 py-3 text-center">Progress</th><th className="px-3 py-3 text-right">Kontrak</th><th className="px-3 py-3 text-right">Dibayar</th><th className="px-5 py-3 text-right">Sisa</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {report.slices.subcontracts.length === 0 ? <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Belum ada kontrak subkon.</td></tr> : report.slices.subcontracts.map((s) => (
                                <tr key={s.ref_no}><td className="px-5 py-3 font-mono font-bold">{s.ref_no}</td><td className="px-3 py-3">{s.vendor_name} — {s.scope_title}</td><td className="font-num px-3 py-3 text-center font-bold">{s.progress_percent}%</td><td className="font-num px-3 py-3 text-right">{formatRp(s.contract_value)}</td><td className="font-num px-3 py-3 text-right text-emerald-700">{formatRp(s.paid_amount)}</td><td className="font-num px-5 py-3 text-right font-bold text-rose-700">{formatRp(s.remaining_amount)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {section === 'equipment' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                            <tr><th className="px-5 py-3">Ref</th><th className="px-3 py-3">Alat</th><th className="px-3 py-3">Vendor</th><th className="px-3 py-3">Periode</th><th className="px-5 py-3 text-right">Total</th></tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {report.slices.equipments.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-400">Tidak ada sewa alat di periode ini.</td></tr> : report.slices.equipments.map((e) => (
                                <tr key={e.ref_no}><td className="px-5 py-3 font-mono font-bold">{e.ref_no}</td><td className="px-3 py-3 font-semibold">{e.equipment_name}</td><td className="px-3 py-3">{e.vendor_name}</td><td className="px-3 py-3">{e.period}</td><td className="font-num px-5 py-3 text-right font-bold">{formatRp(e.total_cost)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* HOLSITE EXPORT MODAL (LIVE PREVIEW + SETTINGS + WA SHARE) */}
            {exportOpen && (
                <div onClick={() => setExportOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">
                                Ekspor: Laporan {SECTION_TABS.find((t) => t.id === section)?.label}
                            </h3>
                            <button type="button" onClick={() => setExportOpen(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
                        </div>

                        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-3">
                            {/* Live Preview Panel */}
                            <div className="flex flex-col bg-slate-100 p-5 md:col-span-2">
                                <div className="mb-3 flex items-center justify-between text-xs">
                                    <span className="font-semibold text-slate-600">Pratinjau Dokumen</span>
                                    <div className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 shadow-xs">
                                        <button type="button" onClick={() => setZoom((z) => Math.max(75, z - 15))} className="p-0.5 text-slate-600"><ZoomOut className="h-3.5 w-3.5" /></button>
                                        <span className="font-num px-1 text-[11px] font-semibold">{zoom}%</span>
                                        <button type="button" onClick={() => setZoom((z) => Math.min(125, z + 15))} className="p-0.5 text-slate-600"><ZoomIn className="h-3.5 w-3.5" /></button>
                                    </div>
                                </div>
                                <div className="flex flex-1 items-start justify-center overflow-auto rounded-xl border border-slate-200 bg-slate-200/60 p-4">
                                    <div
                                        style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
                                        className={cn(
                                            'rounded-lg bg-white p-6 text-[10px] shadow-md transition-transform',
                                            orientation === 'landscape' ? 'w-[520px]' : 'w-[380px]',
                                        )}
                                    >
                                        <div className="flex items-start justify-between border-b-2 border-[#0F1D36] pb-3">
                                            <div>
                                                <p className="text-xs font-bold text-[#0F1D36]">RIM KONSTRUKSI</p>
                                                <p className="text-[9px] text-slate-500">{projectCode} · {projectName}</p>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-bold text-[#C97A1A]">LAPORAN {section.toUpperCase()}</p>
                                                <p className="text-[9px] text-slate-500">{report.date_from} s/d {report.date_to}</p>
                                            </div>
                                        </div>
                                        <div className="mt-3 space-y-1.5">
                                            <div className="flex justify-between"><span>Total Pendapatan</span><strong className="font-num text-emerald-700">{formatRp(report.current.total_revenue)}</strong></div>
                                            <div className="flex justify-between"><span>Pembelian Material</span><span className="font-num">{formatRp(report.current.pembelian_material)}</span></div>
                                            <div className="flex justify-between"><span>Gaji &amp; Upah</span><span className="font-num">{formatRp(report.current.gaji_upah)}</span></div>
                                            <div className="flex justify-between"><span>Subkontraktor</span><span className="font-num">{formatRp(report.current.subkon)}</span></div>
                                            <div className="flex justify-between"><span>Sewa Alat</span><span className="font-num">{formatRp(report.current.sewa_alat)}</span></div>
                                            <div className="flex justify-between"><span>PPh 4(2) Final ({report.pph_rate}%)</span><span className="font-num">{formatRp(report.current.pph_final)}</span></div>
                                            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold">
                                                <span>Laba / Rugi Bersih</span>
                                                <span className="font-num">{formatRp(report.current.net_profit)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Export Settings */}
                            <div className="space-y-4 border-l border-slate-100 p-5 text-xs">
                                <div>
                                    <label className="font-semibold text-slate-700">Format File</label>
                                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                                        <button type="button" onClick={() => setExportFormat('pdf')} className={cn('rounded-xl border py-2 font-semibold', exportFormat === 'pdf' ? 'border-[#12203B] bg-[#12203B] text-white' : 'border-slate-200 text-slate-600')}>PDF</button>
                                        <button type="button" onClick={() => setExportFormat('csv')} className={cn('rounded-xl border py-2 font-semibold', exportFormat === 'csv' ? 'border-[#12203B] bg-[#12203B] text-white' : 'border-slate-200 text-slate-600')}>Excel (CSV)</button>
                                    </div>
                                </div>
                                {exportFormat === 'pdf' && (
                                    <>
                                        <div>
                                            <label className="font-semibold text-slate-700">Orientasi</label>
                                            <div className="mt-1.5 grid grid-cols-2 gap-2">
                                                <button type="button" onClick={() => setOrientation('portrait')} className={cn('rounded-xl border py-2 font-semibold', orientation === 'portrait' ? 'border-[#12203B] bg-[#12203B]/5 text-[#12203B]' : 'border-slate-200 text-slate-600')}>Potret</button>
                                                <button type="button" onClick={() => setOrientation('landscape')} className={cn('rounded-xl border py-2 font-semibold', orientation === 'landscape' ? 'border-[#12203B] bg-[#12203B]/5 text-[#12203B]' : 'border-slate-200 text-slate-600')}>Mendatar</button>
                                            </div>
                                        </div>
                                        <div>
                                            <label className="font-semibold text-slate-700">Ukuran Kertas</label>
                                            <select value={paper} onChange={(e) => setPaper(e.target.value as 'a4' | 'letter')} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs">
                                                <option value="a4">A4</option>
                                                <option value="letter">Letter</option>
                                            </select>
                                        </div>
                                    </>
                                )}
                                <div>
                                    <label className="font-semibold text-slate-700">Nama File</label>
                                    <input type="text" value={fileName} onChange={(e) => setFileName(e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
                            <button type="button" onClick={() => setExportOpen(false)} className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600">
                                Batal
                            </button>
                            <button type="button" onClick={shareViaWhatsApp} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                                <MessageCircle className="h-3.5 w-3.5" />
                                Kirim ke WA
                            </button>
                            <a
                                href={buildExportUrl()}
                                onClick={() => setExportOpen(false)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                            >
                                <Download className="h-3.5 w-3.5" />
                                Unduh Sekarang
                            </a>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
