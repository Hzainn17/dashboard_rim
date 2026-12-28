import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Calendar,
    Camera,
    ClipboardList,
    Cloud,
    CloudRain,
    CloudSun,
    Edit3,
    Eye,
    FileText,
    Info,
    LayoutGrid,
    Plus,
    Search,
    Send,
    ShoppingCart,
    Sun,
    Trash2,
    User,
    Users,
    X,
} from 'lucide-react';
import { ImageLightbox, LightboxImage } from '@/Components/ImageLightbox';
import { formatCompactRp, formatRp, WEATHER_META } from '@/lib/construction';
import { cn } from '@/lib/utils';
import {
    DailyReportPhoto,
    DailyReportPurchaseInvoice,
    DailyReportRow,
    DailyReportWorkItem,
    WorkerAttendanceRow,
} from './types';

interface PurchaseSummaryInput {
    purchase_date?: string;
    total_amount: number;
    supplier_name: string;
    items: Array<{ material_name: string; quantity: number; unit: string; total_price: number }>;
}

interface ProjectDailyReportsTabProps {
    projectId: number;
    projectCode: string;
    projectName: string;
    projectProgressPercent: number;
    todayIso: string;
    initialReportId?: number | null;
    dailyReports: DailyReportRow[];
    workerAttendances: WorkerAttendanceRow[];
    purchases: PurchaseSummaryInput[];
    onBackToHub?: () => void;
    onOpenAttendanceTab?: () => void;
    onOpenPurchasesTab?: () => void;
}

interface NewPhotoDraft {
    file: File;
    previewUrl: string;
    type: 'before' | 'after' | 'progress';
    caption: string;
    work_item_index: number | null;
}

const PHOTO_TYPE_LABELS: Record<'before' | 'after' | 'progress', { label: string; badgeClass: string }> = {
    before: { label: 'Sebelum', badgeClass: 'bg-amber-500 text-white' },
    after: { label: 'Sesudah', badgeClass: 'bg-emerald-600 text-white' },
    progress: { label: 'Progres', badgeClass: 'bg-blue-600 text-white' },
};

function getWeatherTheme(weather: string) {
    if (weather === 'cerah') {
        return {
            Icon: Sun,
            cardBg: 'bg-gradient-to-b from-amber-50/90 via-white to-white hover:border-amber-300',
            iconBox: 'bg-amber-400 text-white',
            label: 'Cerah',
        };
    }
    if (weather === 'berawan') {
        return {
            Icon: Cloud,
            cardBg: 'bg-gradient-to-b from-sky-50/90 via-white to-white hover:border-sky-300',
            iconBox: 'bg-sky-400 text-white',
            label: 'Berawan',
        };
    }
    if (weather === 'hujan_deras') {
        return {
            Icon: CloudRain,
            cardBg: 'bg-gradient-to-b from-blue-100/80 via-white to-white hover:border-blue-300',
            iconBox: 'bg-blue-600 text-white',
            label: 'Hujan Deras',
        };
    }
    if (weather === 'hujan_ringan') {
        return {
            Icon: CloudRain,
            cardBg: 'bg-gradient-to-b from-blue-50/90 via-white to-white hover:border-blue-300',
            iconBox: 'bg-blue-500 text-white',
            label: 'Hujan Ringan',
        };
    }
    return {
        Icon: CloudSun,
        cardBg: 'bg-gradient-to-b from-slate-50 via-white to-white hover:border-slate-300',
        iconBox: 'bg-sky-500 text-white',
        label: WEATHER_META[weather]?.label ?? weather,
    };
}

const ATTENDANCE_STATUS_LABELS: Record<string, { label: string; className: string }> = {
    present: { label: 'Hadir', className: 'bg-emerald-50 text-emerald-700' },
    half_day: { label: '1/2 Hari', className: 'bg-amber-50 text-amber-800' },
    sick: { label: 'Sakit', className: 'bg-violet-50 text-violet-700' },
    permit: { label: 'Izin', className: 'bg-sky-50 text-sky-700' },
    absent: { label: 'Alpa', className: 'bg-rose-50 text-rose-700' },
};

