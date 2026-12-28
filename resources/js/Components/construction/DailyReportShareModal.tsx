import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import {
    Box,
    Building2,
    Check,
    ChevronDown,
    Copy,
    Download,
    ExternalLink,
    FileText,
    Minus,
    MoveHorizontal,
    Plus,
    Send,
    Users,
    X,
} from 'lucide-react';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';
import { DailyReportRow } from './types';

interface DailyReportShareModalProps {
    report: DailyReportRow | null;
    projectId: number;
    projectCode: string;
    projectName: string;
    onClose: () => void;
}

const ID_MONTHS_LONG = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];

function formatDateLongIndo(iso: string): string {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return iso || '-';
    }
    const [y, m, d] = iso.split('-').map(Number);
    return `${String(d).padStart(2, '0')} ${ID_MONTHS_LONG[m - 1] ?? ''} ${y}`;
}

function getWeatherLabel(key: string): string {
    switch (key) {
        case 'cerah':
            return 'Cerah';
        case 'berawan':
            return 'Mendung';
        case 'hujan_ringan':
            return 'Hujan';
        case 'hujan_deras':
            return 'Hujan Lebat';
        default:
            return key || '-';
    }
}

function getInitials(name: string): string {
    return name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() ?? '')
        .join('') || 'RK';
}

