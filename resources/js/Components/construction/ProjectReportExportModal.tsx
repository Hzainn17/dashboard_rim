import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import {
    Download,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    MessageCircle,
    Minus,
    MoveHorizontal,
    Plus,
    X,
} from 'lucide-react';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { ProjectReportData } from './types';

export type ReportExportSection =
    | 'overview'
    | 'pnl'
    | 'purchases'
    | 'attendance'
    | 'payroll'
    | 'payments'
    | 'subcontracts'
    | 'equipment';

interface ProjectReportExportModalProps {
    open: boolean;
    projectId: number;
    projectCode: string;
    projectName: string;
    clientName?: string;
    section: ReportExportSection;
    report: ProjectReportData;
    onClose: () => void;
}

const SECTION_META: Record<ReportExportSection, { title: string; label: string }> = {
    overview: { title: 'RINGKASAN & LABA RUGI PROYEK', label: 'Overview' },
    pnl: { title: 'LAPORAN LABA RUGI KOMPARATIF', label: 'Laba Rugi' },
    purchases: { title: 'LAPORAN PEMBELIAN MATERIAL', label: 'Pembelian' },
    attendance: { title: 'LAPORAN ABSENSI PEKERJA', label: 'Absensi' },
    payroll: { title: 'LAPORAN PAYROLL UPAH PEKERJA', label: 'Payroll' },
    payments: { title: 'LAPORAN PEMBAYARAN KLIEN', label: 'Pembayaran' },
    subcontracts: { title: 'LAPORAN SUBKONTRAKTOR (SPK)', label: 'Subkon' },
    equipment: { title: 'LAPORAN SEWA ALAT', label: 'Sewa Alat' },
};

function ScaledSheet({
    scale,
    baseWidth,
    minHeight,
    children,
}: {
    scale: number;
    baseWidth: number;
    minHeight: number;
    children: React.ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState(minHeight);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const update = () => setHeight(Math.max(minHeight, el.scrollHeight));
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, [minHeight, children]);

    return (
        <div
            style={{ width: Math.round(baseWidth * scale), height: Math.round(height * scale) }}
            className="mx-auto overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-[0_8px_30px_-8px_rgba(15,23,42,0.14)]"
        >
            <div
                ref={ref}
                style={{
                    width: baseWidth,
                    minHeight,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top left',
                }}
                className="flex flex-col bg-white px-[46px] py-[42px] text-[10.5px] leading-relaxed text-slate-800"
            >
                {children}
            </div>
        </div>
    );
}

