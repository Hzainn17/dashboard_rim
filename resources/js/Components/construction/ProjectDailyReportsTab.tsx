import * as React from 'react';
import { useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    Camera,
    CloudSun,
    Download,
    Edit3,
    FileText,
    Plus,
    Trash2,
    X,
} from 'lucide-react';
import { ImageLightbox, LightboxImage } from '@/Components/ImageLightbox';
import { formatCompactRp, WEATHER_META } from '@/lib/construction';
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
}

interface NewPhotoDraft {
    file: File;
    previewUrl: string;
    type: 'before' | 'after' | 'progress';
    caption: string;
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
}: ProjectDailyReportsTabProps) {
    const [modalOpen, setModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);

    const [reportDate, setReportDate] = useState(todayIso);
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

    const openCreateModal = () => {
        setEditingId(null);
        setReportDate(todayIso);
        setWeatherMorning('cerah');
        setWeatherAfternoon('cerah');
        setProgressPercent(String(projectProgressPercent));
        setSyncProgress(true);
        setWorkSummary('');
        setWorkItems([{ title: '', area: '', volume: '', status: 'proses' }]);
        setIssues('');
        setTomorrowPlan('');
        setExistingPhotos([]);
        setNewPhotos([]);
        setModalOpen(true);
    };

    const openEditModal = (rep: DailyReportRow) => {
        setEditingId(rep.id);
        setReportDate(rep.report_date);
        setWeatherMorning(rep.weather_morning);
        setWeatherAfternoon(rep.weather_afternoon);
        setProgressPercent(rep.progress_percent !== null ? String(rep.progress_percent) : String(projectProgressPercent));
        setSyncProgress(false);
        setWorkSummary(rep.work_summary);
        setWorkItems(rep.work_items?.length ? rep.work_items : [{ title: '', area: '', volume: '', status: 'proses' }]);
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

    const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>, defaultType: 'before' | 'after' | 'progress') => {
        const files = Array.from(e.target.files ?? []);
        if (files.length === 0) return;
        const mapped = files.map<NewPhotoDraft>((file) => ({
            file,
            previewUrl: URL.createObjectURL(file),
            type: defaultType,
            caption: '',
        }));
        setNewPhotos((prev) => [...prev, ...mapped]);
        e.target.value = '';
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!workSummary.trim()) return;

        const formData = new FormData();
        if (editingId) formData.append('report_id', String(editingId));
        formData.append('report_date', reportDate);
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
            });

        existingPhotos.forEach((ph, idx) => {
            formData.append(`existing_photos[${idx}][type]`, ph.type);
            formData.append(`existing_photos[${idx}][url]`, ph.url);
            if (ph.caption) formData.append(`existing_photos[${idx}][caption]`, ph.caption);
        });

        newPhotos.forEach((ph, idx) => {
            formData.append(`new_photos[${idx}]`, ph.file);
            formData.append(`new_photo_types[${idx}]`, ph.type);
            formData.append(`new_photo_captions[${idx}]`, ph.caption);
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
            {/* Header Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div>
                    <h3 className="text-xs font-bold text-slate-900">Laporan Harian Proyek (LHP)</h3>
                    <p className="text-[11px] text-slate-500">
                        Otomatis menarik jumlah tukang hadir dari Absensi &amp; belanja material di tanggal laporan.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Buat Laporan Harian
                </button>
            </div>

            {/* Reports Timeline */}
            {dailyReports.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
                    <FileText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <p className="text-xs font-semibold text-slate-700">Belum ada Laporan Harian Proyek (LHP)</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                        Dokumentasikan cuaca, pekerjaan harian, foto Sebelum/Sesudah, dan progres fisik lapangan di sini.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {dailyReports.map((rep) => {
                        const wm = WEATHER_META[rep.weather_morning] ?? WEATHER_META.cerah;
                        const wa = WEATHER_META[rep.weather_afternoon] ?? WEATHER_META.cerah;

                        return (
                            <article
                                key={rep.id}
                                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                                                {rep.ref_no}
                                            </span>
                                            <span className="text-sm font-bold text-slate-900">
                                                {rep.report_date_formatted}
                                            </span>
                                            {rep.progress_percent !== null && (
                                                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10.5px] font-bold text-indigo-700 ring-1 ring-indigo-200">
                                                    Progres {rep.progress_percent}%
                                                </span>
                                            )}
                                            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold', wm.badgeClass)}>
                                                <CloudSun className="h-3 w-3" /> Pagi: {wm.label}
                                            </span>
                                            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold', wa.badgeClass)}>
                                                Sore: {wa.label}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-[11px] text-slate-400">
                                            Dilaporkan oleh {rep.creator_name}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        <a
                                            href={route('construction.projects.daily-reports.pdf', [projectId, rep.id])}
                                            className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            PDF LHP
                                        </a>
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(rep)}
                                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                            title="Edit LHP"
                                        >
                                            <Edit3 className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (confirm(`Hapus Laporan Harian ${rep.ref_no}?`)) {
                                                    router.delete(
                                                        route('construction.projects.daily-reports.destroy', [projectId, rep.id]),
                                                        { preserveScroll: true },
                                                    );
                                                }
                                            }}
                                            className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                                            title="Hapus LHP"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="space-y-4 p-5">
                                    {/* Auto-pulled snapshot strip */}
                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Tukang Hadir</p>
                                            <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                                                {rep.auto_snapshot.attendance.total_workers_present} Org
                                            </p>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Total Lembur</p>
                                            <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                                                {rep.auto_snapshot.attendance.total_overtime_hours} Jam
                                            </p>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Estimasi Upah</p>
                                            <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                                                {formatCompactRp(rep.auto_snapshot.attendance.total_wage)}
                                            </p>
                                        </div>
                                        <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                                            <p className="text-[10px] font-semibold text-slate-400 uppercase">Belanja Material</p>
                                            <p className="font-num mt-0.5 text-sm font-bold text-amber-800">
                                                {formatCompactRp(rep.auto_snapshot.purchases.total_spend)}
                                                {rep.auto_snapshot.purchases.purchases_count > 0
                                                    ? ` (${rep.auto_snapshot.purchases.purchases_count} nota)`
                                                    : ''}
                                            </p>
                                        </div>
                                    </div>

                                    <div>
                                        <p className="text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                            Uraian Pekerjaan
                                        </p>
                                        <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-slate-800">
                                            {rep.work_summary}
                                        </p>
                                    </div>

                                    {rep.work_items && rep.work_items.length > 0 && (
                                        <div className="overflow-x-auto rounded-xl border border-slate-100">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-3.5 py-2">Item Pekerjaan</th>
                                                        <th className="px-3 py-2">Area</th>
                                                        <th className="px-3 py-2">Volume</th>
                                                        <th className="px-3 py-2">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {rep.work_items.map((wi, idx) => (
                                                        <tr key={idx}>
                                                            <td className="px-3.5 py-2 font-medium text-slate-800">{wi.title}</td>
                                                            <td className="px-3 py-2 text-slate-500">{wi.area || '-'}</td>
                                                            <td className="px-3 py-2 text-slate-500">{wi.volume || '-'}</td>
                                                            <td className="px-3 py-2">
                                                                <span
                                                                    className={cn(
                                                                        'rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize',
                                                                        wi.status === 'selesai'
                                                                            ? 'bg-emerald-50 text-emerald-700'
                                                                            : wi.status === 'kendala'
                                                                              ? 'bg-rose-50 text-rose-700'
                                                                              : 'bg-sky-50 text-sky-700',
                                                                    )}
                                                                >
                                                                    {wi.status}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    {(rep.issues || rep.tomorrow_plan) && (
                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            {rep.issues && (
                                                <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3">
                                                    <p className="text-[10px] font-bold text-amber-800 uppercase">Kendala Lapangan</p>
                                                    <p className="mt-1 whitespace-pre-line text-xs text-amber-950">{rep.issues}</p>
                                                </div>
                                            )}
                                            {rep.tomorrow_plan && (
                                                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
                                                    <p className="text-[10px] font-bold text-slate-600 uppercase">Rencana Besok</p>
                                                    <p className="mt-1 whitespace-pre-line text-xs text-slate-800">{rep.tomorrow_plan}</p>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {rep.photos && rep.photos.length > 0 && (
                                        <div>
                                            <p className="mb-2 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                Dokumentasi Foto ({rep.photos.length})
                                            </p>
                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                                {rep.photos.map((ph, idx) => {
                                                    const badge = PHOTO_TYPE_LABELS[ph.type] ?? PHOTO_TYPE_LABELS.progress;
                                                    return (
                                                        <button
                                                            key={idx}
                                                            type="button"
                                                            onClick={() => openReportGallery(rep.photos, idx)}
                                                            className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-left"
                                                        >
                                                            <img
                                                                src={ph.url}
                                                                alt={ph.caption || 'Foto lapangan'}
                                                                className="h-32 w-full object-cover transition group-hover:scale-105"
                                                            />
                                                            <span
                                                                className={cn(
                                                                    'absolute top-2 left-2 rounded-full px-2 py-0.5 text-[9.5px] font-bold shadow-xs',
                                                                    badge.badgeClass,
                                                                )}
                                                            >
                                                                {badge.label}
                                                            </span>
                                                            {ph.caption && (
                                                                <p className="truncate bg-white px-2.5 py-1.5 text-[10.5px] font-medium text-slate-700">
                                                                    {ph.caption}
                                                                </p>
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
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
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Tanggal *</label>
                                        <input
                                            type="date"
                                            required
                                            value={reportDate}
                                            onChange={(e) => setReportDate(e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Cuaca Pagi</label>
                                        <select
                                            value={weatherMorning}
                                            onChange={(e) => setWeatherMorning(e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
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
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                        >
                                            {Object.entries(WEATHER_META).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Progres Fisik (%)</label>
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
                                        Auto-tarik tanggal <strong>{reportDate}</strong>:{' '}
                                        <strong>{livePreview.present} pekerja hadir</strong> ({formatCompactRp(livePreview.wage)}) ·{' '}
                                        <strong>{livePreview.purchasesCount} nota belanja</strong> ({formatCompactRp(livePreview.spend)})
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
                                        rows={3}
                                        value={workSummary}
                                        onChange={(e) => setWorkSummary(e.target.value)}
                                        placeholder="Contoh: Pengecoran sloof area depan & pemasangan bekisting kolom lantai 1..."
                                        className="mt-1 w-full rounded-xl border border-slate-200 p-3 text-xs"
                                    />
                                </div>

                                {/* Dynamic Work Items */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-semibold text-slate-700">Rincian Item Pekerjaan (Opsional)</label>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setWorkItems((prev) => [
                                                    ...prev,
                                                    { title: '', area: '', volume: '', status: 'proses' },
                                                ])
                                            }
                                            className="text-[11px] font-semibold text-[#1B3158] hover:underline"
                                        >
                                            + Tambah Baris
                                        </button>
                                    </div>
                                    {workItems.map((wi, idx) => (
                                        <div key={idx} className="grid grid-cols-12 gap-2">
                                            <input
                                                type="text"
                                                placeholder="Pekerjaan"
                                                value={wi.title}
                                                onChange={(e) =>
                                                    setWorkItems((prev) =>
                                                        prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)),
                                                    )
                                                }
                                                className="col-span-5 h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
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
                                                className="col-span-3 h-8 rounded-lg border border-slate-200 px-2.5 text-xs"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Volume"
                                                value={wi.volume ?? ''}
                                                onChange={(e) =>
                                                    setWorkItems((prev) =>
                                                        prev.map((x, i) => (i === idx ? { ...x, volume: e.target.value } : x)),
                                                    )
                                                }
                                                className="col-span-2 h-8 rounded-lg border border-slate-200 px-2 text-xs"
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

                                {/* Photo Uploader */}
                                <div className="space-y-2.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <label className="text-xs font-semibold text-slate-700">
                                            Foto Dokumentasi (Sebelum / Sesudah / Progres)
                                        </label>
                                        <div className="flex flex-wrap gap-1.5">
                                            {(['before', 'after', 'progress'] as const).map((t) => (
                                                <label
                                                    key={t}
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                                >
                                                    <Camera className="h-3 w-3" />
                                                    + {PHOTO_TYPE_LABELS[t].label}
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        multiple
                                                        onChange={(e) => handleAddFiles(e, t)}
                                                        className="hidden"
                                                    />
                                                </label>
                                            ))}
                                        </div>
                                    </div>

                                    {(existingPhotos.length > 0 || newPhotos.length > 0) && (
                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                            {existingPhotos.map((ph, idx) => (
                                                <div
                                                    key={`ex-${idx}`}
                                                    className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2"
                                                >
                                                    <img src={ph.url} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <select
                                                            value={ph.type}
                                                            onChange={(e) =>
                                                                setExistingPhotos((prev) =>
                                                                    prev.map((x, i) =>
                                                                        i === idx
                                                                            ? { ...x, type: e.target.value as DailyReportPhoto['type'] }
                                                                            : x,
                                                                    ),
                                                                )
                                                            }
                                                            className="h-7 rounded-md border border-slate-200 px-1.5 text-[11px] font-semibold"
                                                        >
                                                            <option value="before">Sebelum</option>
                                                            <option value="after">Sesudah</option>
                                                            <option value="progress">Progres</option>
                                                        </select>
                                                        <input
                                                            type="text"
                                                            value={ph.caption ?? ''}
                                                            placeholder="Keterangan foto..."
                                                            onChange={(e) =>
                                                                setExistingPhotos((prev) =>
                                                                    prev.map((x, i) =>
                                                                        i === idx ? { ...x, caption: e.target.value } : x,
                                                                    ),
                                                                )
                                                            }
                                                            className="h-7 w-full rounded-md border border-slate-200 px-2 text-[11px]"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setExistingPhotos((prev) => prev.filter((_, i) => i !== idx))}
                                                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}

                                            {newPhotos.map((ph, idx) => (
                                                <div
                                                    key={`new-${idx}`}
                                                    className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-2"
                                                >
                                                    <img
                                                        src={ph.previewUrl}
                                                        alt=""
                                                        className="h-14 w-14 shrink-0 rounded-lg object-cover"
                                                    />
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <select
                                                            value={ph.type}
                                                            onChange={(e) =>
                                                                setNewPhotos((prev) =>
                                                                    prev.map((x, i) =>
                                                                        i === idx
                                                                            ? { ...x, type: e.target.value as NewPhotoDraft['type'] }
                                                                            : x,
                                                                    ),
                                                                )
                                                            }
                                                            className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] font-semibold"
                                                        >
                                                            <option value="before">Sebelum</option>
                                                            <option value="after">Sesudah</option>
                                                            <option value="progress">Progres</option>
                                                        </select>
                                                        <input
                                                            type="text"
                                                            value={ph.caption}
                                                            placeholder="Keterangan foto..."
                                                            onChange={(e) =>
                                                                setNewPhotos((prev) =>
                                                                    prev.map((x, i) =>
                                                                        i === idx ? { ...x, caption: e.target.value } : x,
                                                                    ),
                                                                )
                                                            }
                                                            className="h-7 w-full rounded-md border border-slate-200 bg-white px-2 text-[11px]"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            URL.revokeObjectURL(ph.previewUrl);
                                                            setNewPhotos((prev) => prev.filter((_, i) => i !== idx));
                                                        }}
                                                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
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