export function DailyReportShareModal({
    report,
    projectId,
    projectCode,
    projectName,
    onClose,
}: DailyReportShareModalProps) {
    const { studio } = usePage<PageProps>().props;
    const logoUrl = studio?.logo_url || '/rim-projects-logo.png';

    const [audience, setAudience] = useState<'client' | 'company'>('client');
    const [zoom, setZoom] = useState(75);
    const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
    const [shareMenuOpen, setShareMenuOpen] = useState(false);
    const [copied, setCopied] = useState(false);

    const downloadMenuRef = useRef<HTMLDivElement>(null);
    const shareMenuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!report) {
            return;
        }
        setAudience('client');
        setZoom(75);
        setDownloadMenuOpen(false);
        setShareMenuOpen(false);
        setCopied(false);
    }, [report]);

    useEffect(() => {
        if (!downloadMenuOpen && !shareMenuOpen) {
            return;
        }
        const handleOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (downloadMenuRef.current && !downloadMenuRef.current.contains(target)) {
                setDownloadMenuOpen(false);
            }
            if (shareMenuRef.current && !shareMenuRef.current.contains(target)) {
                setShareMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        return () => document.removeEventListener('mousedown', handleOutside);
    }, [downloadMenuOpen, shareMenuOpen]);

    useEffect(() => {
        if (!report) {
            return;
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [report, onClose]);

    const workItems = useMemo(() => (Array.isArray(report?.work_items) ? report.work_items : []), [report]);
    const photos = useMemo(() => (Array.isArray(report?.photos) ? report.photos : []), [report]);
    const purchaseInvoices = useMemo(
        () => report?.auto_snapshot?.purchases?.invoices ?? [],
        [report],
    );

    const generalPhotos = useMemo(
        () =>
            photos.filter(
                (p) =>
                    p.work_item_index === null ||
                    p.work_item_index === undefined ||
                    !workItems[p.work_item_index],
            ),
        [photos, workItems],
    );

    const estimatedPages = useMemo(() => {
        const score =
            workItems.length * 1.4 +
            photos.length * 0.45 +
            (audience === 'company' ? purchaseInvoices.length * 0.35 + 1 : 0);
        return Math.max(1, Math.ceil(score / 6));
    }, [workItems.length, photos.length, purchaseInvoices.length, audience]);

    if (!report) {
        return null;
    }

    const att = report.auto_snapshot?.attendance;
    const presentCount = (att?.present_count ?? 0) + (att?.half_day_count ?? 0);
    const sickCount = att?.sick_count ?? 0;
    const permitCount = att?.permit_count ?? 0;
    const absentCount = att?.absent_count ?? 0;

    const reportDateLong = formatDateLongIndo(report.report_date);
    const weatherLabel = getWeatherLabel(report.weather_morning);
    const initials = getInitials(report.creator_name || 'Admin');

    const pdfUrl = (targetAudience: 'client' | 'company', inline = false) =>
        route('construction.projects.daily-reports.pdf', {
            project: projectId,
            report: report.id,
            audience: targetAudience,
            ...(inline ? { inline: 1 } : {}),
        });

    const summaryText = (() => {
        const lines = [
            `*Daily Report (LHP) — ${projectCode}*`,
            `Proyek: ${projectName}`,
            `Tanggal: ${reportDateLong}`,
            `Cuaca: ${weatherLabel}`,
            `Kehadiran: ${presentCount} Hadir · ${sickCount} Sakit · ${permitCount} Izin · ${absentCount} Alpa`,
            '',
            '*Pekerjaan:*',
            ...(workItems.length > 0
                ? workItems.map((wi, idx) => `${idx + 1}. ${wi.title}`)
                : [report.work_summary]),
        ];
        if (audience === 'company' && purchaseInvoices.length > 0) {
            lines.push('', '*Pembelian Material:*');
            purchaseInvoices.forEach((inv) => {
                lines.push(`- ${inv.supplier_name}: ${formatRp(inv.total_amount)}`);
            });
        }
        if (report.issues) {
            lines.push('', `*Kendala:* ${report.issues}`);
        }
        if (report.tomorrow_plan) {
            lines.push('', `*Catatan:* ${report.tomorrow_plan}`);
        }
        lines.push('', `Penginput: ${report.creator_name}`);
        return lines.join('\n');
    })();

    const handleCopySummary = async () => {
        try {
            await navigator.clipboard.writeText(summaryText);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Fallback silently if clipboard denied
        }
        setShareMenuOpen(false);
    };

    const handleShareWhatsApp = () => {
        const url = `https://wa.me/?text=${encodeURIComponent(summaryText)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        setShareMenuOpen(false);
    };

    const scale = zoom / 100;
    const basePaperWidth = 794; // A4 width at 96dpi
    const basePaperMinHeight = 1123; // A4 height at 96dpi

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-[#EDF1F7] shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-3 px-6 py-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-2xs">
                            <Download className="h-4 w-4" />
                        </span>
                        <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                            Bagikan: Daily Report (LHP)
                        </h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup pratinjau"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Inner Preview Card */}
                <div className="relative mx-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {/* Sub-header Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-5 py-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                            <Box className="h-4 w-4 text-orange-500" />
                            <span>Pratinjau</span>
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-50 p-0.5">
                            <button
                                type="button"
                                onClick={() => setAudience('client')}
                                className={cn(
                                    'rounded-full px-3 py-1 text-[11px] font-semibold transition',
                                    audience === 'client'
                                        ? 'bg-white text-slate-800 shadow-2xs ring-1 ring-slate-200/80'
                                        : 'text-slate-500 hover:text-slate-800',
                                )}
                            >
                                Versi Klien &middot; tanpa pembelian material
                            </button>
                            <button
                                type="button"
                                onClick={() => setAudience('company')}
                                className={cn(
                                    'rounded-full px-3 py-1 text-[11px] font-semibold transition',
                                    audience === 'company'
                                        ? 'bg-[#0F2744] text-amber-200 shadow-2xs'
                                        : 'text-slate-500 hover:text-slate-800',
                                )}
                            >
                                Versi Perusahaan &middot; lengkap
                            </button>
                        </div>
                    </div>

                    {/* Scrollable A4 Canvas */}
                    <div className="relative flex-1 overflow-auto bg-[#F1F5F9] px-6 py-7 pb-20">
                        <div
                            className="mx-auto transition-[width,height] duration-150"
                            style={{
                                width: Math.round(basePaperWidth * scale),
                                minHeight: Math.round(basePaperMinHeight * scale),
                            }}
                        >
                            <div
                                style={{
                                    width: basePaperWidth,
                                    minHeight: basePaperMinHeight,
                                    transform: `scale(${scale})`,
                                    transformOrigin: 'top left',
                                }}
                                className="rounded-lg border border-slate-200/70 bg-white px-10 py-9 text-slate-800 shadow-[0_8px_30px_-8px_rgba(15,23,42,0.12)]"
                            >
                                {/* PDF Header */}
                                <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
                                    <div className="flex items-center gap-3.5">
                                        <img
                                            src={logoUrl}
                                            alt="RIM Projects"
                                            className="h-9 w-auto object-contain"
                                        />
                                        <div>
                                            <p className="text-[15px] font-extrabold tracking-tight text-slate-900">
                                                RIM PROJECTS
                                            </p>
                                            <p className="text-[10.5px] text-slate-500">
                                                Jl Edelweiss II Blok D2 -04, Komplek Permata Biru, Kel. Cinunuk, Kec. Cileunyi, Kab. Bandung
                                            </p>
                                        </div>
                                    </div>
                                    <p className="shrink-0 text-[11px] font-medium text-slate-600">
                                        082118570531
                                    </p>
                                </div>

                                {/* Title */}
                                <div className="mt-5">
                                    <h3 className="text-[15px] font-bold text-slate-900">
                                        Daily Report (LHP)
                                    </h3>
                                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                                        {projectCode} — {projectName}
                                    </p>
                                </div>

                                {/* 3 KPI Cards */}
                                <div className="mt-4 grid grid-cols-3 gap-3">
                                    <div className="rounded-xl border border-slate-200/90 px-4 py-3">
                                        <p className="text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                                            Tanggal
                                        </p>
                                        <p className="mt-1 text-[13px] font-bold text-slate-900">
                                            {reportDateLong}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/90 px-4 py-3">
                                        <p className="text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                                            Cuaca
                                        </p>
                                        <p className="mt-1 text-[13px] font-bold text-slate-900">
                                            {weatherLabel}
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-200/90 px-4 py-3">
                                        <p className="text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                                            Kehadiran
                                        </p>
                                        <div className="mt-1 flex items-start gap-4">
                                            {[
                                                { n: presentCount, l: 'HADIR' },
                                                { n: sickCount, l: 'SAKIT' },
                                                { n: permitCount, l: 'IZIN' },
                                                { n: absentCount, l: 'ALPA' },
                                            ].map((c) => (
                                                <div key={c.l}>
                                                    <p className="font-num text-[13px] leading-tight font-bold text-slate-900">
                                                        {c.n}
                                                    </p>
                                                    <p className="text-[8px] font-semibold tracking-wider text-slate-400">
                                                        {c.l}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* PEKERJAAN */}
                                <div className="mt-6">
                                    <div className="mb-3 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="h-3.5 w-1 rounded-full bg-slate-900" />
                                            <span className="text-[10.5px] font-bold tracking-wider text-slate-900 uppercase">
                                                Pekerjaan
                                            </span>
                                        </div>
                                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                            {workItems.length > 0 ? workItems.length : 1} item
                                        </span>
                                    </div>

                                    {workItems.length > 0 ? (
                                        <div className="space-y-3">
                                            {workItems.map((wi, idx) => {
                                                const before = photos.filter(
                                                    (p) => p.work_item_index === idx && p.type === 'before',
                                                );
                                                const after = photos.filter(
                                                    (p) => p.work_item_index === idx && p.type !== 'before',
                                                );
                                                return (
                                                    <div
                                                        key={idx}
                                                        className="overflow-hidden rounded-xl border border-slate-200/90"
                                                    >
                                                        <div className="flex items-center gap-2.5 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                                                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200/80 text-[10px] font-bold text-slate-700">
                                                                {idx + 1}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="text-[12.5px] font-bold text-slate-900">
                                                                    {wi.title}
                                                                </p>
                                                                {(wi.area || wi.volume) && (
                                                                    <p className="text-[10px] text-slate-500">
                                                                        {[wi.area, wi.volume].filter(Boolean).join(' · ')}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="grid grid-cols-2 divide-x divide-slate-100 px-4 py-3">
                                                            <div className="pr-3">
                                                                <p className="mb-2 flex items-center gap-1.5 text-[9.5px] font-bold tracking-wider text-slate-500 uppercase">
                                                                    <span className="h-2 w-2 rounded-full bg-slate-300" />
                                                                    Sebelum
                                                                </p>
                                                                {before.length === 0 ? (
                                                                    <span className="text-xs text-slate-400">—</span>
                                                                ) : (
                                                                    <div className="flex flex-wrap gap-2">
                                                                        {before.map((ph, pIdx) => (
                                                                            <img
                                                                                key={pIdx}
                                                                                src={ph.url}
                                                                                alt=""
                                                                                className="h-24 w-28 rounded-md border border-slate-200 object-cover"
                                                                            />
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="pl-3">
                                                                <p className="mb-2 flex items-center gap-1.5 text-[9.5px] font-bold tracking-wider text-slate-600 uppercase">
                                                                    <span className="h-2 w-2 rounded-full bg-slate-900" />
                                                                    Sesudah
                                                                </p>
                                                                {after.length === 0 ? (
                                                                    <span className="text-xs text-slate-400">—</span>
                                                                ) : (
                                                                    <div className="flex flex-wrap gap-2">
                                                                        {after.map((ph, pIdx) => (
                                                                            <img
                                                                                key={pIdx}
                                                                                src={ph.url}
                                                                                alt=""
                                                                                className="h-24 w-28 rounded-md border border-slate-200 object-cover"
                                                                            />
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <div className="rounded-xl border border-slate-200/90 px-4 py-3 text-xs text-slate-700">
                                            {report.work_summary}
                                        </div>
                                    )}

                                    {generalPhotos.length > 0 && (
                                        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200/90">
                                            <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] font-bold text-slate-700">
                                                Dokumentasi Umum
                                            </div>
                                            <div className="flex flex-wrap gap-2 px-4 py-3">
                                                {generalPhotos.map((ph, idx) => (
                                                    <img
                                                        key={idx}
                                                        src={ph.url}
                                                        alt=""
                                                        className="h-24 w-28 rounded-md border border-slate-200 object-cover"
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* PEMBELIAN MATERIAL (COMPANY ONLY) */}
                                {audience === 'company' && (
                                    <div className="mt-6">
                                        <div className="mb-2.5 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className="h-3.5 w-1 rounded-full bg-slate-900" />
                                                <span className="text-[10.5px] font-bold tracking-wider text-slate-900 uppercase">
                                                    Pembelian Material
                                                </span>
                                            </div>
                                            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                                {purchaseInvoices.length} nota
                                            </span>
                                        </div>
                                        <div className="overflow-hidden rounded-xl border border-slate-200/90">
                                            <table className="w-full text-left text-[11px]">
                                                <thead className="border-b border-slate-100 bg-slate-50 text-[9.5px] font-bold tracking-wider text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-3.5 py-2.5">Suplier</th>
                                                        <th className="px-3 py-2.5">No. Nota</th>
                                                        <th className="px-3 py-2.5">Status</th>
                                                        <th className="px-3.5 py-2.5 text-right">Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {purchaseInvoices.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={4} className="px-3.5 py-4 text-center text-slate-400">
                                                                Tidak ada pembelian material tercatat pada tanggal ini.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        purchaseInvoices.map((inv, idx) => (
                                                            <tr key={idx}>
                                                                <td className="px-3.5 py-2.5 text-slate-800">
                                                                    {inv.supplier_name}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-slate-500">
                                                                    {inv.invoice_number || '—'}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-slate-700">
                                                                    {inv.payment_type === 'credit' ? 'Tempo' : 'Paid'}
                                                                </td>
                                                                <td className="font-num px-3.5 py-2.5 text-right font-bold text-slate-900">
                                                                    {formatRp(inv.total_amount)}
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {/* KENDALA */}
                                <div className="mt-6">
                                    <p className="border-b border-slate-900 pb-1 text-[10px] font-bold tracking-wider text-slate-700 uppercase">
                                        Kendala
                                    </p>
                                    <div className="mt-2.5 border-l-2 border-slate-300 pl-2.5 text-[11.5px] whitespace-pre-line text-slate-600">
                                        {report.issues || '—'}
                                    </div>
                                </div>

                                {/* CATATAN */}
                                <div className="mt-5">
                                    <p className="border-b border-slate-900 pb-1 text-[10px] font-bold tracking-wider text-slate-700 uppercase">
                                        Catatan
                                    </p>
                                    <div className="mt-2.5 border-l-2 border-slate-300 pl-2.5 text-[11.5px] whitespace-pre-line text-slate-600">
                                        {report.tomorrow_plan || '—'}
                                    </div>
                                </div>

                                {/* PENGINPUT & FOUNDER SIGNATURE */}
                                <div className="mt-6 flex items-end justify-between gap-6 border-t border-slate-200 pt-4 text-[11px]">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-[9px] font-bold text-slate-600">
                                            {initials}
                                        </span>
                                        <span className="text-slate-500">Penginput:</span>
                                        <strong className="font-bold text-slate-900">
                                            {report.creator_name}
                                        </strong>
                                    </div>
                                    <div className="text-center text-[10px]">
                                        <p className="font-bold text-slate-800">FOUNDER</p>
                                        <div className="relative mx-auto my-1 h-[82px] w-[160px]">
                                            <img
                                                src={route('construction.brand-asset', 'rim-stamp.png')}
                                                alt="Cap RIM Projects"
                                                className="pointer-events-none absolute top-[12px] left-[24px] h-[58px] w-[112px] object-contain opacity-72 select-none"
                                            />
                                            <img
                                                src={route('construction.brand-asset', 'rim-signature.png')}
                                                alt="TTD Rahman Hakim"
                                                className="pointer-events-none absolute top-[1px] left-[52px] h-[80px] w-[57px] object-contain select-none"
                                            />
                                        </div>
                                        <p className="mx-auto min-w-[140px] border-t border-slate-400 pt-1 font-bold text-slate-900">
                                            Rahman Hakim
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Floating Zoom Toolbar */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                        <div className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 shadow-lg backdrop-blur-sm">
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.max(50, z - 10))}
                                aria-label="Perkecil"
                                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                            >
                                <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-num min-w-[44px] text-center text-xs font-bold text-slate-800">
                                {zoom}%
                            </span>
                            <button
                                type="button"
                                onClick={() => setZoom((z) => Math.min(125, z + 10))}
                                aria-label="Perbesar"
                                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                            >
                                <Plus className="h-3.5 w-3.5" />
                            </button>
                            <span className="mx-0.5 h-4 w-px bg-slate-200" />
                            <button
                                type="button"
                                onClick={() => setZoom(75)}
                                title="Sesuaikan tampilan (75%)"
                                aria-label="Reset zoom"
                                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
                            >
                                <MoveHorizontal className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            <FileText className="h-3 w-3 text-rose-500" />
                            PDF
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            <FileText className="h-3 w-3 text-slate-400" />
                            {estimatedPages} halaman
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                            A4 &middot; tegak
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            Tutup
                        </button>

                        {/* Unduh Dropdown */}
                        <div ref={downloadMenuRef} className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setDownloadMenuOpen((v) => !v);
                                    setShareMenuOpen(false);
                                }}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                            >
                                <Download className="h-3.5 w-3.5 text-slate-500" />
                                Unduh
                                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                            </button>
                            {downloadMenuOpen && (
                                <div className="absolute right-0 bottom-11 z-50 w-60 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl">
                                    <a
                                        href={pdfUrl('client')}
                                        onClick={() => setDownloadMenuOpen(false)}
                                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800"
                                    >
                                        <Users className="h-4 w-4 shrink-0 text-emerald-600" />
                                        <div>
                                            <p className="font-bold">PDF — Versi Klien</p>
                                            <p className="text-[10.5px] text-slate-400">Tanpa pembelian material</p>
                                        </div>
                                    </a>
                                    <a
                                        href={pdfUrl('company')}
                                        onClick={() => setDownloadMenuOpen(false)}
                                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-amber-50 hover:text-amber-900"
                                    >
                                        <Building2 className="h-4 w-4 shrink-0 text-amber-600" />
                                        <div>
                                            <p className="font-bold">PDF — Versi Perusahaan</p>
                                            <p className="text-[10.5px] text-slate-400">Lengkap dengan nota belanja</p>
                                        </div>
                                    </a>
                                </div>
                            )}
                        </div>

                        {/* Bagikan Dropdown */}
                        <div ref={shareMenuRef} className="relative">
                            <button
                                type="button"
                                onClick={() => {
                                    setShareMenuOpen((v) => !v);
                                    setDownloadMenuOpen(false);
                                }}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1D63DC] to-[#0F4CB8] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                            >
                                <Send className="h-3.5 w-3.5" />
                                Bagikan
                                <ChevronDown className="h-3.5 w-3.5 text-white/80" />
                            </button>
                            {shareMenuOpen && (
                                <div className="absolute right-0 bottom-11 z-50 w-56 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl">
                                    <button
                                        type="button"
                                        onClick={handleShareWhatsApp}
                                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-800"
                                    >
                                        <Send className="h-4 w-4 text-emerald-600" />
                                        Bagikan via WhatsApp
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleCopySummary}
                                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                                    >
                                        {copied ? (
                                            <Check className="h-4 w-4 text-emerald-600" />
                                        ) : (
                                            <Copy className="h-4 w-4 text-slate-500" />
                                        )}
                                        {copied ? 'Ringkasan Disalin!' : 'Salin Ringkasan Teks'}
                                    </button>
                                    <div className="my-1 border-t border-slate-100" />
                                    <a
                                        href={pdfUrl(audience, true)}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={() => setShareMenuOpen(false)}
                                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-blue-600 transition hover:bg-blue-50"
                                    >
                                        <ExternalLink className="h-4 w-4" />
                                        Buka PDF di Tab Baru
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