export function ProjectDailyReportsTab({
    projectId,
    projectCode,
    projectName,
    projectProgressPercent,
    todayIso,
    initialReportId = null,
    dailyReports,
    workerAttendances,
    purchases,
    onBackToHub,
    onOpenAttendanceTab,
    onOpenPurchasesTab,
}: ProjectDailyReportsTabProps) {
    const [selectedReportId, setSelectedReportId] = useState<number | null>(initialReportId);
    const [searchQuery, setSearchQuery] = useState('');
    const [weatherFilter, setWeatherFilter] = useState('all');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);

    const [reportDate, setReportDate] = useState(todayIso);
    const [reportStatus, setReportStatus] = useState<'draft' | 'final'>('final');
    const [weatherMorning, setWeatherMorning] = useState('cerah');
    const [weatherAfternoon, setWeatherAfternoon] = useState('cerah');
    const [progressPercent, setProgressPercent] = useState<string>(String(projectProgressPercent));
    const [syncProgress, setSyncProgress] = useState(true);
    const [workSummary, setWorkSummary] = useState('');
    const [workItems, setWorkItems] = useState<DailyReportWorkItem[]>([]);
    const [issues, setIssues] = useState('');
    const [tomorrowPlan, setTomorrowPlan] = useState('');
    const [existingPhotos, setExistingPhotos] = useState<DailyReportPhoto[]>([]);
    const [newPhotos, setNewPhotos] = useState<NewPhotoDraft[]>([]);

    const [lightboxState, setLightboxState] = useState<{ images: LightboxImage[]; index: number } | null>(null);
    const [selectedInvoice, setSelectedInvoice] = useState<DailyReportPurchaseInvoice | null>(null);

    useEffect(() => {
        if (initialReportId) {
            setSelectedReportId(initialReportId);
        }
    }, [initialReportId]);

    const selectedReport = useMemo(
        () => dailyReports.find((r) => r.id === selectedReportId) ?? null,
        [dailyReports, selectedReportId],
    );

    const dominantWeather = useMemo(() => {
        if (dailyReports.length === 0) return '-';
        const recent = dailyReports.slice(0, 7);
        const counts = new Map<string, number>();
        recent.forEach((r) => {
            counts.set(r.weather_morning, (counts.get(r.weather_morning) ?? 0) + 1);
        });
        let best = '';
        let bestCount = 0;
        counts.forEach((c, k) => {
            if (c > bestCount) {
                best = k;
                bestCount = c;
            }
        });
        return best ? (WEATHER_META[best]?.label ?? best) : '-';
    }, [dailyReports]);

    const filteredReports = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return dailyReports.filter((rep) => {
            if (
                weatherFilter !== 'all' &&
                rep.weather_morning !== weatherFilter &&
                rep.weather_afternoon !== weatherFilter
            ) {
                return false;
            }
            if (!q) return true;
            return (
                rep.ref_no.toLowerCase().includes(q) ||
                rep.report_date_formatted.toLowerCase().includes(q) ||
                (rep.report_date_short || '').toLowerCase().includes(q) ||
                (rep.report_day_name || '').toLowerCase().includes(q) ||
                rep.work_summary.toLowerCase().includes(q)
            );
        });
    }, [dailyReports, searchQuery, weatherFilter]);

    const openCreateModal = () => {
        setEditingId(null);
        setReportDate(todayIso);
        setReportStatus('final');
        setWeatherMorning('cerah');
        setWeatherAfternoon('cerah');
        setProgressPercent(String(projectProgressPercent));
        setSyncProgress(true);
        setWorkSummary('');
        setWorkItems([{ title: '', area: '', volume: '', status: 'proses', notes: '' }]);
        setIssues('');
        setTomorrowPlan('');
        setExistingPhotos([]);
        setNewPhotos([]);
        setModalOpen(true);
    };

    const openEditModal = (rep: DailyReportRow) => {
        setEditingId(rep.id);
        setReportDate(rep.report_date);
        setReportStatus(rep.status || 'final');
        setWeatherMorning(rep.weather_morning);
        setWeatherAfternoon(rep.weather_afternoon);
        setProgressPercent(rep.progress_percent !== null ? String(rep.progress_percent) : String(projectProgressPercent));
        setSyncProgress(false);
        setWorkSummary(rep.work_summary);
        setWorkItems(
            rep.work_items?.length
                ? rep.work_items.map((w) => ({ ...w, notes: w.notes ?? '' }))
                : [{ title: '', area: '', volume: '', status: 'proses', notes: '' }],
        );
        setIssues(rep.issues ?? '');
        setTomorrowPlan(rep.tomorrow_plan ?? '');
        setExistingPhotos(rep.photos ?? []);
        setNewPhotos([]);
        setModalOpen(true);
    };

    const livePreview = useMemo(() => {
        const atts = workerAttendances.filter((a) => a.attendance_date === reportDate);
        const present = atts.filter((a) => a.status === 'present' || a.status === 'half_day').length;
        const wage = atts.reduce((s, a) => s + a.total_wage, 0);
        const dayPurchases = purchases.filter((p) => p.purchase_date === reportDate);
        const spend = dayPurchases.reduce((s, p) => s + p.total_amount, 0);
        return { present, wage, purchasesCount: dayPurchases.length, spend };
    }, [reportDate, workerAttendances, purchases]);

    const handleAddFiles = (
        e: React.ChangeEvent<HTMLInputElement>,
        defaultType: 'before' | 'after' | 'progress',
        workItemIndex: number | null = null,
    ) => {
        const files = Array.from(e.target.files ?? []);
        if (files.length === 0) return;
        const mapped = files.map<NewPhotoDraft>((file) => ({
            file,
            previewUrl: URL.createObjectURL(file),
            type: defaultType,
            caption: '',
            work_item_index: workItemIndex,
        }));
        setNewPhotos((prev) => [...prev, ...mapped]);
        e.target.value = '';
    };

    const toggleReportStatus = (rep: DailyReportRow) => {
        const nextStatus = (rep.status || 'final') === 'final' ? 'draft' : 'final';
        router.patch(
            route('construction.projects.daily-reports.status', [projectId, rep.id]),
            { status: nextStatus },
            { preserveScroll: true },
        );
    };

    const handleDeleteReport = (rep: DailyReportRow) => {
        if (confirm(`Hapus Laporan Harian ${rep.ref_no}?`)) {
            router.delete(route('construction.projects.daily-reports.destroy', [projectId, rep.id]), {
                preserveScroll: true,
                onSuccess: () => {
                    if (selectedReportId === rep.id) {
                        setSelectedReportId(null);
                    }
                },
            });
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!workSummary.trim()) return;

        const formData = new FormData();
        if (editingId) formData.append('report_id', String(editingId));
        formData.append('report_date', reportDate);
        formData.append('status', reportStatus);
        formData.append('weather_morning', weatherMorning);
        formData.append('weather_afternoon', weatherAfternoon);
        if (progressPercent !== '') formData.append('progress_percent', progressPercent);
        formData.append('sync_project_progress', syncProgress ? '1' : '0');
        formData.append('work_summary', workSummary);
        formData.append('issues', issues);
        formData.append('tomorrow_plan', tomorrowPlan);

        workItems
            .filter((wi) => wi.title.trim() !== '')
            .forEach((wi, idx) => {
                formData.append(`work_items[${idx}][title]`, wi.title);
                if (wi.area) formData.append(`work_items[${idx}][area]`, wi.area);
                if (wi.volume) formData.append(`work_items[${idx}][volume]`, wi.volume);
                formData.append(`work_items[${idx}][status]`, wi.status);
                if (wi.notes) formData.append(`work_items[${idx}][notes]`, wi.notes);
            });

        existingPhotos.forEach((ph, idx) => {
            formData.append(`existing_photos[${idx}][type]`, ph.type);
            formData.append(`existing_photos[${idx}][url]`, ph.url);
            if (ph.caption) formData.append(`existing_photos[${idx}][caption]`, ph.caption);
            if (ph.work_item_index !== null && ph.work_item_index !== undefined) {
                formData.append(`existing_photos[${idx}][work_item_index]`, String(ph.work_item_index));
            }
        });

        newPhotos.forEach((ph, idx) => {
            formData.append(`new_photos[${idx}]`, ph.file);
            formData.append(`new_photo_types[${idx}]`, ph.type);
            formData.append(`new_photo_captions[${idx}]`, ph.caption);
            if (ph.work_item_index !== null && ph.work_item_index !== undefined) {
                formData.append(`new_photo_work_item_indices[${idx}]`, String(ph.work_item_index));
            }
        });

        setSaving(true);
        router.post(route('construction.projects.daily-reports.store', projectId), formData, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                newPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
                setModalOpen(false);
            },
            onFinish: () => setSaving(false),
        });
    };

    const openReportGallery = (photos: DailyReportPhoto[], startIdx: number) => {
        setLightboxState({
            images: photos.map((p) => ({
                url: p.url,
                name: p.caption || undefined,
                badge: PHOTO_TYPE_LABELS[p.type]?.label ?? 'Progres',
            })),
            index: startIdx,
        });
    };

    const invoiceRows = useMemo<DailyReportPurchaseInvoice[]>(() => {
        if (!selectedReport) return [];
        if (selectedReport.auto_snapshot.purchases.invoices) {
            return selectedReport.auto_snapshot.purchases.invoices;
        }
        return selectedReport.auto_snapshot.purchases.items.map((it, idx) => ({
            id: idx,
            ref_no: '-',
            supplier_name: it.supplier_name || '-',
            invoice_number: '—',
            payment_type: 'cash',
            payment_status: 'paid',
            total_amount: it.total_price,
            receipt_url: null,
            items: [
                {
                    material_name: it.material_name,
                    quantity: it.quantity,
                    unit: it.unit,
                    unit_price: it.quantity > 0 ? Math.round(it.total_price / it.quantity) : it.total_price,
                    total_price: it.total_price,
                },
            ],
        }));
    }, [selectedReport]);

    return (
        <div className="space-y-5">
            {selectedReport ? (
                /* VIEW B: DETAIL DAILY REPORT (LHP) — HOLSITE 2-COLUMN STICKY LAYOUT */
                (() => {
                    const weatherInfo = getWeatherTheme(selectedReport.weather_morning);
                    const WeatherIcon = weatherInfo.Icon;
                    const isFinal = (selectedReport.status || 'final') === 'final';
                    const workerRows = selectedReport.auto_snapshot.attendance.workers ?? [];
                    const hasAttendance =
                        selectedReport.auto_snapshot.attendance.total_workers_present > 0 || workerRows.length > 0;

                    return (
                        <div className="space-y-5">
                            {/* Detail Header */}
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => setSelectedReportId(null)}
                                    aria-label="Kembali ke Arsip LHP"
                                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                </button>
                                <div>
                                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                        Detail Daily Report (LHP)
                                    </h1>
                                    <p className="text-xs text-slate-500">
                                        Rincian laporan harian pekerja — pekerjaan, kehadiran, material, dan foto lapangan.
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-col items-start gap-5 lg:flex-row">
                                {/* Left Sticky Sidebar */}
                                <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-20 lg:w-[290px] xl:w-[310px]">
                                    {/* Card 1: Informasi Laporan */}
                                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                                                    <Info className="h-3.5 w-3.5" />
                                                </span>
                                                <h3 className="text-sm font-bold text-slate-900">Informasi Laporan</h3>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => toggleReportStatus(selectedReport)}
                                                title="Klik untuk mengubah status Draft / Final"
                                                className={cn(
                                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition',
                                                    isFinal
                                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
                                                        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100',
                                                )}
                                            >
                                                <span
                                                    className={cn(
                                                        'h-1.5 w-1.5 rounded-full',
                                                        isFinal ? 'bg-emerald-500' : 'bg-amber-500',
                                                    )}
                                                />
                                                {isFinal ? 'Final' : 'Draft'}
                                            </button>
                                        </div>

                                        <div>
                                            <p className="mb-1 text-[11px] font-medium text-slate-400">Proyek</p>
                                            <div className="flex items-center gap-2">
                                                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                                    {projectCode}
                                                </span>
                                                <span className="text-xs font-semibold text-slate-800 leading-snug">
                                                    {projectName}
                                                </span>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="mb-1 text-[11px] font-medium text-slate-400">Tanggal Laporan</p>
                                            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                                                <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                <span>{selectedReport.report_date_long || selectedReport.report_date_formatted}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="mb-1 text-[11px] font-medium text-slate-400">Penginput Laporan</p>
                                            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                                                <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                <span>{selectedReport.creator_name}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="mb-1 text-[11px] font-medium text-slate-400">Kondisi Cuaca</p>
                                            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
                                                <WeatherIcon className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                                                <span>{weatherInfo.label}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Card 2: Ringkasan 2x2 */}
                                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                        <div className="mb-3 flex items-center gap-2">
                                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-violet-50 text-violet-600">
                                                <LayoutGrid className="h-3.5 w-3.5" />
                                            </span>
                                            <h3 className="text-sm font-bold text-slate-900">Ringkasan</h3>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2.5">
                                            <div className="rounded-xl bg-sky-50/70 p-3">
                                                <p className="font-num text-lg font-bold text-sky-700">
                                                    {selectedReport.work_items?.length ?? 0}
                                                </p>
                                                <p className="text-[11px] font-medium text-slate-500">Pekerjaan</p>
                                            </div>
                                            <div className="rounded-xl bg-violet-50/70 p-3">
                                                <p className="font-num text-lg font-bold text-violet-700">
                                                    {selectedReport.photos?.length ?? 0}
                                                </p>
                                                <p className="text-[11px] font-medium text-slate-500">Foto</p>
                                            </div>
                                            <div className="rounded-xl bg-emerald-50/70 p-3">
                                                <p className="font-num text-lg font-bold text-emerald-700">
                                                    {selectedReport.auto_snapshot.attendance.total_workers_present}
                                                </p>
                                                <p className="text-[11px] font-medium text-slate-500">Pekerja Hadir</p>
                                            </div>
                                            <div className="rounded-xl bg-amber-50/70 p-3">
                                                <p className="font-num text-lg font-bold text-amber-700">
                                                    {selectedReport.auto_snapshot.purchases.purchases_count}
                                                </p>
                                                <p className="text-[11px] font-medium text-slate-500">Pembelian</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Card 3: Kendala & Catatan */}
                                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                        <div className="mb-3 flex items-center gap-2">
                                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                                                <AlertTriangle className="h-3.5 w-3.5" />
                                            </span>
                                            <h3 className="text-sm font-bold text-slate-900">Kendala &amp; Catatan</h3>
                                        </div>
                                        {selectedReport.issues || selectedReport.tomorrow_plan ? (
                                            <div className="space-y-3 text-xs text-slate-700">
                                                {selectedReport.issues && (
                                                    <p className="whitespace-pre-line">{selectedReport.issues}</p>
                                                )}
                                                {selectedReport.tomorrow_plan && (
                                                    <div className="border-t border-slate-100 pt-2.5">
                                                        <p className="text-[10.5px] font-bold text-slate-400 uppercase">
                                                            Rencana Besok
                                                        </p>
                                                        <p className="mt-1 whitespace-pre-line">
                                                            {selectedReport.tomorrow_plan}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="py-4 text-center">
                                                <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-200" />
                                                <p className="text-xs font-semibold text-slate-700">Belum ada catatan</p>
                                                <p className="mt-0.5 text-[11px] text-slate-400">
                                                    Kendala atau catatan lapangan akan tampil di sini.
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {/* Card 4: Actions */}
                                    <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                        <a
                                            href={route('construction.projects.daily-reports.pdf', [projectId, selectedReport.id])}
                                            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-slate-50 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                                        >
                                            <Send className="h-3.5 w-3.5" />
                                            Bagikan sebagai PDF
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(selectedReport)}
                                            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
                                        >
                                            <Edit3 className="h-3.5 w-3.5" />
                                            Edit Laporan
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteReport(selectedReport)}
                                            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-300 to-rose-500 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Hapus Laporan
                                        </button>
                                    </div>
                                </aside>

                                {/* Right Main Content Column */}
                                <div className="min-w-0 flex-1 space-y-5">
                                    {/* Card 1: Pekerjaan Hari Ini */}
                                    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                        <div className="mb-4 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                                    <ClipboardList className="h-4 w-4" />
                                                </span>
                                                <h2 className="text-sm font-bold text-slate-900">Pekerjaan Hari Ini</h2>
                                            </div>
                                            <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 font-num text-[11px] font-bold text-indigo-700">
                                                Progres: {selectedReport.progress_percent ?? projectProgressPercent}%
                                            </span>
                                        </div>

                                        {(!selectedReport.work_items || selectedReport.work_items.length === 0) ? (
                                            <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                                                {selectedReport.work_summary}
                                            </div>
                                        ) : (
                                            <div className="divide-y divide-slate-100">
                                                {selectedReport.work_items.map((wi, wiIdx) => {
                                                    const beforePhotos = (selectedReport.photos ?? []).filter(
                                                        (p) => p.work_item_index === wiIdx && p.type === 'before',
                                                    );
                                                    const afterPhotos = (selectedReport.photos ?? []).filter(
                                                        (p) => p.work_item_index === wiIdx && (p.type === 'after' || p.type === 'progress'),
                                                    );

                                                    return (
                                                        <div key={wiIdx} className={cn('space-y-3', wiIdx > 0 ? 'pt-6' : '', wiIdx < selectedReport.work_items.length - 1 ? 'pb-6' : '')}>
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="inline-flex rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-700">
                                                                    Pekerjaan {wiIdx + 1}
                                                                </span>
                                                                {(wi.area || wi.volume) && (
                                                                    <span className="text-[11px] text-slate-400">
                                                                        {[wi.area, wi.volume].filter(Boolean).join(' · ')}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="inline-block max-w-full rounded-xl bg-slate-50 px-4 py-2.5">
                                                                <p className="text-[9.5px] font-bold tracking-[0.1em] text-slate-400 uppercase">
                                                                    Uraian Pekerjaan
                                                                </p>
                                                                <p className="mt-0.5 text-sm font-bold text-slate-900">
                                                                    {wi.title}
                                                                </p>
                                                            </div>

                                                            <p className="text-xs text-slate-500">
                                                                <strong className="font-semibold text-slate-700">Catatan:</strong>{' '}
                                                                {wi.notes || '—'}
                                                            </p>

                                                            <div className="grid grid-cols-1 gap-5 pt-1 md:grid-cols-2">
                                                                <div>
                                                                    <p className="mb-2 text-[10px] font-bold tracking-[0.08em] text-slate-500 uppercase">
                                                                        Sebelum Dikerjakan
                                                                        {beforePhotos.length > 0 && (
                                                                            <span className="ml-1 font-normal lowercase text-slate-400">
                                                                                · {beforePhotos.length} foto
                                                                            </span>
                                                                        )}
                                                                    </p>
                                                                    {beforePhotos.length === 0 ? (
                                                                        <p className="text-xs italic text-slate-400">
                                                                            Tidak ada foto
                                                                        </p>
                                                                    ) : (
                                                                        <div className="grid grid-cols-1 gap-2.5">
                                                                            {beforePhotos.map((ph, idx) => (
                                                                                <button
                                                                                    key={idx}
                                                                                    type="button"
                                                                                    onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                                    className="overflow-hidden rounded-2xl border border-slate-200/80 transition hover:opacity-95"
                                                                                >
                                                                                    <img
                                                                                        src={ph.url}
                                                                                        alt={ph.caption || 'Sebelum dikerjakan'}
                                                                                        className="h-64 w-full object-cover"
                                                                                    />
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                <div>
                                                                    <p className="mb-2 text-[10px] font-bold tracking-[0.08em] text-slate-500 uppercase">
                                                                        Sudah Dikerjakan
                                                                        {afterPhotos.length > 0 && (
                                                                            <span className="ml-1 font-normal lowercase text-slate-400">
                                                                                · {afterPhotos.length} foto
                                                                            </span>
                                                                        )}
                                                                    </p>
                                                                    {afterPhotos.length === 0 ? (
                                                                        <p className="text-xs italic text-slate-400">
                                                                            Tidak ada foto
                                                                        </p>
                                                                    ) : (
                                                                        <div className="grid grid-cols-1 gap-2.5">
                                                                            {afterPhotos.map((ph, idx) => (
                                                                                <button
                                                                                    key={idx}
                                                                                    type="button"
                                                                                    onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                                    className="overflow-hidden rounded-2xl border border-slate-200/80 transition hover:opacity-95"
                                                                                >
                                                                                    <img
                                                                                        src={ph.url}
                                                                                        alt={ph.caption || 'Sudah dikerjakan'}
                                                                                        className="h-64 w-full object-cover"
                                                                                    />
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* General / Unbound Photos */}
                                        {(selectedReport.photos ?? []).some((p) => p.work_item_index === null || p.work_item_index === undefined) && (
                                            <div className="mt-6 border-t border-slate-100 pt-5">
                                                <p className="mb-2.5 text-[10px] font-bold tracking-[0.08em] text-slate-400 uppercase">
                                                    Dokumentasi Umum
                                                </p>
                                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                                    {(selectedReport.photos ?? [])
                                                        .filter((p) => p.work_item_index === null || p.work_item_index === undefined)
                                                        .map((ph, idx) => {
                                                            const badge = PHOTO_TYPE_LABELS[ph.type] ?? PHOTO_TYPE_LABELS.progress;
                                                            return (
                                                                <button
                                                                    key={idx}
                                                                    type="button"
                                                                    onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                    className="relative overflow-hidden rounded-2xl border border-slate-200"
                                                                >
                                                                    <img src={ph.url} alt="" className="h-28 w-full object-cover" />
                                                                    <span
                                                                        className={cn(
                                                                            'absolute top-2 left-2 rounded-full px-2 py-0.5 text-[9.5px] font-bold',
                                                                            badge.badgeClass,
                                                                        )}
                                                                    >
                                                                        {badge.label}
                                                                    </span>
                                                                </button>
                                                            );
                                                        })}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Card 2: Laporan Kehadiran Pekerja */}
                                    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                        <div className="mb-4 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                                    <Users className="h-4 w-4" />
                                                </span>
                                                <h2 className="text-sm font-bold text-slate-900">Laporan Kehadiran Pekerja</h2>
                                            </div>
                                            {hasAttendance && onOpenAttendanceTab && (
                                                <button
                                                    type="button"
                                                    onClick={onOpenAttendanceTab}
                                                    className="text-xs font-semibold text-slate-600 hover:text-[#12203B]"
                                                >
                                                    Buka Absensi →
                                                </button>
                                            )}
                                        </div>

                                        {!hasAttendance ? (
                                            <div className="py-8 text-center">
                                                <Users className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-800">Belum ada absensi</p>
                                                <p className="mx-auto mt-1 max-w-xs text-xs text-slate-400">
                                                    Kehadiran pekerja pada tanggal laporan ini belum dicatat di Absensi.
                                                </p>
                                                {onOpenAttendanceTab && (
                                                    <button
                                                        type="button"
                                                        onClick={onOpenAttendanceTab}
                                                        className="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                                                    >
                                                        <Users className="h-3.5 w-3.5" />
                                                        Buka Absensi
                                                    </button>
                                                )}
                                            </div>
                                        ) : workerRows.length > 0 ? (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="border-b border-slate-100 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                                        <tr>
                                                            <th className="py-2 pr-3">Nama Pekerja</th>
                                                            <th className="px-3 py-2">Peran</th>
                                                            <th className="px-3 py-2 text-center">Status</th>
                                                            <th className="px-3 py-2 text-center">Jam</th>
                                                            <th className="py-2 pl-3 text-right">Upah</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {workerRows.map((w) => {
                                                            const st = ATTENDANCE_STATUS_LABELS[w.status] ?? {
                                                                label: w.status,
                                                                className: 'bg-slate-100 text-slate-600',
                                                            };
                                                            return (
                                                                <tr key={w.id}>
                                                                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{w.worker_name}</td>
                                                                    <td className="px-3 py-2.5 text-slate-500">{w.role}</td>
                                                                    <td className="px-3 py-2.5 text-center">
                                                                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', st.className)}>
                                                                            {st.label}
                                                                        </span>
                                                                    </td>
                                                                    <td className="px-3 py-2.5 text-center font-mono text-[11px] text-slate-500">
                                                                        {w.clock_in || '-'} – {w.clock_out || '-'}
                                                                    </td>
                                                                    <td className="font-num py-2.5 pl-3 text-right font-semibold text-slate-800">
                                                                        {formatRp(w.total_wage)}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-4 gap-2 text-center text-xs">
                                                <div className="rounded-xl bg-emerald-50 p-3 font-bold text-emerald-800">
                                                    Hadir: {selectedReport.auto_snapshot.attendance.present_count + selectedReport.auto_snapshot.attendance.half_day_count}
                                                </div>
                                                <div className="rounded-xl bg-violet-50 p-3 font-bold text-violet-800">
                                                    Sakit: {selectedReport.auto_snapshot.attendance.sick_count ?? 0}
                                                </div>
                                                <div className="rounded-xl bg-sky-50 p-3 font-bold text-sky-800">
                                                    Izin: {selectedReport.auto_snapshot.attendance.permit_count}
                                                </div>
                                                <div className="rounded-xl bg-rose-50 p-3 font-bold text-rose-800">
                                                    Alpa: {selectedReport.auto_snapshot.attendance.absent_count}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Card 3: Pembelian Material */}
                                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                                        <div className="flex items-center justify-between gap-2 px-6 py-4">
                                            <div className="flex items-center gap-2.5">
                                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                                                    <ShoppingCart className="h-4 w-4" />
                                                </span>
                                                <h2 className="text-sm font-bold text-slate-900">Pembelian Material</h2>
                                            </div>
                                            {onOpenPurchasesTab && (
                                                <button
                                                    type="button"
                                                    onClick={onOpenPurchasesTab}
                                                    className="text-xs font-semibold text-slate-500 hover:text-[#12203B]"
                                                >
                                                    Kelola →
                                                </button>
                                            )}
                                        </div>

                                        {invoiceRows.length === 0 ? (
                                            <p className="border-t border-slate-100 px-6 py-8 text-center text-xs text-slate-400">
                                                Tidak ada transaksi pembelian material di tanggal ini.
                                            </p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="border-y border-slate-100 bg-slate-50/70 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                                        <tr>
                                                            <th className="px-6 py-2.5">Suplier</th>
                                                            <th className="px-4 py-2.5">No. Nota</th>
                                                            <th className="px-4 py-2.5">Status</th>
                                                            <th className="px-4 py-2.5 text-right">Total</th>
                                                            <th className="w-12 px-4 py-2.5 text-right" />
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {invoiceRows.map((inv) => {
                                                            const isPaid = inv.payment_status === 'paid' || inv.payment_type === 'cash';
                                                            return (
                                                                <tr key={`${inv.id}-${inv.ref_no}`} className="hover:bg-slate-50/70">
                                                                    <td className="px-6 py-3 font-semibold text-slate-800">
                                                                        {inv.supplier_name}
                                                                    </td>
                                                                    <td className="px-4 py-3 text-slate-500">
                                                                        {inv.invoice_number || '—'}
                                                                    </td>
                                                                    <td className="px-4 py-3">
                                                                        <span
                                                                            className={cn(
                                                                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                                isPaid
                                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                                    : 'bg-amber-50 text-amber-800',
                                                                            )}
                                                                        >
                                                                            <span
                                                                                className={cn(
                                                                                    'h-1.5 w-1.5 rounded-full',
                                                                                    isPaid ? 'bg-emerald-500' : 'bg-amber-500',
                                                                                )}
                                                                            />
                                                                            {isPaid ? 'Paid' : 'Kredit'}
                                                                        </span>
                                                                    </td>
                                                                    <td className="font-num px-4 py-3 text-right font-semibold text-slate-800">
                                                                        {formatRp(inv.total_amount)}
                                                                    </td>
                                                                    <td className="px-4 py-3 text-right">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setSelectedInvoice(inv)}
                                                                            title="Lihat rincian nota"
                                                                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                                                                        >
                                                                            <Eye className="h-3.5 w-3.5" />
                                                                        </button>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })()
            ) : (
                /* VIEW A: ARSIP DAILY REPORTS (LHP) — HOLSITE 3 KPI + 6-COLUMN WEATHER-TINTED GRID */
                <>
                    {/* Header */}
                    <div className="flex items-center gap-3">
                        {onBackToHub && (
                            <button
                                type="button"
                                onClick={onBackToHub}
                                aria-label="Kembali ke Menu Proyek"
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </button>
                        )}
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Laporan Harian
                            </h1>
                            <p className="text-xs text-slate-500">
                                Catatan pekerjaan, cuaca, progress, foto, dan kendala.
                            </p>
                        </div>
                    </div>

                    {/* 3 Gradient-Tinted KPI Cards */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-tr from-white via-white to-sky-50/80 p-5 shadow-xs">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100/80 text-sky-600">
                                    <FileText className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Total Laporan</p>
                            </div>
                            <p className="font-num mt-2.5 text-3xl font-bold tracking-tight text-slate-900">
                                {dailyReports.length}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-tr from-white via-white to-amber-50/80 p-5 shadow-xs">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100/80 text-amber-600">
                                    <Sun className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Cuaca Dominan Minggu Ini</p>
                            </div>
                            <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
                                {dominantWeather}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-tr from-white via-white to-emerald-50/80 p-5 shadow-xs">
                            <div className="flex items-center gap-2">
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100/80 text-emerald-600">
                                    <Calendar className="h-3.5 w-3.5" />
                                </span>
                                <p className="text-xs font-semibold text-slate-600">Update Terakhir</p>
                            </div>
                            <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
                                {dailyReports[0]?.report_date_short || dailyReports[0]?.report_date_formatted || '—'}
                            </p>
                        </div>
                    </div>

                    {/* Right-aligned CTA Button */}
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-400 to-blue-500 px-4 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Buat LHP Baru
                        </button>
                    </div>

                    {/* Main Archive Card */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                    <FileText className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Arsip Daily Reports (LHP)
                                </h2>
                                <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                                    {projectName}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={weatherFilter}
                                    onChange={(e) => setWeatherFilter(e.target.value)}
                                    className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700"
                                >
                                    <option value="all">Semua Cuaca</option>
                                    {Object.entries(WEATHER_META).map(([k, v]) => (
                                        <option key={k} value={k}>
                                            {v.label}
                                        </option>
                                    ))}
                                </select>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Cari tanggal/pekerjaan..."
                                        className="h-8 w-48 rounded-lg border border-slate-200 bg-slate-50 pr-2.5 pl-8 text-xs outline-none focus:border-sky-400 focus:bg-white"
                                    />
                                </div>
                            </div>
                        </div>

                        {filteredReports.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-slate-200 px-6 py-12 text-center">
                                <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                                <p className="text-xs font-semibold text-slate-700">
                                    Belum ada Laporan Harian Proyek (LHP)
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                                {filteredReports.map((rep) => {
                                    const wt = getWeatherTheme(rep.weather_morning);
                                    const WIcon = wt.Icon;
                                    const isFinal = (rep.status || 'final') === 'final';
                                    return (
                                        <article
                                            key={rep.id}
                                            onClick={() => setSelectedReportId(rep.id)}
                                            className={cn(
                                                'flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs transition hover:shadow-md',
                                                wt.cardBg,
                                            )}
                                        >
                                            <div>
                                                <div className="flex items-center gap-2.5">
                                                    <span
                                                        className={cn(
                                                            'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-2xs',
                                                            wt.iconBox,
                                                        )}
                                                    >
                                                        <WIcon className="h-4 w-4" />
                                                    </span>
                                                    <div className="min-w-0 leading-tight">
                                                        <p className="truncate text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                            {rep.report_day_name || 'LHP'}
                                                        </p>
                                                        <p className="truncate text-xs font-bold text-slate-900">
                                                            {rep.report_date_short || rep.report_date_formatted}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="mt-3.5 grid grid-cols-3 gap-1">
                                                    <div>
                                                        <p className="font-num text-sm font-bold text-slate-900">
                                                            {rep.auto_snapshot.attendance.total_workers_present}
                                                        </p>
                                                        <p className="text-[9.5px] text-slate-400">Pekerja</p>
                                                    </div>
                                                    <div>
                                                        <p className="font-num text-sm font-bold text-slate-900">
                                                            {rep.work_items?.length ?? 0}
                                                        </p>
                                                        <p className="text-[9.5px] text-slate-400">Pekerjaan</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-num text-sm font-bold text-slate-900">
                                                            {rep.photos?.length ?? 0}
                                                        </p>
                                                        <p className="text-[9.5px] text-slate-400">Foto</p>
                                                    </div>
                                                </div>

                                                <p className="mt-3 flex items-center gap-1.5 truncate text-[10.5px] text-slate-500">
                                                    <User className="h-3 w-3 shrink-0 text-slate-400" />
                                                    <span className="truncate">{rep.creator_name}</span>
                                                </p>
                                            </div>

                                            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                                                <span
                                                    className={cn(
                                                        'rounded-md px-2 py-0.5 text-[10px] font-bold',
                                                        isFinal
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-amber-50 text-amber-700',
                                                    )}
                                                >
                                                    {isFinal ? 'Final' : 'Draft'}
                                                </span>

                                                <div
                                                    className="flex items-center gap-1"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(rep)}
                                                        title="Edit LHP"
                                                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <Edit3 className="h-3 w-3" />
                                                    </button>
                                                    <a
                                                        href={route('construction.projects.daily-reports.pdf', [projectId, rep.id])}
                                                        title="Unduh PDF"
                                                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <Send className="h-3 w-3" />
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteReport(rep)}
                                                        title="Hapus LHP"
                                                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* MODAL: DETAIL NOTA PEMBELIAN MATERIAL */}
            {selectedInvoice && (
                <div
                    onClick={() => setSelectedInvoice(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <p className="font-mono text-[10px] font-bold text-slate-400">{selectedInvoice.ref_no}</p>
                                <h3 className="text-sm font-bold text-slate-900">{selectedInvoice.supplier_name}</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedInvoice(null)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
                                <span className="text-slate-500">No. Nota: <strong className="text-slate-800">{selectedInvoice.invoice_number}</strong></span>
                                <span className="font-num font-bold text-slate-900">{formatRp(selectedInvoice.total_amount)}</span>
                            </div>

                            <div className="overflow-hidden rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase">
                                        <tr>
                                            <th className="px-3 py-2">Material</th>
                                            <th className="px-3 py-2 text-right">Qty</th>
                                            <th className="px-3 py-2 text-right">Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selectedInvoice.items.map((it, idx) => (
                                            <tr key={idx}>
                                                <td className="px-3 py-2 font-medium text-slate-800">{it.material_name}</td>
                                                <td className="font-num px-3 py-2 text-right text-slate-600">
                                                    {it.quantity} {it.unit}
                                                </td>
                                                <td className="font-num px-3 py-2 text-right font-semibold text-slate-900">
                                                    {formatRp(it.total_price)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {selectedInvoice.receipt_url && (
                                <a
                                    href={selectedInvoice.receipt_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#12203B] py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    Lihat Lampiran Nota
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: BUAT / EDIT LHP */}
            {modalOpen && (
                <div
                    onClick={() => setModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">
                                {editingId ? 'Edit Laporan Harian (LHP)' : 'Buat Laporan Harian (LHP)'}
                            </h3>
                            <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
                            <div className="space-y-4 overflow-y-auto p-6">
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Tanggal *</label>
                                        <input
                                            type="date"
                                            required
                                            value={reportDate}
                                            onChange={(e) => setReportDate(e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Status</label>
                                        <select
                                            value={reportStatus}
                                            onChange={(e) => setReportStatus(e.target.value as 'draft' | 'final')}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold"
                                        >
                                            <option value="final">Final</option>
                                            <option value="draft">Draft</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Cuaca Pagi</label>
                                        <select
                                            value={weatherMorning}
                                            onChange={(e) => setWeatherMorning(e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
                                        >
                                            {Object.entries(WEATHER_META).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Cuaca Sore</label>
                                        <select
                                            value={weatherAfternoon}
                                            onChange={(e) => setWeatherAfternoon(e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs"
                                        >
                                            {Object.entries(WEATHER_META).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Progres (%)</label>
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={progressPercent}
                                            onChange={(e) => setProgressPercent(e.target.value)}
                                            className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[11px]">
                                    <span className="text-slate-600">
                                        Auto-tarik <strong>{reportDate}</strong>:{' '}
                                        <strong>{livePreview.present} pekerja hadir</strong> ({formatCompactRp(livePreview.wage)}) ·{' '}
                                        <strong>{livePreview.purchasesCount} nota</strong> ({formatCompactRp(livePreview.spend)})
                                    </span>
                                    <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
                                        <input
                                            type="checkbox"
                                            checked={syncProgress}
                                            onChange={(e) => setSyncProgress(e.target.checked)}
                                            className="rounded border-slate-300 text-[#12203B]"
                                        />
                                        Sinkronkan progres proyek
                                    </label>
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Ringkasan Pekerjaan Hari Ini *</label>
                                    <textarea
                                        required
                                        rows={2}
                                        value={workSummary}
                                        onChange={(e) => setWorkSummary(e.target.value)}
                                        placeholder="Contoh: Pengecoran sloof area depan & pemasangan bekisting kolom..."
                                        className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs"
                                    />
                                </div>

                                {/* Dynamic Work Items with Per-Item Before/After Uploaders */}
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-semibold text-slate-700">
                                            Item Pekerjaan &amp; Foto Sebelum/Sesudah per Item
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setWorkItems((prev) => [
                                                    ...prev,
                                                    { title: '', area: '', volume: '', status: 'proses', notes: '' },
                                                ])
                                            }
                                            className="text-[11px] font-semibold text-[#1B3158] hover:underline"
                                        >
                                            + Tambah Item
                                        </button>
                                    </div>
                                    {workItems.map((wi, idx) => (
                                        <div key={idx} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                                            <div className="grid grid-cols-12 gap-2">
                                                <input
                                                    type="text"
                                                    placeholder="Uraian pekerjaan *"
                                                    value={wi.title}
                                                    onChange={(e) =>
                                                        setWorkItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                                                        )
                                                    }
                                                    className="col-span-5 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Area"
                                                    value={wi.area ?? ''}
                                                    onChange={(e) =>
                                                        setWorkItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, area: e.target.value } : x)),
                                                        )
                                                    }
                                                    className="col-span-3 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                                                />
                                                <input
                                                    type="text"
                                                    placeholder="Vol"
                                                    value={wi.volume ?? ''}
                                                    onChange={(e) =>
                                                        setWorkItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, volume: e.target.value } : x)),
                                                        )
                                                    }
                                                    className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                                                />
                                                <select
                                                    value={wi.status}
                                                    onChange={(e) =>
                                                        setWorkItems((prev) =>
                                                            prev.map((x, i) =>
                                                                i === idx
                                                                    ? { ...x, status: e.target.value as DailyReportWorkItem['status'] }
                                                                    : x,
                                                            ),
                                                        )
                                                    }
                                                    className="col-span-2 h-8 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px]"
                                                >
                                                    <option value="proses">Proses</option>
                                                    <option value="selesai">Selesai</option>
                                                    <option value="kendala">Kendala</option>
                                                </select>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <input
                                                    type="text"
                                                    placeholder="Catatan item (opsional)"
                                                    value={wi.notes ?? ''}
                                                    onChange={(e) =>
                                                        setWorkItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, notes: e.target.value } : x)),
                                                        )
                                                    }
                                                    className="h-7 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px]"
                                                />
                                                <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10.5px] font-semibold text-amber-800 hover:bg-amber-100">
                                                    <Camera className="h-3 w-3" /> + Foto Sebelum
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        onChange={(e) => handleAddFiles(e, 'before', idx)}
                                                        className="hidden"
                                                    />
                                                </label>
                                                <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-800 hover:bg-emerald-100">
                                                    <Camera className="h-3 w-3" /> + Foto Sesudah
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        onChange={(e) => handleAddFiles(e, 'after', idx)}
                                                        className="hidden"
                                                    />
                                                </label>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Kendala / Catatan</label>
                                        <textarea
                                            rows={2}
                                            value={issues}
                                            onChange={(e) => setIssues(e.target.value)}
                                            placeholder="Hujan sore / material terlambat..."
                                            className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Rencana Pekerjaan Besok</label>
                                        <textarea
                                            rows={2}
                                            value={tomorrowPlan}
                                            onChange={(e) => setTomorrowPlan(e.target.value)}
                                            placeholder="Lanjut pasang bata dinding belakang..."
                                            className="mt-1 w-full rounded-xl border border-slate-200 p-2.5 text-xs"
                                        />
                                    </div>
                                </div>

                                {(existingPhotos.length > 0 || newPhotos.length > 0) && (
                                    <div className="space-y-1.5">
                                        <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                            Lampiran Foto ({existingPhotos.length + newPhotos.length})
                                        </p>
                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                            {existingPhotos.map((ph, idx) => (
                                                <div key={`ex-${idx}`} className="flex items-center gap-2 rounded-xl border border-slate-200 p-2">
                                                    <img src={ph.url} alt="" className="h-12 w-12 rounded-lg object-cover" />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-[10.5px] font-bold text-slate-700">
                                                            {PHOTO_TYPE_LABELS[ph.type]?.label}
                                                            {ph.work_item_index !== null && ph.work_item_index !== undefined
                                                                ? ` · Item #${ph.work_item_index + 1}`
                                                                : ' · Umum'}
                                                        </p>
                                                        <input
                                                            type="text"
                                                            value={ph.caption ?? ''}
                                                            placeholder="Keterangan..."
                                                            onChange={(e) =>
                                                                setExistingPhotos((prev) =>
                                                                    prev.map((x, i) =>
                                                                        i === idx ? { ...x, caption: e.target.value } : x,
                                                                    ),
                                                                )
                                                            }
                                                            className="mt-1 h-6 w-full rounded border border-slate-200 px-2 text-[10.5px]"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExistingPhotos((prev) => prev.filter((_, i) => i !== idx))}
                                                        className="text-rose-500"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                            {newPhotos.map((ph, idx) => (
                                                <div key={`new-${idx}`} className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/40 p-2">
                                                    <img src={ph.previewUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-[10.5px] font-bold text-amber-900">
                                                            {PHOTO_TYPE_LABELS[ph.type]?.label} (Baru)
                                                            {ph.work_item_index !== null && ph.work_item_index !== undefined
                                                                ? ` · Item #${ph.work_item_index + 1}`
                                                                : ' · Umum'}
                                                        </p>
                                                        <input
                                                            type="text"
                                                            value={ph.caption}
                                                            placeholder="Keterangan..."
                                                            onChange={(e) =>
                                                                setNewPhotos((prev) =>
                                                                    prev.map((x, i) =>
                                                                        i === idx ? { ...x, caption: e.target.value } : x,
                                                                    ),
                                                                )
                                                            }
                                                            className="mt-1 h-6 w-full rounded border border-slate-200 bg-white px-2 text-[10.5px]"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            URL.revokeObjectURL(ph.previewUrl);
                                                            setNewPhotos((prev) => prev.filter((_, i) => i !== idx));
                                                        }}
                                                        className="text-rose-500"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158] disabled:opacity-50"
                                >
                                    {saving ? 'Menyimpan...' : 'Simpan Laporan Harian'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {lightboxState && (
                <ImageLightbox
                    images={lightboxState.images}
                    initialIndex={lightboxState.index}
                    onClose={() => setLightboxState(null)}
                />
            )}
        </div>
    );
}
