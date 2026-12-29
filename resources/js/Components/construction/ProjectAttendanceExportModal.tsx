import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import {
    ChevronDown,
    Download,
    FileSpreadsheet,
    FileText,
    Minus,
    MoveHorizontal,
    Plus,
    Send,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ATTENDANCE_STATUS_META, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { WorkerAttendanceRow } from './types';

interface ProjectAttendanceExportModalProps {
    open: boolean;
    projectId: number;
    projectCode: string;
    projectName: string;
    todayIso: string;
    attendances: WorkerAttendanceRow[];
    onClose: () => void;
}

const CONTROL_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3 text-[12px] font-medium text-slate-800 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:outline-none';
const SELECT_CLASS = `${CONTROL_CLASS} cursor-pointer appearance-none pr-9`;

const PAPER_SIZES: Record<'a4' | 'letter' | 'legal', { w: number; h: number; label: string }> = {
    a4: { w: 794, h: 1122, label: 'A4' },
    letter: { w: 816, h: 1056, label: 'Letter' },
    legal: { w: 816, h: 1344, label: 'Legal' },
};

function slugify(raw: string): string {
    return raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function shiftIso(iso: string, deltaDays: number): string {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
}

function ScaledSheet({
    scale,
    baseWidth,
    baseHeight,
    children,
}: {
    scale: number;
    baseWidth: number;
    baseHeight: number;
    children: React.ReactNode;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState(baseHeight);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const update = () => setHeight(Math.max(baseHeight, el.scrollHeight));
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, [baseHeight, children]);

    return (
        <div
            style={{ width: Math.round(baseWidth * scale), height: Math.round(height * scale) }}
            className="mx-auto overflow-hidden rounded-[6px] border border-slate-200/80 bg-white shadow-[0_8px_28px_-10px_rgba(15,23,42,0.16)]"
        >
            <div
                ref={ref}
                style={{
                    width: baseWidth,
                    minHeight: baseHeight,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top left',
                }}
                className="flex flex-col bg-white px-[46px] pt-[38px] pb-[30px] text-[11px] leading-relaxed text-slate-800"
            >
                {children}
            </div>
        </div>
    );
}

export function ProjectAttendanceExportModal({
    open,
    projectId,
    projectCode,
    projectName,
    todayIso,
    attendances,
    onClose,
}: ProjectAttendanceExportModalProps) {
    const { studio } = usePage<PageProps>().props;
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';

    const defaultFrom = `${todayIso.slice(0, 7)}-01`;
    const [dateFrom, setDateFrom] = useState(defaultFrom);
    const [dateTo, setDateTo] = useState(todayIso);
    const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('pdf');
    const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
    const [paper, setPaper] = useState<'a4' | 'letter' | 'legal'>('a4');
    const [fileName, setFileName] = useState(`rekap-absensi-${slugify(projectCode || String(projectId))}`);
    const [zoom, setZoom] = useState(65);

    useEffect(() => {
        if (!open) return;
        setDateFrom(`${todayIso.slice(0, 7)}-01`);
        setDateTo(todayIso);
        setExportFormat('pdf');
        setOrientation('landscape');
        setPaper('a4');
        setFileName(`rekap-absensi-${slugify(projectCode || String(projectId))}`);
        setZoom(65);
    }, [open, projectCode, projectId, todayIso]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    const filteredRows = useMemo(() => {
        return attendances
            .filter((r) => {
                if (dateFrom && r.attendance_date < dateFrom) return false;
                if (dateTo && r.attendance_date > dateTo) return false;
                return true;
            })
            .sort((a, b) => a.attendance_date.localeCompare(b.attendance_date));
    }, [attendances, dateFrom, dateTo]);

    const totals = useMemo(() => {
        return filteredRows.reduce(
            (acc, r) => ({
                present: acc.present + (r.status === 'present' ? 1 : 0),
                half_day: acc.half_day + (r.status === 'half_day' ? 1 : 0),
                sick: acc.sick + (r.status === 'sick' ? 1 : 0),
                permit: acc.permit + (r.status === 'permit' ? 1 : 0),
                absent: acc.absent + (r.status === 'absent' ? 1 : 0),
                otHours: acc.otHours + (r.overtime_hours || 0),
                deduction: acc.deduction + (r.deduction_amount || 0),
                totalWage: acc.totalWage + (r.total_wage || 0),
            }),
            { present: 0, half_day: 0, sick: 0, permit: 0, absent: 0, otHours: 0, deduction: 0, totalWage: 0 },
        );
    }, [filteredRows]);

    const pages = useMemo(() => {
        const firstCount = orientation === 'landscape' ? 11 : 17;
        const nextCount = orientation === 'landscape' ? 15 : 22;
        if (filteredRows.length === 0) return [[] as WorkerAttendanceRow[]];
        const chunks: WorkerAttendanceRow[][] = [];
        chunks.push(filteredRows.slice(0, firstCount));
        let cursor = firstCount;
        while (cursor < filteredRows.length) {
            chunks.push(filteredRows.slice(cursor, cursor + nextCount));
            cursor += nextCount;
        }
        return chunks;
    }, [filteredRows, orientation]);

    if (!open) return null;

    const size = PAPER_SIZES[paper];
    const baseWidth = orientation === 'landscape' ? size.h : size.w;
    const baseHeight = orientation === 'landscape' ? size.w : size.h;
    const scale = zoom / 100;
    const cleanFileName = fileName.trim().replace(/\.(pdf|csv)$/i, '') || `rekap-absensi-${slugify(projectCode || String(projectId))}`;

    const buildUrl = (): string => {
        const routeName =
            exportFormat === 'pdf'
                ? 'construction.projects.attendance.export-pdf'
                : 'construction.projects.attendance.export';
        const params: Record<string, string | number> = {
            project: projectId,
            filename: cleanFileName,
        };
        if (dateFrom) params.from = dateFrom;
        if (dateTo) params.to = dateTo;
        if (exportFormat === 'pdf') {
            params.orientation = orientation;
            params.paper = paper;
        }
        return route(routeName, params);
    };

    const shareViaWhatsApp = () => {
        const lines = [
            `*Rekap Absensi ${projectCode} · ${projectName}*`,
            `Periode: ${dateFrom || 'Awal'} s/d ${dateTo || 'Terakhir'}`,
            `Hadir: ${totals.present} · ½ Hari: ${totals.half_day} · Sakit: ${totals.sick} · Izin: ${totals.permit} · Alpa: ${totals.absent}`,
            `Lembur: ${totals.otHours} jam`,
            `Total Upah: ${formatRp(totals.totalWage)}`,
        ];
        window.open(`https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener,noreferrer');
    };

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-xs sm:p-4"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[92vh] w-full max-w-[1260px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3.5">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-slate-700 shadow-2xs">
                            <Download className="h-4.5 w-4.5" />
                        </span>
                        <div>
                            <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                Ekspor: Rekap Absensi {projectCode} &middot; {projectName}
                            </h3>
                            <p className="mt-0.5 text-[12px] text-slate-500">
                                Pilih rentang tanggal absensi, pratinjau dokumen, lalu unduh PDF/CSV atau kirim ke WhatsApp.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-500 shadow-2xs hover:bg-slate-50 hover:text-slate-800"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden px-6 pb-3 lg:flex-row">
                    {/* Left: Pratinjau */}
                    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] border border-slate-200/75 bg-white shadow-2xs">
                        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-slate-700">
                                {exportFormat === 'pdf' ? (
                                    <FileText className="h-4 w-4 text-blue-500" />
                                ) : (
                                    <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                                )}
                                Pratinjau
                            </div>
                            <span className="text-[11px] font-medium text-slate-400">
                                {filteredRows.length} catatan absensi
                            </span>
                        </div>

                        {exportFormat === 'pdf' ? (
                            <>
                                <div className="flex-1 space-y-5 overflow-auto bg-[#F1F5F9] px-5 pt-5 pb-16">
                                    {pages.map((pageRows, pIdx) => {
                                        const isFirst = pIdx === 0;
                                        const isLast = pIdx === pages.length - 1;
                                        return (
                                            <ScaledSheet
                                                key={pIdx}
                                                scale={scale}
                                                baseWidth={baseWidth}
                                                baseHeight={baseHeight}
                                            >
                                                {isFirst && (
                                                    <>
                                                        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3.5">
                                                            <div className="flex items-center gap-3">
                                                                <img src={logoUrl} alt="RIM Projects" className="h-8 w-auto object-contain" />
                                                                <div>
                                                                    <p className="text-[13px] font-bold tracking-tight text-slate-900">RIM PROJECTS</p>
                                                                    <p className="text-[9.5px] text-slate-500">
                                                                        Jl Edelweiss II Blok D2-04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <span className="text-[10px] font-medium text-slate-600">082118570531</span>
                                                        </div>

                                                        <h4 className="text-[14.5px] font-bold text-slate-900">
                                                            Rekap Absensi Pekerja {projectCode} &middot; {projectName}
                                                        </h4>
                                                        <p className="mb-3 text-[10px] text-slate-500">
                                                            Periode: <strong>{dateFrom || 'Awal'}</strong> s/d <strong>{dateTo || 'Terakhir'}</strong> &middot; {filteredRows.length} catatan
                                                        </p>

                                                        <div className="mb-3.5 grid grid-cols-7 gap-1.5 text-center">
                                                            {[
                                                                { l: 'Hadir', v: totals.present, c: 'text-emerald-700' },
                                                                { l: '½ Hari', v: totals.half_day, c: 'text-sky-700' },
                                                                { l: 'Sakit', v: totals.sick, c: 'text-violet-700' },
                                                                { l: 'Izin', v: totals.permit, c: 'text-amber-700' },
                                                                { l: 'Alpa', v: totals.absent, c: 'text-rose-700' },
                                                                { l: 'Lembur', v: `${totals.otHours}j`, c: 'text-slate-900' },
                                                                { l: 'Total Upah', v: formatRp(totals.totalWage), c: 'text-[#0F3278]' },
                                                            ].map((k) => (
                                                                <div key={k.l} className="rounded-[6px] border border-slate-200 bg-slate-50 px-1.5 py-1.5">
                                                                    <p className="text-[8.5px] font-bold tracking-wider text-slate-500 uppercase">{k.l}</p>
                                                                    <p className={cn('font-num mt-0.5 text-[11px] font-bold', k.c)}>{k.v}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}

                                                <div className="flex-1">
                                                    <table className="w-full border-collapse text-left">
                                                        <thead>
                                                            <tr className="border-y border-slate-200 bg-[#F4F6F9] text-[9.5px] font-bold tracking-wider text-slate-500 uppercase">
                                                                <th className="px-2.5 py-2">Tanggal</th>
                                                                <th className="px-2.5 py-2">Pekerja</th>
                                                                <th className="px-2.5 py-2 text-center">Status</th>
                                                                <th className="px-2.5 py-2 text-center">Masuk - Pulang</th>
                                                                <th className="px-2.5 py-2 text-right">Lembur</th>
                                                                <th className="px-2.5 py-2 text-right">Potongan</th>
                                                                <th className="px-2.5 py-2 text-right">Total Upah</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {pageRows.length === 0 ? (
                                                                <tr>
                                                                    <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                                        Tidak ada data absensi pada rentang tanggal yang dipilih.
                                                                    </td>
                                                                </tr>
                                                            ) : (
                                                                pageRows.map((row) => {
                                                                    const meta = ATTENDANCE_STATUS_META[row.status] ?? ATTENDANCE_STATUS_META.present;
                                                                    const timeStr = row.clock_in || row.clock_out
                                                                        ? `${row.clock_in || '--:--'} - ${row.clock_out || '--:--'}`
                                                                        : '—';
                                                                    return (
                                                                        <tr key={row.id}>
                                                                            <td className="px-2.5 py-2 whitespace-nowrap text-slate-600">{row.attendance_date_formatted}</td>
                                                                            <td className="px-2.5 py-2 font-medium text-slate-900">
                                                                                {row.worker_name}{' '}
                                                                                <span className="font-mono text-[9.5px] text-slate-400">({row.worker_code})</span>
                                                                            </td>
                                                                            <td className="px-2.5 py-2 text-center whitespace-nowrap">{meta.label}</td>
                                                                            <td className="font-num px-2.5 py-2 text-center whitespace-nowrap text-slate-600">{timeStr}</td>
                                                                            <td className="font-num px-2.5 py-2 text-right whitespace-nowrap">{row.overtime_hours}j</td>
                                                                            <td className="font-num px-2.5 py-2 text-right whitespace-nowrap text-rose-600">
                                                                                {row.deduction_amount > 0 ? `-${formatRp(row.deduction_amount)}` : 'Rp 0'}
                                                                            </td>
                                                                            <td className="font-num px-2.5 py-2 text-right font-bold whitespace-nowrap text-slate-900">
                                                                                {formatRp(row.total_wage)}
                                                                            </td>
                                                                        </tr>
                                                                    );
                                                                })
                                                            )}
                                                            {isLast && filteredRows.length > 0 && (
                                                                <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                                                                    <td colSpan={4} className="px-2.5 py-2.5">
                                                                        Total Keseluruhan ({filteredRows.length} catatan)
                                                                    </td>
                                                                    <td className="font-num px-2.5 py-2.5 text-right whitespace-nowrap">{totals.otHours}j</td>
                                                                    <td className="font-num px-2.5 py-2.5 text-right whitespace-nowrap text-rose-600">
                                                                        {totals.deduction > 0 ? `-${formatRp(totals.deduction)}` : 'Rp 0'}
                                                                    </td>
                                                                    <td className="font-num px-2.5 py-2.5 text-right whitespace-nowrap">{formatRp(totals.totalWage)}</td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[9.5px] text-slate-400">
                                                    <span>Rekap Absensi Pekerja {projectCode} &middot; {projectName}</span>
                                                    <span>Halaman {pIdx + 1} dari {pages.length}</span>
                                                </div>
                                            </ScaledSheet>
                                        );
                                    })}
                                </div>

                                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                                    <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 text-[11.5px] font-semibold text-slate-700 shadow-lg backdrop-blur-xs">
                                        <button
                                            type="button"
                                            onClick={() => setZoom((z) => Math.max(35, z - 10))}
                                            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                        >
                                            <Minus className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="font-num min-w-[42px] text-center">{zoom}%</span>
                                        <button
                                            type="button"
                                            onClick={() => setZoom((z) => Math.min(125, z + 10))}
                                            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="mx-0.5 h-3.5 w-px bg-slate-200" />
                                        <button
                                            type="button"
                                            onClick={() => setZoom(orientation === 'landscape' ? 65 : 75)}
                                            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                        >
                                            <MoveHorizontal className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="flex-1 overflow-auto bg-[#F1F5F9] p-4">
                                <div className="overflow-hidden rounded-[10px] border border-slate-200/80 bg-white">
                                    <table className="w-full text-left text-[11px]">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-3 py-2">Tanggal</th>
                                                <th className="px-3 py-2">Kode</th>
                                                <th className="px-3 py-2">Nama Pekerja</th>
                                                <th className="px-3 py-2">Status</th>
                                                <th className="px-3 py-2 text-right">Lembur</th>
                                                <th className="px-3 py-2 text-right">Potongan</th>
                                                <th className="px-3 py-2 text-right">Total Upah</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredRows.slice(0, 60).map((r) => (
                                                <tr key={r.id}>
                                                    <td className="px-3 py-2 whitespace-nowrap">{r.attendance_date}</td>
                                                    <td className="px-3 py-2 font-mono text-[10.5px]">{r.worker_code}</td>
                                                    <td className="px-3 py-2 font-medium text-slate-900">{r.worker_name}</td>
                                                    <td className="px-3 py-2">{ATTENDANCE_STATUS_META[r.status]?.label ?? r.status}</td>
                                                    <td className="font-num px-3 py-2 text-right">{r.overtime_hours}j</td>
                                                    <td className="font-num px-3 py-2 text-right text-rose-600">{formatRp(r.deduction_amount)}</td>
                                                    <td className="font-num px-3 py-2 text-right font-bold">{formatRp(r.total_wage)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Right: Pengaturan */}
                    <aside className="flex w-full shrink-0 flex-col rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs lg:w-[290px]">
                        <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-[13px] font-bold text-slate-800">
                            <span className="h-2 w-2 rounded-full bg-violet-500" />
                            Pengaturan
                        </h4>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Dari Tanggal</label>
                                <ConstructionDatePicker
                                    value={dateFrom}
                                    onChange={setDateFrom}
                                    placeholder="Semua tanggal awal"
                                    className={CONTROL_CLASS}
                                />
                            </div>
                            <div>
                                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Sampai Tanggal</label>
                                <ConstructionDatePicker
                                    value={dateTo}
                                    onChange={setDateTo}
                                    placeholder="Semua tanggal akhir"
                                    className={CONTROL_CLASS}
                                />
                            </div>
                            <div className="flex gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDateFrom(shiftIso(todayIso, -6));
                                        setDateTo(todayIso);
                                    }}
                                    className="flex-1 rounded-[7px] border border-slate-200 bg-slate-50 py-1.5 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                    7 Hari
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDateFrom(`${todayIso.slice(0, 7)}-01`);
                                        setDateTo(todayIso);
                                    }}
                                    className="flex-1 rounded-[7px] border border-slate-200 bg-slate-50 py-1.5 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                    Bulan Ini
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDateFrom('');
                                        setDateTo('');
                                    }}
                                    className="flex-1 rounded-[7px] border border-slate-200 bg-slate-50 py-1.5 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                    Semua
                                </button>
                            </div>

                            <div>
                                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Format</label>
                                <div className="relative">
                                    <select
                                        value={exportFormat}
                                        onChange={(e) => setExportFormat(e.target.value as 'pdf' | 'csv')}
                                        className={SELECT_CLASS}
                                    >
                                        <option value="pdf">PDF</option>
                                        <option value="csv">Excel (CSV)</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>

                            {exportFormat === 'pdf' && (
                                <div className="grid grid-cols-2 gap-2.5">
                                    <div>
                                        <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Orientasi</label>
                                        <div className="relative">
                                            <select
                                                value={orientation}
                                                onChange={(e) => {
                                                    const next = e.target.value as 'landscape' | 'portrait';
                                                    setOrientation(next);
                                                    setZoom(next === 'landscape' ? 65 : 75);
                                                }}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="landscape">Mendatar</option>
                                                <option value="portrait">Potret</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Kertas</label>
                                        <div className="relative">
                                            <select
                                                value={paper}
                                                onChange={(e) => setPaper(e.target.value as 'a4' | 'letter' | 'legal')}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="a4">A4</option>
                                                <option value="letter">Letter</option>
                                                <option value="legal">Legal</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Nama File</label>
                                <div className="flex h-10 items-center overflow-hidden rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] focus-within:border-blue-500 focus-within:bg-white">
                                    <input
                                        type="text"
                                        value={fileName}
                                        onChange={(e) => setFileName(e.target.value)}
                                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 text-[12px] font-medium text-slate-800 outline-none focus:ring-0"
                                    />
                                    <span className="shrink-0 pr-3 text-[11.5px] font-medium text-slate-400">
                                        .{exportFormat}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>

                {/* Footer Strip */}
                <div className="mx-6 mt-1 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/90 px-4 py-2.5 shadow-2xs">
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-slate-200/75 bg-[#F8FAFC] px-2.5 py-1">
                            {exportFormat === 'pdf' ? (
                                <FileText className="h-3.5 w-3.5 text-rose-500" />
                            ) : (
                                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                            )}
                            {exportFormat === 'pdf' ? 'PDF' : 'Excel (CSV)'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-slate-200/75 bg-[#F8FAFC] px-2.5 py-1">
                            {exportFormat === 'pdf' ? `${pages.length} halaman` : `${filteredRows.length} baris`}
                        </span>
                        {exportFormat === 'pdf' && (
                            <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-slate-200/75 bg-[#F8FAFC] px-2.5 py-1">
                                {PAPER_SIZES[paper].label} &middot; {orientation === 'landscape' ? 'mendatar' : 'potret'}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            <X className="h-3.5 w-3.5 text-rose-500" />
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={shareViaWhatsApp}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                            <Send className="h-3.5 w-3.5" />
                            Kirim ke WA
                        </button>
                        <a
                            href={buildUrl()}
                            onClick={() => onClose()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Unduh Sekarang
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
