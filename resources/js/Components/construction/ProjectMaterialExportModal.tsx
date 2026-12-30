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
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

export interface MaterialInventoryItem {
    key: string;
    import_id?: number | null;
    material_id?: number | null;
    is_imported?: boolean;
    code: string;
    name: string;
    category: string;
    unit: string;
    total_quantity: number;
    transfer_in_qty?: number;
    transfer_out_qty?: number;
    opname_delta_qty?: number;
    current_qty?: number;
    avg_unit_price: number;
    total_value: number;
    transactions_count: number;
    first_purchase_date?: string | null;
    last_purchase_date?: string | null;
    first_purchase_date_formatted?: string | null;
    last_purchase_date_formatted?: string | null;
    last_opname_date?: string | null;
    last_opname_formatted?: string | null;
    purchase_dates_count?: number;
}

export interface ProjectMaterialMovementRow {
    id: number;
    ref_no: string;
    movement_type: 'opname' | 'transfer';
    movement_date: string;
    movement_date_formatted: string;
    material_id: number | null;
    material_name: string;
    category: string;
    unit: string;
    from_project_id: number | null;
    from_location_code: string;
    from_location_name: string;
    to_project_id: number | null;
    to_location_code: string;
    to_location_name: string;
    system_qty: number;
    actual_qty: number;
    qty_delta: number;
    notes: string | null;
    creator_name: string;
}

interface ProjectMaterialExportModalProps {
    open: boolean;
    projectId: number;
    projectCode: string;
    projectName: string;
    items: MaterialInventoryItem[];
    categoryFilter: string;
    search: string;
    onClose: () => void;
}

const SELECT_CLASS =
    'h-10 w-full cursor-pointer appearance-none rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] pr-9 pl-3.5 text-[12.5px] font-medium text-slate-800 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';

const PAPER_SIZES: Record<'a4' | 'letter' | 'legal', { w: number; h: number; label: string }> = {
    a4: { w: 794, h: 1122, label: 'A4' },
    letter: { w: 816, h: 1056, label: 'Letter' },
    legal: { w: 816, h: 1344, label: 'Legal' },
};

