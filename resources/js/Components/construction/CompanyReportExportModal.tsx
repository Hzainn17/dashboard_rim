import * as React from 'react';
import { useEffect, useState } from 'react';
import {
    ChevronDown,
    Download,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    Loader2,
    X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CompanyReportId, findReportMeta } from './companyReportsTypes';

interface CompanyReportExportModalProps {
    open: boolean;
    reportId: CompanyReportId;
    startDate: string;
    endDate: string;
    projectId: number | null;
    projectLabel: string;
    pphRate: number;
    onClose: () => void;
}

const SELECT_CLASS =
    'h-10 w-full cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-9 pl-3.5 text-xs font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200 bg-slate-50 px-3.5 text-xs font-medium text-slate-800 outline-none transition hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

export function CompanyReportExportModal({
    open,
    reportId,
    startDate,
    endDate,
    projectId,
    projectLabel,
    pphRate,
    onClose,
}: CompanyReportExportModalProps) {
    const meta = findReportMeta(reportId);
    const [format, setFormat] = useState<'pdf' | 'csv'>('pdf');
    const [paper, setPaper] = useState<'a4' | 'letter' | 'legal'>('a4');
    const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(meta.defaultOrientation);
    const [filename, setFilename] = useState(`laporan-${reportId}-${endDate}`);
    const [iframeLoading, setIframeLoading] = useState(true);

    useEffect(() => {
        if (!open) return;
        setFormat('pdf');
        setPaper('a4');
        setOrientation(meta.defaultOrientation);
        setFilename(`laporan-${reportId}-${endDate}`);
        setIframeLoading(true);
    }, [open, reportId, meta.defaultOrientation, endDate]);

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

    const baseParams: Record<string, string | number> = {
        type: reportId,
        start_date: startDate,
        end_date: endDate,
        pph_rate: pphRate,
        paper,
        orientation,
        filename: filename.trim() || `laporan-${reportId}-${endDate}`,
    };
    if (projectId !== null) {
        baseParams.project_id = projectId;
    }

    const previewUrl = route('construction.reports.pdf', { ...baseParams, inline: 1 });
    const downloadUrl =
        format === 'pdf'
            ? route('construction.reports.pdf', baseParams)
            : route('construction.reports.csv', baseParams);

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[90vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <FileText className="h-4.5 w-4.5" />
                        </span>
                        <div>
                            <h2 className="text-[15px] font-bold text-slate-900">
                                Ekspor Laporan: {meta.title}
                            </h2>
                            <p className="text-[11.5px] text-slate-500">
                                Pratinjau dokumen sesuai periode {startDate} s/d {endDate} · {projectLabel}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Body: Left Preview + Right Settings */}
                <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                    <div className="relative flex min-h-0 flex-1 items-center justify-center bg-slate-100 p-4">
                        {format === 'pdf' ? (
                            <>
                                {iframeLoading && (
                                    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100/90 text-xs font-semibold text-slate-600">
                                        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                                        Memuat pratinjau PDF...
                                    </div>
                                )}
                                <iframe
                                    key={previewUrl}
                                    src={previewUrl}
                                    title={`Pratinjau ${meta.title}`}
                                    onLoad={() => setIframeLoading(false)}
                                    className="h-full w-full rounded-xl border border-slate-200/80 bg-white shadow-sm"
                                />
                            </>
                        ) : (
                            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
                                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                                    <FileSpreadsheet className="h-7 w-7" />
                                </span>
                                <h3 className="mt-4 text-base font-bold text-slate-900">
                                    Siap Diunduh dalam Format CSV
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                    File <strong>{filename.trim() || `laporan-${reportId}-${endDate}`}.csv</strong> akan
                                    diekspor lengkap dengan encoding UTF-8 BOM sehingga langsung rapi saat dibuka di
                                    Microsoft Excel atau Google Sheets.
                                </p>
                                <div className="mt-5 space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-left text-xs">
                                    <div className="flex justify-between gap-2">
                                        <span className="text-slate-500">Laporan</span>
                                        <span className="font-semibold text-slate-800">{meta.title}</span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span className="text-slate-500">Periode</span>
                                        <span className="font-semibold text-slate-800">
                                            {startDate} s/d {endDate}
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span className="text-slate-500">Cakupan</span>
                                        <span className="truncate font-semibold text-slate-800">{projectLabel}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="flex w-full shrink-0 flex-col justify-between border-t border-slate-200 bg-white p-5 lg:w-[300px] lg:border-t-0 lg:border-l">
                        <div className="space-y-4">
                            <div>
                                <p className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                                    Format File
                                </p>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFormat('pdf');
                                            setIframeLoading(true);
                                        }}
                                        className={cn(
                                            'inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] border text-xs font-semibold transition',
                                            format === 'pdf'
                                                ? 'border-blue-500 bg-blue-50 text-blue-700'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                                        )}
                                    >
                                        <FileText className="h-3.5 w-3.5" />
                                        PDF
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormat('csv')}
                                        className={cn(
                                            'inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] border text-xs font-semibold transition',
                                            format === 'csv'
                                                ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                                                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                                        )}
                                    >
                                        <FileSpreadsheet className="h-3.5 w-3.5" />
                                        CSV / Excel
                                    </button>
                                </div>
                            </div>

                            {format === 'pdf' && (
                                <>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Ukuran Kertas
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={paper}
                                                onChange={(e) => {
                                                    setPaper(e.target.value as typeof paper);
                                                    setIframeLoading(true);
                                                }}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="a4">A4 (210 × 297 mm)</option>
                                                <option value="letter">Letter</option>
                                                <option value="legal">Legal</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Orientasi Halaman
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={orientation}
                                                onChange={(e) => {
                                                    setOrientation(e.target.value as typeof orientation);
                                                    setIframeLoading(true);
                                                }}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="portrait">Portrait (Tegak)</option>
                                                <option value="landscape">Landscape (Melebar)</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                </>
                            )}

                            <div>
                                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                    Nama File
                                </label>
                                <input
                                    type="text"
                                    value={filename}
                                    onChange={(e) => setFilename(e.target.value)}
                                    className={INPUT_CLASS}
                                />
                                <p className="mt-1 text-[10.5px] text-slate-400">
                                    Ekstensi <strong>.{format}</strong> ditambahkan otomatis.
                                </p>
                            </div>
                        </div>

                        <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
                            <a
                                href={downloadUrl}
                                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                            >
                                <Download className="h-3.5 w-3.5" />
                                Unduh {format.toUpperCase()}
                            </a>
                            {format === 'pdf' && (
                                <a
                                    href={previewUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Buka di Tab Baru
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
