import * as React from 'react';
import { useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    ArrowLeft,
    Camera,
    CheckCircle2,
    CloudSun,
    Download,
    Edit3,
    FileText,
    Plus,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { ImageLightbox, LightboxImage } from '@/Components/ImageLightbox';
import { formatCompactRp, formatRp, WEATHER_META } from '@/lib/construction';
import { cn } from '@/lib/utils';
import {
    DailyReportPhoto,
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
    projectProgressPercent: number;
    todayIso: string;
    dailyReports: DailyReportRow[];
    workerAttendances: WorkerAttendanceRow[];
    purchases: PurchaseSummaryInput[];
    onOpenAttendanceTab?: () => void;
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

export function ProjectDailyReportsTab({
    projectId,
    projectProgressPercent,
    todayIso,
    dailyReports,
    workerAttendances,
    purchases,
    onOpenAttendanceTab,
}: ProjectDailyReportsTabProps) {
    const [selectedReportId, setSelectedReportId] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [weatherFilter, setWeatherFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'final'>('all');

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

    const selectedReport = useMemo(
        () => dailyReports.find((r) => r.id === selectedReportId) ?? null,
        [dailyReports, selectedReportId],
    );

    const dominantWeather = useMemo(() => {
        if (dailyReports.length === 0) return '-';
        const counts = new Map<string, number>();
        dailyReports.slice(0, 7).forEach((r) => {
            counts.set(r.weather_morning, (counts.get(r.weather_morning) ?? 0) + 1);
        });
        let best = 'cerah';
        let bestCount = -1;
        counts.forEach((c, k) => {
            if (c > bestCount) {
                best = k;
                bestCount = c;
            }
        });
        return WEATHER_META[best]?.label ?? best;
    }, [dailyReports]);

    const filteredReports = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return dailyReports.filter((rep) => {
            if (statusFilter !== 'all' && (rep.status || 'final') !== statusFilter) return false;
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
                rep.work_summary.toLowerCase().includes(q)
            );
        });
    }, [dailyReports, searchQuery, weatherFilter, statusFilter]);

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

    return (
        <div className="space-y-4">
            {/* DETAIL VIEW (HOLSITE 2-COLUMN LAYOUT) */}
            {selectedReport ? (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setSelectedReportId(null)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                Arsip LHP
                            </button>
                            <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                                {selectedReport.ref_no}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                                {selectedReport.report_date_formatted}
                            </span>
                            <span
                                className={cn(
                                    'rounded-full px-2.5 py-0.5 text-[10.5px] font-bold',
                                    (selectedReport.status || 'final') === 'final'
                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                        : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                                )}
                            >
                                {(selectedReport.status || 'final') === 'final' ? 'Final' : 'Draft'}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => toggleReportStatus(selectedReport)}
                                className="inline-flex h-8 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {(selectedReport.status || 'final') === 'final' ? 'Ubah ke Draft' : 'Finalisasi LHP'}
                            </button>
                            <a
                                href={route('construction.projects.daily-reports.pdf', [projectId, selectedReport.id])}
                                className="inline-flex h-8 items-center gap-1 rounded-full bg-[#12203B] px-3.5 text-xs font-semibold text-white hover:bg-[#1B3158]"
                            >
                                <Download className="h-3.5 w-3.5" />
                                Bagikan sebagai PDF
                            </a>
                            <button
                                type="button"
                                onClick={() => openEditModal(selectedReport)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                                title="Edit Laporan"
                            >
                                <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (confirm(`Hapus Laporan Harian ${selectedReport.ref_no}?`)) {
                                        router.delete(
                                            route('construction.projects.daily-reports.destroy', [projectId, selectedReport.id]),
                                            {
                                                preserveScroll: true,
                                                onSuccess: () => setSelectedReportId(null),
                                            },
                                        );
                                    }
                                }}
                                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                                title="Hapus Laporan"
                            >
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        {/* Left Sidebar */}
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm text-xs space-y-2.5">
                                <h4 className="font-bold text-slate-900">Informasi Laporan</h4>
                                <div className="flex justify-between border-b border-slate-100 pb-2">
                                    <span className="text-slate-400">Tanggal</span>
                                    <span className="font-semibold text-slate-800">{selectedReport.report_date_formatted}</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-100 pb-2">
                                    <span className="text-slate-400">Penginput</span>
                                    <span className="font-semibold text-slate-800">{selectedReport.creator_name}</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-100 pb-2">
                                    <span className="text-slate-400">Cuaca Pagi</span>
                                    <span className="font-semibold text-slate-800">
                                        {WEATHER_META[selectedReport.weather_morning]?.label ?? selectedReport.weather_morning}
                                    </span>
                                </div>
                                <div className="flex justify-between border-b border-slate-100 pb-2">
                                    <span className="text-slate-400">Cuaca Sore</span>
                                    <span className="font-semibold text-slate-800">
                                        {WEATHER_META[selectedReport.weather_afternoon]?.label ?? selectedReport.weather_afternoon}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-400">Progres Fisik</span>
                                    <span className="font-num font-bold text-indigo-700">
                                        {selectedReport.progress_percent ?? projectProgressPercent}%
                                    </span>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                                <h4 className="mb-3 text-xs font-bold text-slate-900">Ringkasan</h4>
                                <div className="grid grid-cols-2 gap-2.5 text-center">
                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="font-num text-lg font-bold text-slate-900">
                                            {selectedReport.work_items?.length ?? 0}
                                        </p>
                                        <p className="text-[10.5px] text-slate-500">Pekerjaan</p>
                                    </div>
                                    <div className="rounded-xl bg-slate-50 p-3">
                                        <p className="font-num text-lg font-bold text-slate-900">
                                            {selectedReport.photos?.length ?? 0}
                                        </p>
                                        <p className="text-[10.5px] text-slate-500">Foto</p>
                                    </div>
                                    <div className="rounded-xl bg-emerald-50 p-3">
                                        <p className="font-num text-lg font-bold text-emerald-800">
                                            {selectedReport.auto_snapshot.attendance.total_workers_present}
                                        </p>
                                        <p className="text-[10.5px] text-emerald-700">Pekerja Hadir</p>
                                    </div>
                                    <div className="rounded-xl bg-amber-50 p-3">
                                        <p className="font-num text-lg font-bold text-amber-800">
                                            {selectedReport.auto_snapshot.purchases.purchases_count}
                                        </p>
                                        <p className="text-[10.5px] text-amber-700">Pembelian</p>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-5 text-xs">
                                <h4 className="font-bold text-amber-900">Kendala &amp; Catatan</h4>
                                <p className="mt-1.5 whitespace-pre-line text-amber-950">
                                    {selectedReport.issues || 'Tidak ada kendala berarti.'}
                                </p>
                                {selectedReport.tomorrow_plan && (
                                    <div className="mt-3 border-t border-amber-200/80 pt-3">
                                        <h5 className="font-bold text-slate-700">Rencana Besok</h5>
                                        <p className="mt-1 whitespace-pre-line text-slate-700">
                                            {selectedReport.tomorrow_plan}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right Main */}
                        <div className="space-y-4 lg:col-span-2">
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm space-y-4">
                                <div>
                                    <h4 className="text-xs font-bold text-slate-900">Pekerjaan Hari Ini</h4>
                                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-700">
                                        {selectedReport.work_summary}
                                    </p>
                                </div>

                                {selectedReport.work_items?.map((wi, wiIdx) => {
                                    const beforePhotos = (selectedReport.photos ?? []).filter(
                                        (p) => p.work_item_index === wiIdx && p.type === 'before',
                                    );
                                    const afterPhotos = (selectedReport.photos ?? []).filter(
                                        (p) => p.work_item_index === wiIdx && p.type === 'after',
                                    );
                                    return (
                                        <div key={wiIdx} className="rounded-xl border border-slate-200/80 p-4 space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <p className="text-xs font-bold text-slate-900">
                                                        {wiIdx + 1}. {wi.title}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {[wi.area, wi.volume, wi.notes].filter(Boolean).join(' · ') || '-'}
                                                    </p>
                                                </div>
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize',
                                                        wi.status === 'selesai'
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : wi.status === 'kendala'
                                                              ? 'bg-rose-50 text-rose-700'
                                                              : 'bg-sky-50 text-sky-700',
                                                    )}
                                                >
                                                    {wi.status}
                                                </span>
                                            </div>

                                            {(beforePhotos.length > 0 || afterPhotos.length > 0) && (
                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                                    <div className="rounded-xl bg-amber-50/50 p-2.5">
                                                        <p className="mb-1.5 text-[10px] font-bold tracking-wider text-amber-800 uppercase">
                                                            Sebelum Dikerjakan
                                                        </p>
                                                        <div className="flex flex-wrap gap-2">
                                                            {beforePhotos.length === 0 ? (
                                                                <span className="text-[11px] text-slate-400">Tidak ada foto</span>
                                                            ) : (
                                                                beforePhotos.map((ph, idx) => (
                                                                    <button
                                                                        key={idx}
                                                                        type="button"
                                                                        onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                        className="overflow-hidden rounded-lg border border-amber-200"
                                                                    >
                                                                        <img src={ph.url} alt="" className="h-24 w-32 object-cover" />
                                                                    </button>
                                                                ))
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="rounded-xl bg-emerald-50/50 p-2.5">
                                                        <p className="mb-1.5 text-[10px] font-bold tracking-wider text-emerald-800 uppercase">
                                                            Sudah Dikerjakan
                                                        </p>
                                                        <div className="flex flex-wrap gap-2">
                                                            {afterPhotos.length === 0 ? (
                                                                <span className="text-[11px] text-slate-400">Tidak ada foto</span>
                                                            ) : (
                                                                afterPhotos.map((ph, idx) => (
                                                                    <button
                                                                        key={idx}
                                                                        type="button"
                                                                        onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                                        className="overflow-hidden rounded-lg border border-emerald-200"
                                                                    >
                                                                        <img src={ph.url} alt="" className="h-24 w-32 object-cover" />
                                                                    </button>
                                                                ))
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                                {/* General / Unbound Photos */}
                                {(selectedReport.photos ?? []).some((p) => p.work_item_index === null || p.work_item_index === undefined) && (
                                    <div>
                                        <p className="mb-2 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                            Dokumentasi Umum
                                        </p>
                                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                            {(selectedReport.photos ?? [])
                                                .filter((p) => p.work_item_index === null || p.work_item_index === undefined)
                                                .map((ph, idx) => {
                                                    const badge = PHOTO_TYPE_LABELS[ph.type] ?? PHOTO_TYPE_LABELS.progress;
                                                    return (
                                                        <button
                                                            key={idx}
                                                            type="button"
                                                            onClick={() => openReportGallery(selectedReport.photos, selectedReport.photos.indexOf(ph))}
                                                            className="relative overflow-hidden rounded-xl border border-slate-200"
                                                        >
                                                            <img src={ph.url} alt="" className="h-28 w-full object-cover" />
                                                            <span
                                                                className={cn(
                                                                    'absolute top-1.5 left-1.5 rounded-full px-2 py-0.5 text-[9.5px] font-bold',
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

                            {/* Auto-pulled Attendance */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h4 className="text-xs font-bold text-slate-900">Laporan Kehadiran Pekerja (Otomatis)</h4>
                                    {onOpenAttendanceTab && (
                                        <button
                                            type="button"
                                            onClick={onOpenAttendanceTab}
                                            className="text-[11px] font-semibold text-[#1B3158] hover:underline"
                                        >
                                            Lihat Detail Kehadiran →
                                        </button>
                                    )}
                                </div>
                                <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                                    <div className="rounded-xl bg-emerald-50 p-2.5 font-bold text-emerald-800">
                                        Hadir: {selectedReport.auto_snapshot.attendance.present_count + selectedReport.auto_snapshot.attendance.half_day_count}
                                    </div>
                                    <div className="rounded-xl bg-violet-50 p-2.5 font-bold text-violet-800">
                                        Sakit: {selectedReport.auto_snapshot.attendance.sick_count ?? 0}
                                    </div>
                                    <div className="rounded-xl bg-sky-50 p-2.5 font-bold text-sky-800">
                                        Izin: {selectedReport.auto_snapshot.attendance.permit_count}
                                    </div>
                                    <div className="rounded-xl bg-rose-50 p-2.5 font-bold text-rose-800">
                                        Alpa: {selectedReport.auto_snapshot.attendance.absent_count}
                                    </div>
                                </div>
                            </div>

                            {/* Auto-pulled Material Purchases */}
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                                    <h4 className="text-xs font-bold text-slate-900">Pembelian Material Hari Ini (Otomatis)</h4>
                                    <span className="font-num text-xs font-bold text-amber-800">
                                        {formatRp(selectedReport.auto_snapshot.purchases.total_spend)}
                                    </span>
                                </div>
                                {selectedReport.auto_snapshot.purchases.items.length === 0 ? (
                                    <p className="px-5 py-6 text-center text-xs text-slate-400">
                                        Tidak ada transaksi pembelian material di tanggal ini.
                                    </p>
                                ) : (
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-2">Material</th>
                                                <th className="px-3 py-2">Supplier</th>
                                                <th className="px-3 py-2 text-right">Qty</th>
                                                <th className="px-5 py-2 text-right">Total</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {selectedReport.auto_snapshot.purchases.items.map((pi, idx) => (
                                                <tr key={idx}>
                                                    <td className="px-5 py-2 font-medium text-slate-800">{pi.material_name}</td>
                                                    <td className="px-3 py-2 text-slate-500">{pi.supplier_name}</td>
                                                    <td className="font-num px-3 py-2 text-right">
                                                        {pi.quantity} {pi.unit}
                                                    </td>
                                                    <td className="font-num px-5 py-2 text-right font-semibold">
                                                        {formatRp(pi.total_price)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                /* ARCHIVE VIEW */
                <>
                    {/* 3 Holsite KPI Cards */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                            <p className="text-[11px] font-semibold text-slate-500">Total Laporan</p>
                            <p className="font-num mt-1 text-2xl font-bold text-slate-900">{dailyReports.length}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                {dailyReports.filter((r) => (r.status || 'final') === 'draft').length} draft
                            </p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                            <p className="text-[11px] font-semibold text-slate-500">Cuaca Dominan</p>
                            <p className="mt-1 text-2xl font-bold text-slate-900">{dominantWeather}</p>
                            <p className="mt-0.5 text-[11px] text-slate-400">7 laporan terakhir</p>
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                            <p className="text-[11px] font-semibold text-slate-500">Update Terakhir</p>
                            <p className="mt-1 text-xl font-bold text-slate-900">
                                {dailyReports[0]?.report_date_formatted ?? 'Belum ada'}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                {dailyReports[0] ? `${dailyReports[0].ref_no}` : '-'}
                            </p>
                        </div>
                    </div>

                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari tanggal/pekerjaan..."
                                    className="h-9 w-48 rounded-full border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs"
                                />
                            </div>
                            <select
                                value={weatherFilter}
                                onChange={(e) => setWeatherFilter(e.target.value)}
                                className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs"
                            >
                                <option value="all">Semua Cuaca</option>
                                {Object.entries(WEATHER_META).map(([k, v]) => (
                                    <option key={k} value={k}>
                                        {v.label}
                                    </option>
                                ))}
                            </select>
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'final')}
                                className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs"
                            >
                                <option value="all">Semua Status</option>
                                <option value="final">Final</option>
                                <option value="draft">Draft</option>
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Buat LHP Baru
                        </button>
                    </div>

                    {/* Archive Cards */}
                    {filteredReports.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
                            <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                            <p className="text-xs font-semibold text-slate-700">Belum ada Laporan Harian Proyek (LHP)</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                            {filteredReports.map((rep) => {
                                const wm = WEATHER_META[rep.weather_morning] ?? WEATHER_META.cerah;
                                const isFinal = (rep.status || 'final') === 'final';
                                return (
                                    <article
                                        key={rep.id}
                                        onClick={() => setSelectedReportId(rep.id)}
                                        className="cursor-pointer rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-[#1B3158]/40 hover:shadow-md"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                                    {rep.ref_no}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                                                        isFinal
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-amber-50 text-amber-800',
                                                    )}
                                                >
                                                    {isFinal ? 'Final' : 'Draft'}
                                                </span>
                                                <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold', wm.badgeClass)}>
                                                    <CloudSun className="h-3 w-3" /> {wm.label}
                                                </span>
                                            </div>
                                            <span className="font-num text-[11px] font-bold text-indigo-700">
                                                {rep.progress_percent ?? projectProgressPercent}%
                                            </span>
                                        </div>

                                        <h4 className="mt-2.5 text-sm font-bold text-slate-900">
                                            {rep.report_date_formatted}
                                        </h4>
                                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">{rep.work_summary}</p>

                                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                                            <span>
                                                {rep.auto_snapshot.attendance.total_workers_present} pekerja ·{' '}
                                                {rep.work_items?.length ?? 0} item · {rep.photos?.length ?? 0} foto
                                            </span>
                                            <span className="font-semibold text-[#1B3158]">Lihat Detail →</span>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </>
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
                                        <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3 space-y-2">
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

                                {/* Preview of attached photos */}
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
