import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Building2,
    Calendar,
    ClipboardList,
    Cloud,
    CloudRain,
    CloudSun,
    CloudUpload,
    Download,
    Edit3,
    Eye,
    FileText,
    FileUp,
    ImagePlus,
    Info,
    LayoutGrid,
    Package,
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
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ImageLightbox, LightboxImage } from '@/Components/ImageLightbox';
import { formatRp, WEATHER_META } from '@/lib/construction';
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
    currentUserName: string;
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

interface FormWorkItem {
    title: string;
    volumeQty: string;
    volumeUnit: string;
    area: string;
    status: 'proses' | 'selesai' | 'kendala';
    notes: string;
}

const PHOTO_TYPE_LABELS: Record<'before' | 'after' | 'progress', { label: string; badgeClass: string }> = {
    before: { label: 'Sebelum', badgeClass: 'bg-amber-500 text-white' },
    after: { label: 'Sesudah', badgeClass: 'bg-emerald-600 text-white' },
    progress: { label: 'Progres', badgeClass: 'bg-blue-600 text-white' },
};

const WEATHER_OPTIONS: Array<{
    key: string;
    label: string;
    Icon: typeof Sun;
    activeClass: string;
    iconClass: string;
}> = [
    {
        key: 'cerah',
        label: 'Cerah',
        Icon: Sun,
        activeClass: 'border-amber-300 bg-amber-50/90 text-amber-800 shadow-2xs',
        iconClass: 'text-amber-500',
    },
    {
        key: 'berawan',
        label: 'Mendung',
        Icon: Cloud,
        activeClass: 'border-sky-300 bg-sky-50/90 text-sky-800 shadow-2xs',
        iconClass: 'text-sky-500',
    },
    {
        key: 'hujan_ringan',
        label: 'Hujan',
        Icon: CloudRain,
        activeClass: 'border-blue-300 bg-blue-50/90 text-blue-800 shadow-2xs',
        iconClass: 'text-blue-500',
    },
    {
        key: 'hujan_deras',
        label: 'Hujan Lebat',
        Icon: CloudRain,
        activeClass: 'border-indigo-300 bg-indigo-50/90 text-indigo-800 shadow-2xs',
        iconClass: 'text-indigo-600',
    },
];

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
            label: 'Mendung',
        };
    }
    if (weather === 'hujan_deras') {
        return {
            Icon: CloudRain,
            cardBg: 'bg-gradient-to-b from-blue-100/80 via-white to-white hover:border-blue-300',
            iconBox: 'bg-blue-600 text-white',
            label: 'Hujan Lebat',
        };
    }
    if (weather === 'hujan_ringan') {
        return {
            Icon: CloudRain,
            cardBg: 'bg-gradient-to-b from-blue-50/90 via-white to-white hover:border-blue-300',
            iconBox: 'bg-blue-500 text-white',
            label: 'Hujan',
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

function parseVolume(raw: string | null | undefined): { volumeQty: string; volumeUnit: string } {
    if (!raw) {
        return { volumeQty: '', volumeUnit: '' };
    }
    const parts = raw.trim().split(/\s+/);
    if (parts.length === 1) {
        return { volumeQty: parts[0], volumeUnit: '' };
    }
    return { volumeQty: parts[0], volumeUnit: parts.slice(1).join(' ') };
}

export function ProjectDailyReportsTab({
    projectId,
    projectCode,
    projectName,
    projectProgressPercent,
    currentUserName,
    todayIso,
    initialReportId = null,
    dailyReports,
    workerAttendances,
    purchases,
    onBackToHub,
    onOpenAttendanceTab,
    onOpenPurchasesTab,
}: ProjectDailyReportsTabProps) {
    const [viewMode, setViewMode] = useState<'archive' | 'detail' | 'form'>(
        initialReportId ? 'detail' : 'archive',
    );
    const [selectedReportId, setSelectedReportId] = useState<number | null>(initialReportId);
    const [searchQuery, setSearchQuery] = useState('');
    const [weatherFilter, setWeatherFilter] = useState('all');

    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);

    const [reportDate, setReportDate] = useState(todayIso);
    const [weatherMorning, setWeatherMorning] = useState('cerah');
    const [weatherAfternoon, setWeatherAfternoon] = useState('cerah');
    const [progressPercent, setProgressPercent] = useState<string>(String(projectProgressPercent));
    const [syncProgress, setSyncProgress] = useState(true);
    const [workSummary, setWorkSummary] = useState('');
    const [workItems, setWorkItems] = useState<FormWorkItem[]>([
        { title: '', volumeQty: '', volumeUnit: '', area: '', status: 'proses', notes: '' },
    ]);
    const [issues, setIssues] = useState('');
    const [tomorrowPlan, setTomorrowPlan] = useState('');
    const [existingPhotos, setExistingPhotos] = useState<DailyReportPhoto[]>([]);
    const [newPhotos, setNewPhotos] = useState<NewPhotoDraft[]>([]);

    const [lightboxState, setLightboxState] = useState<{ images: LightboxImage[]; index: number } | null>(null);
    const [selectedInvoice, setSelectedInvoice] = useState<DailyReportPurchaseInvoice | null>(null);
    const [exportPdfReport, setExportPdfReport] = useState<DailyReportRow | null>(null);
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importFiles, setImportFiles] = useState<File[]>([]);
    const [importOverwrite, setImportOverwrite] = useState(false);
    const [importDragging, setImportDragging] = useState(false);
    const [importing, setImporting] = useState(false);

    const addImportFiles = (fileList: FileList | null) => {
        if (!fileList) {
            return;
        }
        const pdfs = Array.from(fileList).filter(
            (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'),
        );
        if (pdfs.length === 0) {
            return;
        }
        setImportFiles((prev) => {
            const seen = new Set(prev.map((f) => `${f.name}-${f.size}`));
            const merged = [...prev];
            for (const f of pdfs) {
                const key = `${f.name}-${f.size}`;
                if (!seen.has(key) && merged.length < 50) {
                    merged.push(f);
                    seen.add(key);
                }
            }
            return merged;
        });
    };

    const submitImportPdfs = (e: React.FormEvent) => {
        e.preventDefault();
        if (importFiles.length === 0 || importing) {
            return;
        }
        setImporting(true);
        router.post(
            route('construction.projects.daily-reports.import-pdf', projectId),
            {
                pdfs: importFiles,
                overwrite: importOverwrite ? 1 : 0,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    setImportModalOpen(false);
                    setImportFiles([]);
                    setImportOverwrite(false);
                },
                onFinish: () => setImporting(false),
            },
        );
    };

    useEffect(() => {
        if (initialReportId) {
            setSelectedReportId(initialReportId);
            setViewMode('detail');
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
        return best ? getWeatherTheme(best).label : '-';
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

    const openCreateForm = () => {
        setEditingId(null);
        setReportDate(todayIso);
        setWeatherMorning('cerah');
        setWeatherAfternoon('cerah');
        setProgressPercent(String(projectProgressPercent));
        setSyncProgress(true);
        setWorkSummary('');
        setWorkItems([{ title: '', volumeQty: '', volumeUnit: '', area: '', status: 'proses', notes: '' }]);
        setIssues('');
        setTomorrowPlan('');
        setExistingPhotos([]);
        setNewPhotos([]);
        setViewMode('form');
    };

    const openEditForm = (rep: DailyReportRow) => {
        setEditingId(rep.id);
        setReportDate(rep.report_date);
        setWeatherMorning(rep.weather_morning);
        setWeatherAfternoon(rep.weather_afternoon);
        setProgressPercent(rep.progress_percent !== null ? String(rep.progress_percent) : String(projectProgressPercent));
        setSyncProgress(false);
        setWorkSummary(rep.work_summary);
        setWorkItems(
            rep.work_items?.length
                ? rep.work_items.map((w: DailyReportWorkItem) => {
                      const vol = parseVolume(w.volume);
                      return {
                          title: w.title,
                          volumeQty: vol.volumeQty,
                          volumeUnit: vol.volumeUnit,
                          area: w.area ?? '',
                          status: w.status || 'proses',
                          notes: w.notes ?? '',
                      };
                  })
                : [{ title: rep.work_summary, volumeQty: '', volumeUnit: '', area: '', status: 'proses', notes: '' }],
        );
        setIssues(rep.issues ?? '');
        setTomorrowPlan(rep.tomorrow_plan ?? '');
        setExistingPhotos(rep.photos ?? []);
        setNewPhotos([]);
        setViewMode('form');
    };

    const removeWorkItem = (removeIdx: number) => {
        if (workItems.length <= 1) {
            setWorkItems([{ title: '', volumeQty: '', volumeUnit: '', area: '', status: 'proses', notes: '' }]);
            return;
        }
        setWorkItems((prev) => prev.filter((_, i) => i !== removeIdx));
        setExistingPhotos((prev) =>
            prev
                .filter((p) => p.work_item_index !== removeIdx)
                .map((p) =>
                    p.work_item_index !== null && p.work_item_index !== undefined && p.work_item_index > removeIdx
                        ? { ...p, work_item_index: p.work_item_index - 1 }
                        : p,
                ),
        );
        setNewPhotos((prev) =>
            prev
                .filter((p) => p.work_item_index !== removeIdx)
                .map((p) =>
                    p.work_item_index !== null && p.work_item_index !== undefined && p.work_item_index > removeIdx
                        ? { ...p, work_item_index: p.work_item_index - 1 }
                        : p,
                ),
        );
    };

    const liveFormAttendance = useMemo(
        () => workerAttendances.filter((a) => a.attendance_date === reportDate),
        [reportDate, workerAttendances],
    );

    const liveFormPurchases = useMemo(
        () => purchases.filter((p) => p.purchase_date === reportDate),
        [reportDate, purchases],
    );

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
                        setViewMode('archive');
                    }
                },
            });
        }
    };

    const submitReport = (targetStatus: 'draft' | 'final') => {
        const filledItems = workItems.filter((wi) => wi.title.trim() !== '');

        if (targetStatus === 'draft' && filledItems.length === 0 && !workSummary.trim() && !issues.trim() && !tomorrowPlan.trim()) {
            setViewMode(selectedReportId ? 'detail' : 'archive');
            return;
        }

        const autoSummary =
            filledItems.length > 0
                ? filledItems.map((wi) => wi.title.trim()).join('; ')
                : workSummary.trim() || `Laporan Harian ${reportDate}`;

        const formData = new FormData();
        if (editingId) formData.append('report_id', String(editingId));
        formData.append('report_date', reportDate);
        formData.append('status', targetStatus);
        formData.append('weather_morning', weatherMorning);
        formData.append('weather_afternoon', weatherAfternoon);
        if (progressPercent !== '') formData.append('progress_percent', progressPercent);
        formData.append('sync_project_progress', syncProgress ? '1' : '0');
        formData.append('work_summary', autoSummary);
        formData.append('issues', issues);
        formData.append('tomorrow_plan', tomorrowPlan);

        filledItems.forEach((wi, idx) => {
            const combinedVolume = [wi.volumeQty.trim(), wi.volumeUnit.trim()].filter(Boolean).join(' ');
            formData.append(`work_items[${idx}][title]`, wi.title.trim());
            if (wi.area.trim()) formData.append(`work_items[${idx}][area]`, wi.area.trim());
            if (combinedVolume) formData.append(`work_items[${idx}][volume]`, combinedVolume);
            formData.append(`work_items[${idx}][status]`, wi.status);
            if (wi.notes.trim()) formData.append(`work_items[${idx}][notes]`, wi.notes.trim());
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
                setViewMode('archive');
                setSelectedReportId(null);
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

    const totalFormPhotos = existingPhotos.length + newPhotos.length;

    return (
        <div className="space-y-5">
            {viewMode === 'form' ? (
                /* VIEW C: FULL-PAGE FORM LAPORAN HARIAN (HOLSITE 2-COLUMN STICKY LAYOUT — GAMBAR 2 & 3) */
                <div className="space-y-5">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setViewMode(selectedReport ? 'detail' : 'archive')}
                            aria-label="Kembali"
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Form Laporan Harian
                            </h1>
                            <p className="text-xs text-slate-500">
                                Catatan pekerjaan, cuaca, progress, foto, dan kendala lapangan.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col items-start gap-5 lg:flex-row">
                        {/* Left Sticky Sidebar */}
                        <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-20 lg:w-[290px] xl:w-[310px]">
                            {/* Card 1: Informasi Laporan */}
                            <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                                        <Info className="h-3.5 w-3.5" />
                                    </span>
                                    <h3 className="text-sm font-bold text-slate-900">Informasi Laporan</h3>
                                </div>

                                <div>
                                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                        Tanggal Laporan <span className="text-rose-500">*</span>
                                    </label>
                                    <ConstructionDatePicker
                                        required
                                        value={reportDate}
                                        onChange={setReportDate}
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                                        Penginput Laporan
                                    </label>
                                    <div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700">
                                        <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                        <span className="truncate">{currentUserName}</span>
                                    </div>
                                    <p className="mt-1 text-[10.5px] leading-snug text-slate-400">
                                        Otomatis dari akun yang membuat &amp; menyunting laporan.
                                    </p>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-[11px] font-semibold text-slate-700">
                                        Kondisi Cuaca
                                    </label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {WEATHER_OPTIONS.map((opt) => {
                                            const WIcon = opt.Icon;
                                            const active = weatherMorning === opt.key;
                                            return (
                                                <button
                                                    key={opt.key}
                                                    type="button"
                                                    onClick={() => {
                                                        setWeatherMorning(opt.key);
                                                        setWeatherAfternoon(opt.key);
                                                    }}
                                                    className={cn(
                                                        'flex flex-col items-center justify-center gap-1 rounded-xl border py-3 text-[11.5px] font-semibold transition',
                                                        active
                                                            ? opt.activeClass
                                                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50',
                                                    )}
                                                >
                                                    <WIcon className={cn('h-4 w-4', active ? opt.iconClass : 'text-slate-400')} />
                                                    <span>{opt.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Ringkasan */}
                            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <div className="flex items-center gap-2">
                                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-violet-50 text-violet-600">
                                        <LayoutGrid className="h-3.5 w-3.5" />
                                    </span>
                                    <h3 className="text-sm font-bold text-slate-900">Ringkasan</h3>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5">
                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="font-num text-lg font-bold text-slate-900">
                                            {workItems.length}
                                        </p>
                                        <p className="text-[11px] text-slate-500">Pekerjaan</p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="font-num text-lg font-bold text-slate-900">
                                            {totalFormPhotos}
                                        </p>
                                        <p className="text-[11px] text-slate-500">Foto</p>
                                    </div>
                                </div>

                                <div className="rounded-xl bg-amber-50/90 px-3 py-2 text-[11px] font-semibold text-amber-800">
                                    {editingId ? 'Mode edit laporan' : 'Draft · simpan saat siap'}
                                </div>

                                <div className="border-t border-slate-100 pt-3">
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                        <span className="font-semibold text-slate-600">Progres Proyek (%)</span>
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={progressPercent}
                                            onChange={(e) => setProgressPercent(e.target.value)}
                                            className="font-num h-7 w-16 rounded-lg border border-slate-200 px-2 text-center text-xs font-bold"
                                        />
                                    </div>
                                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] font-medium text-slate-500">
                                        <input
                                            type="checkbox"
                                            checked={syncProgress}
                                            onChange={(e) => setSyncProgress(e.target.checked)}
                                            className="rounded border-slate-300 text-[#12203B]"
                                        />
                                        Sinkronkan progres utama proyek
                                    </label>
                                </div>
                            </div>

                            {/* Card 3: Save Actions */}
                            <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => submitReport('final')}
                                    className="flex h-10 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#0B66B8] to-[#0F2C59] text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
                                >
                                    {saving ? 'Menyimpan...' : 'Simpan Laporan'}
                                </button>
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => submitReport('draft')}
                                    className="flex h-9 w-full items-center justify-center rounded-xl text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                                >
                                    Tutup (simpan draft)
                                </button>
                            </div>
                        </aside>

                        {/* Right Main Form Column */}
                        <div className="min-w-0 flex-1 space-y-5">
                            {/* Section 1: Pekerjaan Hari Ini */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                <div className="mb-5 flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                        <ClipboardList className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-sm font-bold text-slate-900">Pekerjaan Hari Ini</h2>
                                </div>

                                <div className="divide-y divide-slate-100">
                                    {workItems.map((wi, idx) => {
                                        const exBefore = existingPhotos
                                            .map((p, origIdx) => ({ p, origIdx }))
                                            .filter((x) => x.p.work_item_index === idx && x.p.type === 'before');
                                        const newBefore = newPhotos
                                            .map((p, origIdx) => ({ p, origIdx }))
                                            .filter((x) => x.p.work_item_index === idx && x.p.type === 'before');
                                        const exAfter = existingPhotos
                                            .map((p, origIdx) => ({ p, origIdx }))
                                            .filter((x) => x.p.work_item_index === idx && (x.p.type === 'after' || x.p.type === 'progress'));
                                        const newAfter = newPhotos
                                            .map((p, origIdx) => ({ p, origIdx }))
                                            .filter((x) => x.p.work_item_index === idx && (x.p.type === 'after' || x.p.type === 'progress'));

                                        return (
                                            <div key={idx} className={cn('space-y-4', idx > 0 ? 'pt-6' : '', idx < workItems.length - 1 ? 'pb-6' : '')}>
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="inline-flex rounded-full bg-sky-50 px-3 py-1 text-[11px] font-bold text-sky-700">
                                                        Pekerjaan {idx + 1}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeWorkItem(idx)}
                                                        title="Hapus pekerjaan ini"
                                                        className="rounded-lg p-1.5 text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>

                                                <div>
                                                    <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                                        Lingkup Pekerjaan
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={wi.title}
                                                        onChange={(e) =>
                                                            setWorkItems((prev) =>
                                                                prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                                                            )
                                                        }
                                                        placeholder="Mis. Pengecoran slab lantai 2, zona B"
                                                        className="h-10 w-full rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                                    />
                                                </div>

                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                    <div>
                                                        <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                                            Volume
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={wi.volumeQty}
                                                            onChange={(e) =>
                                                                setWorkItems((prev) =>
                                                                    prev.map((x, i) => (i === idx ? { ...x, volumeQty: e.target.value } : x)),
                                                                )
                                                            }
                                                            placeholder="0"
                                                            className="font-num h-10 w-full rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                                            Satuan
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={wi.volumeUnit}
                                                            onChange={(e) =>
                                                                setWorkItems((prev) =>
                                                                    prev.map((x, i) => (i === idx ? { ...x, volumeUnit: e.target.value } : x)),
                                                                )
                                                            }
                                                            placeholder="mis. m³"
                                                            className="h-10 w-full rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                                            Lokasi / Area
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={wi.area}
                                                            onChange={(e) =>
                                                                setWorkItems((prev) =>
                                                                    prev.map((x, i) => (i === idx ? { ...x, area: e.target.value } : x)),
                                                                )
                                                            }
                                                            placeholder="mis. Lantai 2"
                                                            className="h-10 w-full rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                                        />
                                                    </div>
                                                </div>

                                                {/* Square Dashed Before / After Photo Uploaders */}
                                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                    <div>
                                                        <p className="mb-2 text-[11.5px] font-semibold text-slate-700">
                                                            Sebelum Dikerjakan
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-2.5">
                                                            {exBefore.map(({ p, origIdx }) => (
                                                                <div key={`exb-${origIdx}`} className="relative h-14 w-14 overflow-hidden rounded-xl border border-slate-200">
                                                                    <img src={p.url} alt="" className="h-full w-full object-cover" />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setExistingPhotos((prev) => prev.filter((_, i) => i !== origIdx))}
                                                                        className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white"
                                                                    >
                                                                        <X className="h-2.5 w-2.5" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                            {newBefore.map(({ p, origIdx }) => (
                                                                <div key={`nwb-${origIdx}`} className="relative h-14 w-14 overflow-hidden rounded-xl border border-amber-300">
                                                                    <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            URL.revokeObjectURL(p.previewUrl);
                                                                            setNewPhotos((prev) => prev.filter((_, i) => i !== origIdx));
                                                                        }}
                                                                        className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white"
                                                                    >
                                                                        <X className="h-2.5 w-2.5" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                            <label className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 text-slate-400 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-600">
                                                                <ImagePlus className="h-5 w-5" />
                                                                <input
                                                                    type="file"
                                                                    multiple
                                                                    accept="image/jpeg,image/png,image/webp"
                                                                    onChange={(e) => handleAddFiles(e, 'before', idx)}
                                                                    className="hidden"
                                                                />
                                                            </label>
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <p className="mb-2 text-[11.5px] font-semibold text-slate-700">
                                                            Sudah Dikerjakan
                                                        </p>
                                                        <div className="flex flex-wrap items-center gap-2.5">
                                                            {exAfter.map(({ p, origIdx }) => (
                                                                <div key={`exa-${origIdx}`} className="relative h-14 w-14 overflow-hidden rounded-xl border border-slate-200">
                                                                    <img src={p.url} alt="" className="h-full w-full object-cover" />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setExistingPhotos((prev) => prev.filter((_, i) => i !== origIdx))}
                                                                        className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white"
                                                                    >
                                                                        <X className="h-2.5 w-2.5" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                            {newAfter.map(({ p, origIdx }) => (
                                                                <div key={`nwa-${origIdx}`} className="relative h-14 w-14 overflow-hidden rounded-xl border border-emerald-300">
                                                                    <img src={p.previewUrl} alt="" className="h-full w-full object-cover" />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            URL.revokeObjectURL(p.previewUrl);
                                                                            setNewPhotos((prev) => prev.filter((_, i) => i !== origIdx));
                                                                        }}
                                                                        className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/80 text-white"
                                                                    >
                                                                        <X className="h-2.5 w-2.5" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                            <label className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 text-slate-400 transition hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-600">
                                                                <ImagePlus className="h-5 w-5" />
                                                                <input
                                                                    type="file"
                                                                    multiple
                                                                    accept="image/jpeg,image/png,image/webp"
                                                                    onChange={(e) => handleAddFiles(e, 'after', idx)}
                                                                    className="hidden"
                                                                />
                                                            </label>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                                        Catatan Pekerjaan (opsional)
                                                    </label>
                                                    <textarea
                                                        rows={2}
                                                        value={wi.notes}
                                                        onChange={(e) =>
                                                            setWorkItems((prev) =>
                                                                prev.map((x, i) => (i === idx ? { ...x, notes: e.target.value } : x)),
                                                            )
                                                        }
                                                        placeholder="Catatan khusus untuk pekerjaan ini..."
                                                        className="w-full rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="mt-5 border-t border-slate-100 pt-4 text-center">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setWorkItems((prev) => [
                                                ...prev,
                                                { title: '', volumeQty: '', volumeUnit: '', area: '', status: 'proses', notes: '' },
                                            ])
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Tambah Pekerjaan
                                    </button>
                                </div>
                            </div>

                            {/* Section 2: Laporan Kehadiran Pekerja (Live Preview) */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                <div className="mb-4 flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                        <Users className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-sm font-bold text-slate-900">Laporan Kehadiran Pekerja</h2>
                                </div>

                                {liveFormAttendance.length === 0 ? (
                                    <div className="py-6 text-center">
                                        <Users className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                        <p className="text-sm font-bold text-slate-800">Belum ada absensi</p>
                                        <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                                            Kehadiran pekerja untuk proyek ini pada tanggal laporan akan tampil otomatis di sini. Catat dulu di halaman Absensi.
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
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead className="border-b border-slate-100 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                                <tr>
                                                    <th className="py-2 pr-3">Nama Pekerja</th>
                                                    <th className="px-3 py-2 text-center">Status</th>
                                                    <th className="py-2 pl-3 text-right">Upah</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {liveFormAttendance.map((att) => {
                                                    const st = ATTENDANCE_STATUS_LABELS[att.status] ?? {
                                                        label: att.status,
                                                        className: 'bg-slate-100 text-slate-600',
                                                    };
                                                    return (
                                                        <tr key={att.id}>
                                                            <td className="py-2.5 pr-3 font-semibold text-slate-800">{att.worker_name}</td>
                                                            <td className="px-3 py-2.5 text-center">
                                                                <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold', st.className)}>
                                                                    {st.label}
                                                                </span>
                                                            </td>
                                                            <td className="font-num py-2.5 pl-3 text-right font-semibold text-slate-800">
                                                                {formatRp(att.total_wage)}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>

                            {/* Section 3: Pembelian Material Hari Ini (Live Preview) */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                <div className="mb-4 flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                                        <ShoppingCart className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-sm font-bold text-slate-900">Pembelian Material Hari Ini</h2>
                                </div>

                                {liveFormPurchases.length === 0 ? (
                                    <div className="py-6 text-center">
                                        <Package className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                        <p className="text-sm font-bold text-slate-800">Belum ada pembelian material</p>
                                        <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                                            Pembelian material untuk proyek ini pada tanggal laporan akan tampil otomatis di sini. Catat dulu di halaman Pembelian.
                                        </p>
                                        {onOpenPurchasesTab && (
                                            <button
                                                type="button"
                                                onClick={onOpenPurchasesTab}
                                                className="mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                Catat Pembelian
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-100">
                                        {liveFormPurchases.map((p, idx) => (
                                            <div key={idx} className="flex items-center justify-between py-2.5 text-xs">
                                                <div>
                                                    <p className="font-semibold text-slate-800">{p.supplier_name}</p>
                                                    <p className="text-[11px] text-slate-400">{p.items.length} item material</p>
                                                </div>
                                                <span className="font-num font-bold text-slate-900">{formatRp(p.total_amount)}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Section 4: Kendala & Catatan */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                <div className="mb-4 flex items-center gap-2.5">
                                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                        <AlertTriangle className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-sm font-bold text-slate-900">Kendala &amp; Catatan</h2>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                            Kendala Lapangan (opsional)
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={issues}
                                            onChange={(e) => setIssues(e.target.value)}
                                            placeholder="Tuliskan kendala atau masalah hari ini..."
                                            className="w-full rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-amber-400 focus:bg-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1 block text-[11.5px] font-semibold text-slate-700">
                                            Catatan / Rencana Besok (opsional)
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={tomorrowPlan}
                                            onChange={(e) => setTomorrowPlan(e.target.value)}
                                            placeholder="Catatan tambahan atau rencana pekerjaan besok..."
                                            className="w-full rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:bg-white"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            ) : viewMode === 'detail' && selectedReport ? (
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
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedReportId(null);
                                        setViewMode('archive');
                                    }}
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
                                <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-20 lg:w-[290px] xl:w-[310px]">
                                    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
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
                                                <span className={cn('h-1.5 w-1.5 rounded-full', isFinal ? 'bg-emerald-500' : 'bg-amber-500')} />
                                                {isFinal ? 'Final' : 'Draft'}
                                            </button>
                                        </div>

                                        <div>
                                            <p className="mb-1 text-[11px] font-medium text-slate-400">Proyek</p>
                                            <div className="flex items-center gap-2">
                                                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                                    {projectCode}
                                                </span>
                                                <span className="text-xs leading-snug font-semibold text-slate-800">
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
                                                            Catatan / Rencana Besok
                                                        </p>
                                                        <p className="mt-1 whitespace-pre-line">{selectedReport.tomorrow_plan}</p>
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

                                    <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                                        <button
                                            type="button"
                                            onClick={() => setExportPdfReport(selectedReport)}
                                            className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-slate-50 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                                        >
                                            <Send className="h-3.5 w-3.5" />
                                            Unduh / Bagikan PDF
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => openEditForm(selectedReport)}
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

                                <div className="min-w-0 flex-1 space-y-5">
                                    <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                                        <div className="mb-4 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2.5">
                                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                                    <ClipboardList className="h-4 w-4" />
                                                </span>
                                                <h2 className="text-sm font-bold text-slate-900">Pekerjaan Hari Ini</h2>
                                            </div>
                                            <span className="font-num rounded-md bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                                                Progres: {selectedReport.progress_percent ?? projectProgressPercent}%
                                            </span>
                                        </div>

                                        {!selectedReport.work_items || selectedReport.work_items.length === 0 ? (
                                            <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed whitespace-pre-line text-slate-700">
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
                                                                        <p className="text-xs italic text-slate-400">Tidak ada foto</p>
                                                                    ) : (
                                                                        <div className="grid grid-cols-1 gap-2.5">
                                                                            {beforePhotos.map((ph, idx) => (
                                                                                <button
                                                                                    key={idx}
                                                                                    type="button"
                                                                                    onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                                    className="overflow-hidden rounded-2xl border border-slate-200/80 transition hover:opacity-95"
                                                                                >
                                                                                    <img src={ph.url} alt="" className="h-64 w-full object-cover" />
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
                                                                        <p className="text-xs italic text-slate-400">Tidak ada foto</p>
                                                                    ) : (
                                                                        <div className="grid grid-cols-1 gap-2.5">
                                                                            {afterPhotos.map((ph, idx) => (
                                                                                <button
                                                                                    key={idx}
                                                                                    type="button"
                                                                                    onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                                    className="overflow-hidden rounded-2xl border border-slate-200/80 transition hover:opacity-95"
                                                                                >
                                                                                    <img src={ph.url} alt="" className="h-64 w-full object-cover" />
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
                                                                    <span className={cn('absolute top-2 left-2 rounded-full px-2 py-0.5 text-[9.5px] font-bold', badge.badgeClass)}>
                                                                        {badge.label}
                                                                    </span>
                                                                </button>
                                                            );
                                                        })}
                                                </div>
                                            </div>
                                        )}
                                    </div>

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
                                        ) : null}
                                    </div>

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
                                                                    <td className="px-6 py-3 font-semibold text-slate-800">{inv.supplier_name}</td>
                                                                    <td className="px-4 py-3 text-slate-500">{inv.invoice_number || '—'}</td>
                                                                    <td className="px-4 py-3">
                                                                        <span
                                                                            className={cn(
                                                                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                                isPaid ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800',
                                                                            )}
                                                                        >
                                                                            <span className={cn('h-1.5 w-1.5 rounded-full', isPaid ? 'bg-emerald-500' : 'bg-amber-500')} />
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
                /* VIEW A: ARSIP DAILY REPORTS (LHP) — 3 KPI + 6-COLUMN WEATHER-TINTED GRID */
                <>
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

                    <div className="flex flex-wrap items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setImportModalOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-700"
                        >
                            <FileUp className="h-3.5 w-3.5" />
                            Import PDF Holsite
                        </button>
                        <button
                            type="button"
                            onClick={openCreateForm}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-400 to-blue-500 px-4 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Buat LHP Baru
                        </button>
                    </div>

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
                                            onClick={() => {
                                                setSelectedReportId(rep.id);
                                                setViewMode('detail');
                                            }}
                                            className={cn(
                                                'flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs transition hover:shadow-md',
                                                wt.cardBg,
                                            )}
                                        >
                                            <div>
                                                <div className="flex items-center gap-2.5">
                                                    <span className={cn('inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl shadow-2xs', wt.iconBox)}>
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
                                                        isFinal ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700',
                                                    )}
                                                >
                                                    {isFinal ? 'Final' : 'Draft'}
                                                </span>

                                                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditForm(rep)}
                                                        title="Edit LHP"
                                                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <Edit3 className="h-3 w-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExportPdfReport(rep)}
                                                        title="Unduh PDF (Klien / Perusahaan)"
                                                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                    >
                                                        <Send className="h-3 w-3" />
                                                    </button>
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

                        <div className="space-y-4 p-5">
                            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5 text-xs">
                                <span className="text-slate-500">
                                    No. Nota: <strong className="text-slate-800">{selectedInvoice.invoice_number}</strong>
                                </span>
                                <span className="font-num font-bold text-slate-900">
                                    {formatRp(selectedInvoice.total_amount)}
                                </span>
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

            {/* Modal: Bulk Import PDF LHP Holsite */}
            {importModalOpen && (
                <div
                    onClick={() => !importing && setImportModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={submitImportPdfs}
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#F4F7FB] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-6 py-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-blue-600 shadow-2xs">
                                    <FileUp className="h-5 w-5" />
                                </span>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Import PDF LHP Holsite</h3>
                                    <p className="text-xs text-slate-500">
                                        Mendukung format <strong>Versi Klien</strong> maupun <strong>Versi Perusahaan</strong> — foto ikut diekstrak.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={importing}
                                onClick={() => setImportModalOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:text-slate-900"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4">
                            <div
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setImportDragging(true);
                                }}
                                onDragLeave={() => setImportDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setImportDragging(false);
                                    addImportFiles(e.dataTransfer.files);
                                }}
                                className={cn(
                                    'flex flex-col items-center justify-center rounded-2xl border-2 border-dashed bg-white px-5 py-8 text-center transition',
                                    importDragging ? 'border-blue-400 bg-blue-50/70' : 'border-slate-200 hover:border-slate-300',
                                )}
                            >
                                <CloudUpload className="h-8 w-8 text-blue-500" />
                                <p className="mt-2 text-xs font-bold text-slate-800">
                                    Tarik banyak file PDF LHP Holsite ke sini
                                </p>
                                <p className="mt-1 text-[11px] text-slate-400">
                                    Format .pdf · maks 50 file sekali import · 15 MB per file
                                </p>
                                <label className="mt-3.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
                                    <FileText className="h-3.5 w-3.5 text-slate-500" />
                                    Pilih File PDF
                                    <input
                                        type="file"
                                        accept=".pdf,application/pdf"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            addImportFiles(e.target.files);
                                            e.currentTarget.value = '';
                                        }}
                                    />
                                </label>
                            </div>

                            {importFiles.length > 0 && (
                                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                                    <div className="mb-2 flex items-center justify-between text-xs">
                                        <span className="font-bold text-slate-800">
                                            {importFiles.length} file PDF siap diimpor
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setImportFiles([])}
                                            className="font-semibold text-rose-600 hover:underline"
                                        >
                                            Hapus semua
                                        </button>
                                    </div>
                                    <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                                        {importFiles.map((file, idx) => (
                                            <li
                                                key={`${file.name}-${file.size}-${idx}`}
                                                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-1.5 text-xs"
                                            >
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <FileText className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                                    <span className="truncate font-medium text-slate-700">{file.name}</span>
                                                    <span className="shrink-0 text-[10.5px] text-slate-400">
                                                        {(file.size / 1024).toFixed(0)} KB
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setImportFiles((prev) => prev.filter((_, i) => i !== idx))}
                                                    className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                                                >
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={importOverwrite}
                                    onChange={(e) => setImportOverwrite(e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span>
                                    Timpa laporan jika sudah ada LHP pada <strong>tanggal yang sama</strong>
                                </span>
                            </label>
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 bg-white px-6 py-3.5">
                            <span className="text-[11px] text-slate-500">
                                Tanggal, cuaca, pekerjaan, foto Sebelum/Sesudah, kendala &amp; penginput diekstrak otomatis.
                            </span>
                            <div className="flex shrink-0 items-center gap-2">
                                <button
                                    type="button"
                                    disabled={importing}
                                    onClick={() => setImportModalOpen(false)}
                                    className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={importFiles.length === 0 || importing}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                                >
                                    <FileUp className="h-3.5 w-3.5" />
                                    {importing ? 'Mengimpor...' : `Import ${importFiles.length || ''} PDF`}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: Pilih Versi Export PDF (Klien vs Perusahaan) */}
            {exportPdfReport && (
                <div
                    onClick={() => setExportPdfReport(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Unduh PDF Laporan Harian</h3>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    {exportPdfReport.ref_no} · {exportPdfReport.report_date_short || exportPdfReport.report_date_formatted}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setExportPdfReport(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-3 p-5">
                            <a
                                href={route('construction.projects.daily-reports.pdf', {
                                    project: projectId,
                                    report: exportPdfReport.id,
                                    audience: 'client',
                                })}
                                onClick={() => setExportPdfReport(null)}
                                className="group flex items-start gap-3.5 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 to-white p-4 transition hover:border-emerald-400 hover:shadow-md"
                            >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                                    <Users className="h-5 w-5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-sm font-bold text-slate-900">Versi Klien</p>
                                        <Download className="h-4 w-4 text-emerald-600 transition group-hover:translate-y-0.5" />
                                    </div>
                                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">
                                        Cuaca, kehadiran, item pekerjaan, foto Sebelum/Sesudah, kendala &amp; catatan — <strong>tanpa nominal pembelian material</strong>.
                                    </p>
                                </div>
                            </a>

                            <a
                                href={route('construction.projects.daily-reports.pdf', {
                                    project: projectId,
                                    report: exportPdfReport.id,
                                    audience: 'company',
                                })}
                                onClick={() => setExportPdfReport(null)}
                                className="group flex items-start gap-3.5 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/80 to-white p-4 transition hover:border-amber-400 hover:shadow-md"
                            >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F2744] text-amber-300 shadow-xs">
                                    <Building2 className="h-5 w-5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="text-sm font-bold text-slate-900">Versi Perusahaan (Internal)</p>
                                        <Download className="h-4 w-4 text-amber-600 transition group-hover:translate-y-0.5" />
                                    </div>
                                    <p className="mt-0.5 text-[11.5px] leading-relaxed text-slate-600">
                                        Laporan lengkap termasuk tabel <strong>Pembelian Material, Supplier, Status &amp; Total Nominal</strong>.
                                    </p>
                                </div>
                            </a>
                        </div>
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