function slugifyFileName(raw: string): string {
    return raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function formatQtyId(val: number): string {
    return Number(val).toLocaleString('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });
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

export function ProjectMaterialExportModal({
    open,
    projectId,
    projectCode,
    projectName,
    items,
    categoryFilter,
    search,
    onClose,
}: ProjectMaterialExportModalProps) {
    const { studio } = usePage<PageProps>().props;
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';

    const defaultSlug = `rekap-material-${slugifyFileName(projectCode || String(projectId))}`;
    const [exportFormat, setExportFormat] = useState<'pdf' | 'csv'>('pdf');
    const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
    const [paper, setPaper] = useState<'a4' | 'letter' | 'legal'>('a4');
    const [fileName, setFileName] = useState(defaultSlug);
    const [zoom, setZoom] = useState(65);

    useEffect(() => {
        if (!open) return;
        setExportFormat('pdf');
        setOrientation('landscape');
        setPaper('a4');
        setFileName(`rekap-material-${slugifyFileName(projectCode || String(projectId))}`);
        setZoom(65);
    }, [open, projectCode, projectId]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [open, onClose]);

    const pages = useMemo(() => {
        const firstCount = orientation === 'landscape' ? 12 : 18;
        const nextCount = orientation === 'landscape' ? 15 : 22;

        if (items.length === 0) {
            return [[] as MaterialInventoryItem[]];
        }

        const chunks: MaterialInventoryItem[][] = [];
        chunks.push(items.slice(0, firstCount));
        let cursor = firstCount;
        while (cursor < items.length) {
            chunks.push(items.slice(cursor, cursor + nextCount));
            cursor += nextCount;
        }
        return chunks;
    }, [items, orientation]);

    const totals = useMemo(() => {
        const totalValue = items.reduce((acc, it) => acc + (it.total_value || 0), 0);
        const totalVolume = items.reduce((acc, it) => acc + (it.total_quantity || 0), 0);
        return {
            totalValue,
            totalVolume: Math.round(totalVolume * 100) / 100,
        };
    }, [items]);

    if (!open) {
        return null;
    }

    const size = PAPER_SIZES[paper];
    const baseWidth = orientation === 'landscape' ? size.h : size.w;
    const baseHeight = orientation === 'landscape' ? size.w : size.h;
    const scale = zoom / 100;
    const cleanFileName = fileName.trim().replace(/\.(pdf|csv)$/i, '') || defaultSlug;

    const buildUrl = (): string => {
        const routeName =
            exportFormat === 'pdf'
                ? 'construction.projects.materials.pdf'
                : 'construction.projects.materials.csv';

        const params: Record<string, string | number> = {
            project: projectId,
            filename: cleanFileName,
        };
        if (categoryFilter && categoryFilter !== 'all') {
            params.category = categoryFilter;
        }
        if (search.trim() !== '') {
            params.search = search.trim();
        }
        if (exportFormat === 'pdf') {
            params.orientation = orientation;
            params.paper = paper;
        }

        return route(routeName, params);
    };

    const shareViaWhatsApp = () => {
        const lines = [
            `*Rekap Material ${projectCode} · ${projectName}*`,
            `Jumlah Item: ${items.length} jenis material`,
            `Total Volume: ${formatQtyId(totals.totalVolume)}`,
            `Total Nilai: ${formatRp(totals.totalValue)}`,
        ];
        if (categoryFilter && categoryFilter !== 'all') {
            lines.push(`Filter Kategori: ${categoryFilter}`);
        }
        if (search.trim()) {
            lines.push(`Pencarian: ${search.trim()}`);
        }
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
                                Ekspor: Rekap Material {projectCode} &middot; {projectName}
                            </h3>
                            <p className="mt-0.5 text-[12px] text-slate-500">
                                Rekap material proyek dari nota pembelian, sesuai filter yang aktif. Unduh atau kirim lewat WhatsApp.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup modal ekspor"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-500 shadow-2xs transition hover:bg-slate-50 hover:text-slate-800"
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
                                {items.length} item material
                            </span>
                        </div>

                        {exportFormat === 'pdf' ? (
                            <>
                                <div className="flex-1 space-y-5 overflow-auto bg-[#F1F5F9] px-5 pt-5 pb-16">
                                    {pages.map((pageItems, pIdx) => {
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
                                                    <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <img
                                                                src={logoUrl}
                                                                alt="RIM Projects"
                                                                className="h-8 w-auto object-contain"
                                                            />
                                                            <div>
                                                                <p className="text-[13px] font-bold tracking-tight text-slate-900">
                                                                    RIM PROJECTS
                                                                </p>
                                                                <p className="text-[9.5px] text-slate-500">
                                                                    Jl Edelweiss II Blok D2-04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <span className="text-[10px] font-medium text-slate-600">
                                                            082118570531
                                                        </span>
                                                    </div>
                                                )}

                                                <h4 className="mb-3 text-[14.5px] font-bold text-slate-900">
                                                    Rekap Material {projectCode} &middot; {projectName}
                                                </h4>

                                                {(categoryFilter !== 'all' || search.trim() !== '') && isFirst && (
                                                    <p className="mb-2.5 text-[10px] text-slate-500">
                                                        Filter aktif:
                                                        {categoryFilter !== 'all' && ` Kategori ${categoryFilter}`}
                                                        {categoryFilter !== 'all' && search.trim() !== '' && ' · '}
                                                        {search.trim() !== '' && ` Pencarian "${search.trim()}"`}
                                                    </p>
                                                )}

                                                <div className="flex-1">
                                                    <table className="w-full border-collapse text-left">
                                                        <thead>
                                                            <tr className="border-y border-slate-200 bg-[#F4F6F9] text-[9.5px] font-bold tracking-wider text-slate-500 uppercase">
                                                                <th className="px-2.5 py-2">Kode</th>
                                                                <th className="px-2.5 py-2">Material</th>
                                                                <th className="px-2.5 py-2">Kategori</th>
                                                                <th className="px-2.5 py-2 text-center">Tgl Beli</th>
                                                                <th className="px-2.5 py-2 text-right">Volume</th>
                                                                <th className="px-2.5 py-2">Satuan</th>
                                                                <th className="px-2.5 py-2 text-right">Harga Rata-Rata</th>
                                                                <th className="px-2.5 py-2 text-right">Total Nilai</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100">
                                                            {pageItems.length === 0 ? (
                                                                <tr>
                                                                    <td
                                                                        colSpan={8}
                                                                        className="px-4 py-12 text-center text-slate-400"
                                                                    >
                                                                        Tidak ada data material yang sesuai filter.
                                                                    </td>
                                                                </tr>
                                                            ) : (
                                                                pageItems.map((it) => (
                                                                    <tr key={it.key}>
                                                                        <td className="px-2.5 py-2.5 font-mono text-[10px] whitespace-nowrap text-slate-600">
                                                                            {it.code}
                                                                        </td>
                                                                        <td className="px-2.5 py-2.5 font-medium text-slate-900">
                                                                            {it.name}
                                                                        </td>
                                                                        <td className="px-2.5 py-2.5 text-slate-600">
                                                                            {it.category}
                                                                        </td>
                                                                        <td className="px-2.5 py-2.5 text-center whitespace-nowrap text-slate-500">
                                                                            {it.last_purchase_date_formatted || '—'}
                                                                        </td>
                                                                        <td className="font-num px-2.5 py-2.5 text-right whitespace-nowrap text-slate-800">
                                                                            {formatQtyId(it.total_quantity)}
                                                                        </td>
                                                                        <td className="px-2.5 py-2.5 whitespace-nowrap text-slate-600">
                                                                            {it.unit}
                                                                        </td>
                                                                        <td className="font-num px-2.5 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">
                                                                            {formatRp(it.avg_unit_price)}
                                                                        </td>
                                                                        <td className="font-num px-2.5 py-2.5 text-right font-bold whitespace-nowrap text-slate-900">
                                                                            {formatRp(it.total_value)}
                                                                        </td>
                                                                    </tr>
                                                                ))
                                                            )}
                                                            {isLast && items.length > 0 && (
                                                                <tr className="border-t-2 border-slate-200 bg-slate-50/90 font-bold text-slate-900">
                                                                    <td colSpan={4} className="px-2.5 py-2.5">
                                                                        Total Keseluruhan ({items.length} Item)
                                                                    </td>
                                                                    <td className="font-num px-2.5 py-2.5 text-right whitespace-nowrap">
                                                                        {formatQtyId(totals.totalVolume)}
                                                                    </td>
                                                                    <td colSpan={2} />
                                                                    <td className="font-num px-2.5 py-2.5 text-right whitespace-nowrap">
                                                                        {formatRp(totals.totalValue)}
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </div>

                                                <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-[9.5px] text-slate-400">
                                                    <span>
                                                        Rekap Material {projectCode} &middot; {projectName}
                                                    </span>
                                                    <span>
                                                        Halaman {pIdx + 1} dari {pages.length}
                                                    </span>
                                                </div>
                                            </ScaledSheet>
                                        );
                                    })}
                                </div>

                                {/* Floating Zoom Bar */}
                                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
                                    <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 text-[11.5px] font-semibold text-slate-700 shadow-lg backdrop-blur-xs">
                                        <button
                                            type="button"
                                            onClick={() => setZoom((z) => Math.max(35, z - 10))}
                                            aria-label="Perkecil pratinjau"
                                            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                        >
                                            <Minus className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="font-num min-w-[42px] text-center">{zoom}%</span>
                                        <button
                                            type="button"
                                            onClick={() => setZoom((z) => Math.min(125, z + 10))}
                                            aria-label="Perbesar pratinjau"
                                            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                        </button>
                                        <span className="mx-0.5 h-3.5 w-px bg-slate-200" />
                                        <button
                                            type="button"
                                            onClick={() => setZoom(orientation === 'landscape' ? 65 : 75)}
                                            title="Sesuaikan lebar"
                                            className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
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
                                                <th className="px-3 py-2">Kode</th>
                                                <th className="px-3 py-2">Material</th>
                                                <th className="px-3 py-2">Kategori</th>
                                                <th className="px-3 py-2">Tgl Beli</th>
                                                <th className="px-3 py-2 text-right">Volume</th>
                                                <th className="px-3 py-2">Satuan</th>
                                                <th className="px-3 py-2 text-right">Harga Rata-Rata</th>
                                                <th className="px-3 py-2 text-right">Total Nilai</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {items.slice(0, 50).map((it) => (
                                                <tr key={it.key}>
                                                    <td className="px-3 py-2 font-mono text-[10.5px] text-slate-600">{it.code}</td>
                                                    <td className="px-3 py-2 font-medium text-slate-900">{it.name}</td>
                                                    <td className="px-3 py-2 text-slate-600">{it.category}</td>
                                                    <td className="px-3 py-2 whitespace-nowrap text-slate-500">
                                                        {it.last_purchase_date_formatted || '—'}
                                                    </td>
                                                    <td className="font-num px-3 py-2 text-right">{formatQtyId(it.total_quantity)}</td>
                                                    <td className="px-3 py-2 text-slate-600">{it.unit}</td>
                                                    <td className="font-num px-3 py-2 text-right">{formatRp(it.avg_unit_price)}</td>
                                                    <td className="font-num px-3 py-2 text-right font-bold">{formatRp(it.total_value)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    {items.length > 50 && (
                                        <div className="border-t border-slate-100 bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-500">
                                            Menampilkan 50 baris pertama dari {items.length} baris. Seluruh data akan disertakan saat diunduh.
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Right: Pengaturan */}
                    <aside className="flex w-full shrink-0 flex-col rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs lg:w-[270px]">
                        <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-[13px] font-bold text-slate-800">
                            <span className="h-2 w-2 rounded-full bg-violet-500" />
                            Pengaturan
                        </h4>

                        <div className="space-y-4">
                            <div>
                                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">
                                    Format
                                </label>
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
                                <>
                                    <div>
                                        <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">
                                            Orientasi
                                        </label>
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
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">
                                            Ukuran Kertas
                                        </label>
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
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                </>
                            )}

                            <div>
                                <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">
                                    Nama File
                                </label>
                                <div className="flex h-10 items-center overflow-hidden rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15">
                                    <input
                                        type="text"
                                        value={fileName}
                                        onChange={(e) => setFileName(e.target.value)}
                                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3.5 text-[12.5px] font-medium text-slate-800 outline-none focus:ring-0"
                                    />
                                    <span className="shrink-0 pr-3 text-[12px] font-medium text-slate-400">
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
                            {exportFormat === 'pdf' ? `${pages.length} halaman` : `${items.length} baris`}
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
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <X className="h-3.5 w-3.5 text-rose-500" />
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={shareViaWhatsApp}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                            <Send className="h-3.5 w-3.5" />
                            Kirim ke WA
                        </button>
                        <a
                            href={buildUrl()}
                            onClick={() => onClose()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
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