export function ProjectReportExportModal({
    open,
    projectId,
    projectCode,
    projectName,
    clientName = '-',
    section,
    report,
    onClose,
}: ProjectReportExportModalProps) {
    const { studio } = usePage<PageProps>().props;
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';

    const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('pdf');
    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
    const [paper, setPaper] = useState<'a4' | 'letter'>('a4');
    const [fileName, setFileName] = useState(`Laporan-${projectCode}-${section}-${report.date_to}`);
    const [zoom, setZoom] = useState(65);

    useEffect(() => {
        if (!open) return;
        setExportFormat('pdf');
        setOrientation(section === 'purchases' || section === 'payroll' || section === 'subcontracts' || section === 'equipment' ? 'landscape' : 'portrait');
        setPaper('a4');
        setFileName(`Laporan-${projectCode}-${section}-${report.date_to}`);
        setZoom(section === 'purchases' || section === 'payroll' || section === 'subcontracts' || section === 'equipment' ? 50 : 65);
    }, [open, projectCode, section, report.date_to]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    if (!open) {
        return null;
    }

    const meta = SECTION_META[section];
    const baseWidth = orientation === 'landscape' ? 1122 : 794;
    const minHeight = orientation === 'landscape' ? 794 : 1122;
    const scale = zoom / 100;
    const kpis = report.section_kpis;

    const buildUrl = (inline: boolean): string => {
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
            ...(exportFormat === 'pdf' && inline ? { inline: 1 } : {}),
        });
    };

    const shareViaWhatsApp = () => {
        const lines = [
            `*${meta.title}*`,
            `Proyek: ${projectCode} — ${projectName}`,
            `Periode: ${report.date_from} s/d ${report.date_to}`,
        ];
        if (section === 'purchases' && kpis?.purchases) {
            lines.push(`Total Order: ${kpis.purchases.total_orders}`, `Total Nilai: ${formatRp(kpis.purchases.total_value)}`);
        } else if (section === 'attendance' && kpis?.attendance) {
            lines.push(`Hadir: ${kpis.attendance.present_records}`, `Tidak Hadir: ${kpis.attendance.absent_records}`, `Lembur: ${kpis.attendance.total_overtime_hours} jam`);
        } else if (section === 'payroll' && kpis?.payroll) {
            lines.push(`Slip: ${kpis.payroll.total_items}`, `Total Gaji Bersih: ${formatRp(kpis.payroll.net_total)}`);
        } else if (section === 'payments' && kpis?.payments) {
            lines.push(`Total Penerimaan: ${formatRp(kpis.payments.total_received)} (${kpis.payments.tx_count} transaksi)`);
        } else if (section === 'subcontracts' && kpis?.subcontracts) {
            lines.push(`Total Kontrak: ${kpis.subcontracts.total_contracts}`, `Sisa Tagihan: ${formatRp(kpis.subcontracts.remaining_total)}`);
        } else if (section === 'equipment' && kpis?.equipment) {
            lines.push(`Total Sewa: ${kpis.equipment.total_rentals}`, `Total Estimasi: ${formatRp(kpis.equipment.total_estimate)}`);
        } else {
            lines.push(
                `Pendapatan: ${formatRp(report.current.total_revenue)}`,
                `Total Biaya: ${formatRp(report.current.total_expenses)}`,
                `Laba/Rugi Bersih: ${formatRp(report.current.net_profit)} (${report.margin_percent}%)`,
            );
        }
        window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
    };

    const todayDisplay = new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-xs sm:p-4"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-[#EDF1F7] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                            <FileText className="h-4.5 w-4.5" />
                        </span>
                        <div>
                            <h2 className="text-base font-bold tracking-tight text-slate-900">
                                Ekspor &amp; Pratinjau: {meta.label}
                            </h2>
                            <p className="text-[11.5px] text-slate-500">
                                Dokumen internal perusahaan &middot; {projectCode} — {projectName}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal ekspor laporan"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden lg:flex-row">
                    {/* Right/Main Live A4 Preview */}
                    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-2.5">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                <FileSpreadsheet className="h-4 w-4 text-orange-500" />
                                <span>Pratinjau Dokumen</span>
                            </div>
                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                Laporan {meta.label} &middot; {report.date_from} s/d {report.date_to}
                            </span>
                        </div>

                        <div className="relative flex-1 overflow-auto bg-[#F1F5F9] px-5 py-6 pb-20">
                            <ScaledSheet scale={scale} baseWidth={baseWidth} minHeight={minHeight}>
                                {/* RIM Projects Header */}
                                <div className="flex items-center justify-between gap-4">
                                    <div>
                                        <img src={logoUrl} alt="RIM Projects" className="h-9 w-auto object-contain" />
                                        <p className="mt-1 text-[9px] text-slate-500">
                                            Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Cinunuk, Bandung
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[16px] font-extrabold tracking-wide text-[#0F2744]">{meta.title}</p>
                                        <p className="text-[9.5px] font-bold tracking-wider text-[#D97706]">
                                            RIM KONSTRUKSI &middot; {projectCode}
                                        </p>
                                    </div>
                                </div>
                                <div className="mt-2.5 border-t-[2.5px] border-[#0F2744]" />
                                <div className="mb-3 h-[2px] bg-[#D97706]" />

                                {/* Metadata Box */}
                                <div className="mb-3.5 grid grid-cols-2 gap-x-6 gap-y-1 rounded-md border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-[10px]">
                                    <p>
                                        <span className="inline-block w-24 font-bold text-slate-500">PROYEK</span>:{' '}
                                        <strong>{projectName}</strong>
                                    </p>
                                    <p>
                                        <span className="inline-block w-24 font-bold text-slate-500">PERIODE</span>:{' '}
                                        {report.date_from} s/d {report.date_to}
                                    </p>
                                    <p>
                                        <span className="inline-block w-24 font-bold text-slate-500">KLIEN</span>:{' '}
                                        {clientName}
                                    </p>
                                    <p>
                                        <span className="inline-block w-24 font-bold text-slate-500">
                                            {section === 'overview' || section === 'pnl' ? 'PEMBANDING' : 'TGL CETAK'}
                                        </span>
                                        :{' '}
                                        {section === 'overview' || section === 'pnl'
                                            ? `${report.prev_from} s/d ${report.prev_to} (PPh ${report.pph_rate}%)`
                                            : todayDisplay}
                                    </p>
                                </div>

                                {/* Section-Specific Content */}
                                {section === 'purchases' && (
                                    <>
                                        <div className="mb-3 grid grid-cols-4 gap-2">
                                            {[
                                                { label: 'TOTAL PEMBELIAN', val: String(kpis?.purchases.total_orders ?? report.slices.purchases.length) },
                                                { label: 'TOTAL NILAI', val: formatRp(kpis?.purchases.total_value ?? 0) },
                                                { label: 'TOTAL PAJAK (PPN)', val: formatRp(kpis?.purchases.total_tax ?? 0) },
                                                { label: 'SISA BELUM TERBAYAR', val: formatRp(kpis?.purchases.unpaid_remaining ?? 0), cls: 'text-rose-700' },
                                            ].map((k) => (
                                                <div key={k.label} className="rounded-md border border-slate-300 px-3 py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">{k.label}</p>
                                                    <p className={cn('font-num mt-0.5 text-[12px] font-bold text-[#0F2744]', k.cls)}>{k.val}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            Riwayat Pembelian Material
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2 py-1.5 text-left">Tanggal</th>
                                                    <th className="px-2 py-1.5 text-left">Invoice</th>
                                                    <th className="px-2 py-1.5 text-left">Supplier</th>
                                                    <th className="px-2 py-1.5 text-right">Subtotal</th>
                                                    <th className="px-2 py-1.5 text-right">Diskon</th>
                                                    <th className="px-2 py-1.5 text-right">Total</th>
                                                    <th className="px-2 py-1.5 text-right">Terbayar</th>
                                                    <th className="px-2 py-1.5 text-right">Sisa</th>
                                                    <th className="px-2 py-1.5 text-left">Metode</th>
                                                    <th className="px-2 py-1.5 text-center">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {report.slices.purchases.length === 0 ? (
                                                    <tr><td colSpan={10} className="px-3 py-6 text-center text-slate-400">Tidak ada pembelian pada periode ini.</td></tr>
                                                ) : (
                                                    report.slices.purchases.map((p) => (
                                                        <tr key={p.ref_no} className="even:bg-slate-50">
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{p.date}</td>
                                                            <td className="px-2 py-1.5">{p.invoice_number || '-'}</td>
                                                            <td className="px-2 py-1.5 font-semibold">{p.supplier_name}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{formatRp(p.subtotal ?? p.total_amount)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{(p.discount_amount ?? 0) > 0 ? formatRp(p.discount_amount ?? 0) : '-'}</td>
                                                            <td className="font-num px-2 py-1.5 text-right font-bold whitespace-nowrap">{formatRp(p.total_amount)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{formatRp(p.paid_amount ?? 0)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{formatRp(p.remaining_amount ?? 0)}</td>
                                                            <td className="px-2 py-1.5">{p.account_name || p.payment_type}</td>
                                                            <td className="px-2 py-1.5 text-center font-semibold">{p.status_label || 'Paid'}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </>
                                )}

                                {section === 'attendance' && (
                                    <>
                                        <div className="mb-3 grid grid-cols-4 gap-2">
                                            {[
                                                { label: 'HADIR', val: String(kpis?.attendance.present_records ?? 0), cls: 'text-emerald-700' },
                                                { label: 'TIDAK HADIR', val: String(kpis?.attendance.absent_records ?? 0), cls: 'text-rose-700' },
                                                { label: 'TOTAL LEMBUR', val: `${kpis?.attendance.total_overtime_hours ?? 0} jam` },
                                                { label: 'PEKERJA TERDAFTAR', val: String(kpis?.attendance.registered_workers ?? 0) },
                                            ].map((k) => (
                                                <div key={k.label} className="rounded-md border border-slate-300 px-3 py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">{k.label}</p>
                                                    <p className={cn('font-num mt-0.5 text-[12px] font-bold text-[#0F2744]', k.cls)}>{k.val}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            Rekapitulasi Absensi Per Pekerja
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2 py-1.5 text-left">Pekerja</th>
                                                    <th className="px-2 py-1.5 text-left">Jabatan</th>
                                                    <th className="px-2 py-1.5 text-right">Hadir</th>
                                                    <th className="px-2 py-1.5 text-right">Izin</th>
                                                    <th className="px-2 py-1.5 text-right">Sakit</th>
                                                    <th className="px-2 py-1.5 text-right">Alpa</th>
                                                    <th className="px-2 py-1.5 text-right">Lembur</th>
                                                    <th className="px-2 py-1.5 text-right">Total Gaji</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {report.slices.attendance.length === 0 ? (
                                                    <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Tidak ada data absensi pada periode ini.</td></tr>
                                                ) : (
                                                    report.slices.attendance.map((a) => (
                                                        <tr key={a.worker_code || a.worker_name} className="even:bg-slate-50">
                                                            <td className="px-2 py-1.5 font-semibold">{a.worker_name}</td>
                                                            <td className="px-2 py-1.5">{a.role_label || '-'}</td>
                                                            <td className="font-num px-2 py-1.5 text-right">{a.h}</td>
                                                            <td className="font-num px-2 py-1.5 text-right">{a.i}</td>
                                                            <td className="font-num px-2 py-1.5 text-right">{a.s}</td>
                                                            <td className="font-num px-2 py-1.5 text-right">{a.a}</td>
                                                            <td className="font-num px-2 py-1.5 text-right">{a.overtime_hours}j</td>
                                                            <td className="font-num px-2 py-1.5 text-right font-bold">{formatRp(a.total_wage)}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                        {(report.slices.attendance_daily ?? []).length > 0 && (
                                            <p className="mt-2.5 text-[9px] italic text-slate-400">
                                                * File PDF lengkap menyertakan {(report.slices.attendance_daily ?? []).length} baris Detail Absensi Harian.
                                            </p>
                                        )}
                                    </>
                                )}

                                {section === 'payroll' && (
                                    <>
                                        <div className="mb-3 grid grid-cols-4 gap-2">
                                            {[
                                                { label: 'TOTAL SLIP PAYROLL', val: String(kpis?.payroll.total_items ?? 0) },
                                                { label: 'GAJI BRUTO', val: formatRp(kpis?.payroll.gross_total ?? 0) },
                                                { label: 'TOTAL POTONGAN', val: formatRp(kpis?.payroll.deduction_total ?? 0), cls: 'text-rose-700' },
                                                { label: 'GAJI BERSIH', val: formatRp(kpis?.payroll.net_total ?? 0), cls: 'text-emerald-700' },
                                            ].map((k) => (
                                                <div key={k.label} className="rounded-md border border-slate-300 px-3 py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">{k.label}</p>
                                                    <p className={cn('font-num mt-0.5 text-[12px] font-bold text-[#0F2744]', k.cls)}>{k.val}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            Riwayat Penggajian Pekerja
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2 py-1.5 text-left">Periode</th>
                                                    <th className="px-2 py-1.5 text-left">Pekerja</th>
                                                    <th className="px-2 py-1.5 text-left">Jabatan</th>
                                                    <th className="px-2 py-1.5 text-center">PTKP</th>
                                                    <th className="px-2 py-1.5 text-right">Gaji Bruto</th>
                                                    <th className="px-2 py-1.5 text-right">Pot. Kasbon</th>
                                                    <th className="px-2 py-1.5 text-right">Gaji Bersih</th>
                                                    <th className="px-2 py-1.5 text-left">Dibayar</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {(report.slices.payroll_items ?? []).length === 0 ? (
                                                    <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Tidak ada riwayat penggajian pada periode ini.</td></tr>
                                                ) : (
                                                    (report.slices.payroll_items ?? []).map((pi) => (
                                                        <tr key={pi.id} className="even:bg-slate-50">
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{pi.period_end_formatted}</td>
                                                            <td className="px-2 py-1.5 font-semibold">{pi.worker_name}</td>
                                                            <td className="px-2 py-1.5">{pi.role_label}</td>
                                                            <td className="px-2 py-1.5 text-center">{pi.ptkp_status}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{formatRp(pi.gross_wage)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap text-rose-700">{formatRp(pi.kasbon_deduction)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right font-bold whitespace-nowrap">{formatRp(pi.net_wage)}</td>
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{pi.payment_date_formatted}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </>
                                )}

                                {section === 'payments' && (
                                    <>
                                        <div className="mb-3 grid grid-cols-4 gap-2">
                                            {[
                                                { label: 'TOTAL PENERIMAAN', val: formatRp(kpis?.payments.total_received ?? 0), cls: 'text-emerald-700' },
                                                { label: 'TOTAL TERMIN', val: formatRp(kpis?.payments.termin_total ?? 0) },
                                                { label: 'TOTAL RETENSI', val: formatRp(kpis?.payments.retention_total ?? 0) },
                                                { label: 'LAINNYA', val: formatRp(kpis?.payments.other_total ?? 0) },
                                            ].map((k) => (
                                                <div key={k.label} className="rounded-md border border-slate-300 px-3 py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">{k.label}</p>
                                                    <p className={cn('font-num mt-0.5 text-[12px] font-bold text-[#0F2744]', k.cls)}>{k.val}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            Riwayat Pembayaran Klien
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9.5px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2.5 py-1.5 text-left">Tanggal</th>
                                                    <th className="px-2.5 py-1.5 text-left">Klien</th>
                                                    <th className="px-2.5 py-1.5 text-left">Kategori</th>
                                                    <th className="px-2.5 py-1.5 text-left">Milestone</th>
                                                    <th className="px-2.5 py-1.5 text-right">Jumlah</th>
                                                    <th className="px-2.5 py-1.5 text-left">Metode</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {report.slices.payments.length === 0 ? (
                                                    <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">Tidak ada pembayaran klien pada periode ini.</td></tr>
                                                ) : (
                                                    report.slices.payments.map((pm) => (
                                                        <tr key={pm.ref_no} className="even:bg-slate-50">
                                                            <td className="px-2.5 py-1.5 whitespace-nowrap">{pm.date}</td>
                                                            <td className="px-2.5 py-1.5 font-semibold">{pm.client_name || clientName}</td>
                                                            <td className="px-2.5 py-1.5">{pm.category_label || 'Termin'}</td>
                                                            <td className="px-2.5 py-1.5">{pm.term_name}</td>
                                                            <td className="font-num px-2.5 py-1.5 text-right font-bold text-emerald-700">{formatRp(pm.amount)}</td>
                                                            <td className="px-2.5 py-1.5">{pm.account_name}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </>
                                )}

                                {section === 'subcontracts' && (
                                    <>
                                        <div className="mb-3 grid grid-cols-4 gap-2">
                                            {[
                                                { label: 'TOTAL KONTRAK', val: String(kpis?.subcontracts.total_contracts ?? 0) },
                                                { label: 'NILAI KONTRAK', val: formatRp(kpis?.subcontracts.total_value ?? 0) },
                                                { label: 'TERBAYAR (PERIODE)', val: formatRp(kpis?.subcontracts.paid_in_period ?? 0), cls: 'text-emerald-700' },
                                                { label: 'SISA TAGIHAN', val: formatRp(kpis?.subcontracts.remaining_total ?? 0), cls: 'text-rose-700' },
                                            ].map((k) => (
                                                <div key={k.label} className="rounded-md border border-slate-300 px-3 py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">{k.label}</p>
                                                    <p className={cn('font-num mt-0.5 text-[12px] font-bold text-[#0F2744]', k.cls)}>{k.val}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            Daftar Kontrak Subkontraktor (SPK)
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2 py-1.5 text-left">Subkontraktor</th>
                                                    <th className="px-2 py-1.5 text-left">Lingkup</th>
                                                    <th className="px-2 py-1.5 text-left">Mulai</th>
                                                    <th className="px-2 py-1.5 text-left">Selesai</th>
                                                    <th className="px-2 py-1.5 text-right">Nilai Kontrak</th>
                                                    <th className="px-2 py-1.5 text-right">Terbayar</th>
                                                    <th className="px-2 py-1.5 text-right">Sisa Hutang</th>
                                                    <th className="px-2 py-1.5 text-center">Progress</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {report.slices.subcontracts.length === 0 ? (
                                                    <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Tidak ada kontrak subkontraktor.</td></tr>
                                                ) : (
                                                    report.slices.subcontracts.map((s) => (
                                                        <tr key={s.ref_no} className="even:bg-slate-50">
                                                            <td className="px-2 py-1.5 font-semibold">{s.vendor_name}</td>
                                                            <td className="px-2 py-1.5">{s.scope_title}</td>
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{s.start_date || '-'}</td>
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{s.end_date || '-'}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{formatRp(s.contract_value)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap text-emerald-700">{formatRp(s.paid_in_period ?? s.paid_amount)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right font-bold whitespace-nowrap text-rose-700">{formatRp(s.remaining_amount)}</td>
                                                            <td className="px-2 py-1.5 text-center">{s.progress_percent}%</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </>
                                )}

                                {section === 'equipment' && (
                                    <>
                                        <div className="mb-3 grid grid-cols-4 gap-2">
                                            {[
                                                { label: 'TOTAL SEWA', val: String(kpis?.equipment.total_rentals ?? 0) },
                                                { label: 'ESTIMASI BIAYA', val: formatRp(kpis?.equipment.total_estimate ?? 0) },
                                                { label: 'DIBAYAR (PERIODE)', val: formatRp(kpis?.equipment.paid_in_period ?? 0), cls: 'text-emerald-700' },
                                                { label: 'SISA TAGIHAN', val: formatRp(kpis?.equipment.remaining_total ?? 0), cls: 'text-rose-700' },
                                            ].map((k) => (
                                                <div key={k.label} className="rounded-md border border-slate-300 px-3 py-2">
                                                    <p className="text-[8px] font-bold text-slate-500">{k.label}</p>
                                                    <p className={cn('font-num mt-0.5 text-[12px] font-bold text-[#0F2744]', k.cls)}>{k.val}</p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            Daftar Sewa Alat Proyek
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2 py-1.5 text-left">Alat</th>
                                                    <th className="px-2 py-1.5 text-left">Vendor</th>
                                                    <th className="px-2 py-1.5 text-right">Qty</th>
                                                    <th className="px-2 py-1.5 text-right">Tarif</th>
                                                    <th className="px-2 py-1.5 text-left">Mulai</th>
                                                    <th className="px-2 py-1.5 text-left">Selesai</th>
                                                    <th className="px-2 py-1.5 text-right">Estimasi</th>
                                                    <th className="px-2 py-1.5 text-right">Sisa</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                {report.slices.equipments.length === 0 ? (
                                                    <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Tidak ada data sewa alat pada periode ini.</td></tr>
                                                ) : (
                                                    report.slices.equipments.map((eq) => (
                                                        <tr key={eq.ref_no} className="even:bg-slate-50">
                                                            <td className="px-2 py-1.5 font-semibold">{eq.equipment_name}</td>
                                                            <td className="px-2 py-1.5">{eq.vendor_name}</td>
                                                            <td className="font-num px-2 py-1.5 text-right">{eq.quantity ?? 1}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap">{formatRp(eq.unit_rate ?? eq.total_cost)}</td>
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{eq.start_date || '-'}</td>
                                                            <td className="px-2 py-1.5 whitespace-nowrap">{eq.end_date || '-'}</td>
                                                            <td className="font-num px-2 py-1.5 text-right font-bold whitespace-nowrap">{formatRp(eq.total_cost)}</td>
                                                            <td className="font-num px-2 py-1.5 text-right whitespace-nowrap text-rose-700">{formatRp(eq.remaining_amount ?? 0)}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </>
                                )}

                                {(section === 'overview' || section === 'pnl') && (
                                    <>
                                        <div className="mb-3 grid grid-cols-3 gap-2">
                                            <div className="rounded-md border border-slate-300 px-3 py-2">
                                                <p className="text-[8px] font-bold text-slate-500">PENDAPATAN PERIODE INI</p>
                                                <p className="font-num mt-0.5 text-[13px] font-bold text-emerald-700">{formatRp(report.current.total_revenue)}</p>
                                            </div>
                                            <div className="rounded-md border border-slate-300 px-3 py-2">
                                                <p className="text-[8px] font-bold text-slate-500">TOTAL BIAYA (INCL. PPh)</p>
                                                <p className="font-num mt-0.5 text-[13px] font-bold text-rose-700">{formatRp(report.current.total_expenses)}</p>
                                            </div>
                                            <div className="rounded-md border border-slate-300 px-3 py-2">
                                                <p className="text-[8px] font-bold text-slate-500">LABA / RUGI BERSIH ({report.margin_percent}%)</p>
                                                <p className={cn('font-num mt-0.5 text-[13px] font-bold', report.current.net_profit >= 0 ? 'text-emerald-700' : 'text-rose-700')}>
                                                    {formatRp(report.current.net_profit)}
                                                </p>
                                            </div>
                                        </div>
                                        <p className="mb-1.5 border-l-[3px] border-[#0F2744] pl-2 text-[9.5px] font-bold text-[#0F2744] uppercase">
                                            {section === 'overview' ? 'Ringkasan Keuangan Proyek' : 'Laporan Laba Rugi Komparatif'}
                                        </p>
                                        <table className="w-full border border-slate-300 text-[9.5px]">
                                            <thead className="bg-[#0F2744] text-white uppercase">
                                                <tr>
                                                    <th className="px-2.5 py-1.5 text-left">Keterangan</th>
                                                    <th className="px-2.5 py-1.5 text-right">Periode Ini</th>
                                                    {section === 'pnl' && (
                                                        <>
                                                            <th className="px-2.5 py-1.5 text-right">Periode Lalu</th>
                                                            <th className="px-2.5 py-1.5 text-right">Perubahan</th>
                                                        </>
                                                    )}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-200">
                                                <tr className="bg-slate-100 font-bold text-[#0F2744]">
                                                    <td colSpan={section === 'pnl' ? 4 : 2} className="px-2.5 py-1 text-[8.5px] uppercase">Pendapatan</td>
                                                </tr>
                                                <tr>
                                                    <td className="px-2.5 py-1.5">{projectName} (Termin Klien)</td>
                                                    <td className="font-num px-2.5 py-1.5 text-right">{formatRp(report.current.pembayaran_klien)}</td>
                                                    {section === 'pnl' && (
                                                        <>
                                                            <td className="font-num px-2.5 py-1.5 text-right">{formatRp(report.previous.pembayaran_klien)}</td>
                                                            <td className="px-2.5 py-1.5 text-right">-</td>
                                                        </>
                                                    )}
                                                </tr>
                                                <tr className="bg-slate-50 font-bold">
                                                    <td className="px-2.5 py-1.5">Total Pendapatan</td>
                                                    <td className="font-num px-2.5 py-1.5 text-right text-emerald-700">{formatRp(report.current.total_revenue)}</td>
                                                    {section === 'pnl' && (
                                                        <>
                                                            <td className="font-num px-2.5 py-1.5 text-right">{formatRp(report.previous.total_revenue)}</td>
                                                            <td className="px-2.5 py-1.5 text-right">{report.deltas.total_revenue !== null ? `${report.deltas.total_revenue}%` : 'Baru'}</td>
                                                        </>
                                                    )}
                                                </tr>
                                                <tr className="bg-slate-100 font-bold text-[#0F2744]">
                                                    <td colSpan={section === 'pnl' ? 4 : 2} className="px-2.5 py-1 text-[8.5px] uppercase">Biaya Operasional &amp; Pajak</td>
                                                </tr>
                                                {(
                                                    [
                                                        ['Pembelian Material', 'pembelian_material'],
                                                        ['Gaji & Upah', 'gaji_upah'],
                                                        ['Subkontraktor', 'subkon'],
                                                        ['Alat Berat / Sewa Alat', 'sewa_alat'],
                                                        ['Operasional & Lainnya', 'operasional'],
                                                        [`PPh 4(2) Final (${report.pph_rate}%)`, 'pph_final'],
                                                    ] as const
                                                ).map(([lbl, key]) => (
                                                    <tr key={key}>
                                                        <td className="px-2.5 py-1.5">{lbl}</td>
                                                        <td className="font-num px-2.5 py-1.5 text-right">{formatRp(report.current[key])}</td>
                                                        {section === 'pnl' && (
                                                            <>
                                                                <td className="font-num px-2.5 py-1.5 text-right">{formatRp(report.previous[key])}</td>
                                                                <td className="px-2.5 py-1.5 text-right">{report.deltas[key] !== null ? `${report.deltas[key]}%` : '-'}</td>
                                                            </>
                                                        )}
                                                    </tr>
                                                ))}
                                                <tr className="bg-slate-50 font-bold">
                                                    <td className="px-2.5 py-1.5">Total Biaya</td>
                                                    <td className="font-num px-2.5 py-1.5 text-right text-rose-700">{formatRp(report.current.total_expenses)}</td>
                                                    {section === 'pnl' && (
                                                        <>
                                                            <td className="font-num px-2.5 py-1.5 text-right">{formatRp(report.previous.total_expenses)}</td>
                                                            <td className="px-2.5 py-1.5 text-right">{report.deltas.total_expenses !== null ? `${report.deltas.total_expenses}%` : '-'}</td>
                                                        </>
                                                    )}
                                                </tr>
                                                <tr className="border-t-2 border-[#0F2744] bg-slate-100 font-bold">
                                                    <td className="px-2.5 py-2">LABA / RUGI BERSIH</td>
                                                    <td className={cn('font-num px-2.5 py-2 text-right', report.current.net_profit >= 0 ? 'text-emerald-700' : 'text-rose-700')}>
                                                        {formatRp(report.current.net_profit)}
                                                    </td>
                                                    {section === 'pnl' && (
                                                        <>
                                                            <td className="font-num px-2.5 py-2 text-right">{formatRp(report.previous.net_profit)}</td>
                                                            <td className="px-2.5 py-2 text-right">{report.deltas.net_profit !== null ? `${report.deltas.net_profit}%` : '-'}</td>
                                                        </>
                                                    )}
                                                </tr>
                                            </tbody>
                                        </table>
                                    </>
                                )}

                                {/* Official Founder Signature & Stamp Footer */}
                                <div className="mt-auto flex items-end justify-between pt-8">
                                    <p className="text-[9px] text-slate-500">
                                        Laporan internal ini diterbitkan oleh <strong>RIM Projects (Divisi Konstruksi)</strong>.
                                    </p>
                                    <div className="w-[180px] text-center text-[10px] text-slate-700">
                                        <p>Bandung, {todayDisplay}</p>
                                        <p className="font-bold text-slate-900">FOUNDER</p>
                                        <div className="relative mx-auto my-1 h-[78px] w-[156px]">
                                            <img
                                                src={route('construction.brand-asset', 'rim-stamp.png')}
                                                alt="Cap RIM Projects"
                                                className="pointer-events-none absolute top-[11px] left-[22px] h-[58px] w-[112px] object-contain opacity-72 select-none"
                                            />
                                            <img
                                                src={route('construction.brand-asset', 'rim-signature.png')}
                                                alt="TTD Rahman Hakim"
                                                className="pointer-events-none absolute top-[1px] left-[50px] h-[78px] w-[56px] object-contain select-none"
                                            />
                                        </div>
                                        <p className="mx-auto w-[140px] border-t border-slate-600 pt-1 font-bold text-slate-900">
                                            Rahman Hakim
                                        </p>
                                    </div>
                                </div>
                            </ScaledSheet>
                        </div>

                        {/* Floating Zoom Bar */}
                        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                            <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-sm">
                                <button
                                    type="button"
                                    onClick={() => setZoom((z) => Math.max(40, z - 10))}
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                                >
                                    <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-num min-w-[42px] text-center text-xs font-bold text-slate-800">{zoom}%</span>
                                <button
                                    type="button"
                                    onClick={() => setZoom((z) => Math.min(120, z + 10))}
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                </button>
                                <span className="mx-0.5 h-4 w-px bg-slate-200" />
                                <button
                                    type="button"
                                    onClick={() => setZoom(orientation === 'landscape' ? 50 : 65)}
                                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                                >
                                    <MoveHorizontal className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Settings Sidebar */}
                    <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 text-xs shadow-sm lg:w-[290px]">
                        <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 px-3.5 py-2.5">
                            <p className="text-[10px] font-bold tracking-wider text-sky-700 uppercase">Modul Terpilih</p>
                            <p className="mt-0.5 text-sm font-bold text-slate-900">{meta.label}</p>
                            <p className="text-[10.5px] text-slate-500">Isi PDF &amp; CSV otomatis mengikuti tab ini.</p>
                        </div>

                        <div>
                            <label className="font-semibold text-slate-700">Format File</label>
                            <div className="mt-1.5 grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setExportFormat('pdf')}
                                    className={cn(
                                        'rounded-xl border py-2 font-semibold transition',
                                        exportFormat === 'pdf'
                                            ? 'border-[#0F2744] bg-[#0F2744] text-white'
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                    )}
                                >
                                    PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setExportFormat('csv')}
                                    className={cn(
                                        'rounded-xl border py-2 font-semibold transition',
                                        exportFormat === 'csv'
                                            ? 'border-[#0F2744] bg-[#0F2744] text-white'
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                    )}
                                >
                                    Excel (CSV)
                                </button>
                            </div>
                        </div>

                        {exportFormat === 'pdf' && (
                            <>
                                <div>
                                    <label className="font-semibold text-slate-700">Orientasi</label>
                                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setOrientation('portrait');
                                                setZoom(65);
                                            }}
                                            className={cn(
                                                'rounded-xl border py-2 font-semibold transition',
                                                orientation === 'portrait'
                                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                            )}
                                        >
                                            Potret
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setOrientation('landscape');
                                                setZoom(50);
                                            }}
                                            className={cn(
                                                'rounded-xl border py-2 font-semibold transition',
                                                orientation === 'landscape'
                                                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                                                    : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                                            )}
                                        >
                                            Mendatar
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="font-semibold text-slate-700">Ukuran Kertas</label>
                                    <select
                                        value={paper}
                                        onChange={(e) => setPaper(e.target.value as 'a4' | 'letter')}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                                    >
                                        <option value="a4">A4</option>
                                        <option value="letter">Letter</option>
                                    </select>
                                </div>
                            </>
                        )}

                        <div>
                            <label className="font-semibold text-slate-700">Nama File</label>
                            <input
                                type="text"
                                value={fileName}
                                onChange={(e) => setFileName(e.target.value)}
                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs text-slate-800"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={shareViaWhatsApp}
                            className="mt-auto inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                        >
                            <MessageCircle className="h-3.5 w-3.5" />
                            Kirim Ringkasan ke WA
                        </button>
                    </aside>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            <FileText className={cn('h-3 w-3', exportFormat === 'pdf' ? 'text-rose-500' : 'text-emerald-600')} />
                            {exportFormat === 'pdf' ? 'PDF' : 'CSV / Excel'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            {meta.label}
                        </span>
                        {exportFormat === 'pdf' && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                                {paper.toUpperCase()} &middot; {orientation === 'landscape' ? 'mendatar' : 'tegak'}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                        >
                            Tutup
                        </button>
                        {exportFormat === 'pdf' && (
                            <a
                                href={buildUrl(true)}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Buka PDF
                            </a>
                        )}
                        <a
                            href={buildUrl(false)}
                            onClick={() => onClose()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <Download className="h-3.5 w-3.5" />
                            {exportFormat === 'pdf' ? 'Unduh PDF' : 'Unduh Excel (CSV)'}
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
