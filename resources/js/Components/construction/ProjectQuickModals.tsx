import * as React from 'react';
import { useEffect } from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    Building2,
    Check,
    CheckCircle2,
    ChevronRight,
    Info,
    ReceiptText,
    Settings,
    X,
} from 'lucide-react';
import { formatRp, PROJECT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectTimelineEntry {
    tag: string;
    title: string;
    subtitle: string;
    amount: number;
    short_date: string;
}

export interface ProjectMemberItem {
    id: number;
    name: string;
    photo_url?: string | null;
}

export interface ProjectDirectoryItem {
    id: number;
    project_code: string;
    name: string;
    client_name: string;
    client_phone: string | null;
    location: string | null;
    maps_url?: string | null;
    google_maps_url: string | null;
    cover_image_url: string | null;
    project_type: string;
    construction_type: string;
    status: string;
    progress_percent: number;
    description?: string | null;
    terms_count?: number;
    estimated_budget: number | null;
    retention_percent: number | null;
    billing_percent: number | null;
    total_inflow?: number | null;
    total_expenses: number | null;
    running_profit?: number | null;
    material_expense?: number | null;
    operational_expense?: number | null;
    est_margin: number | null;
    est_margin_percent: number | null;
    health: string | null;
    start_date: string | null;
    start_date_formatted?: string | null;
    due_date: string | null;
    due_date_formatted: string | null;
    owner_id?: number | null;
    owner_name: string;
    members: ProjectMemberItem[];
    recent_timeline?: ProjectTimelineEntry[];
}

const EDIT_TYPES = [
    'Bangunan Baru',
    'Renovasi',
    'Interior & Fit-Out',
    'Mekanikal & Elektrikal',
    'Plumbing & Utilitas',
    'Bangunan',
];

const formatPctId = (val: number): string =>
    `${val.toFixed(1).replace('.', ',')}%`;

interface ProjectDetailModalProps {
    project: ProjectDirectoryItem | null;
    canViewFinancials: boolean;
    onClose: () => void;
}

export function ProjectDetailModal({
    project,
    canViewFinancials,
    onClose,
}: ProjectDetailModalProps) {
    if (!project) {
        return null;
    }

    const st = PROJECT_STATUS_META[project.status] ?? {
        label: project.status,
        badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
        dotClass: 'bg-slate-400',
    };

    const contractVal = Number(project.estimated_budget ?? 0);
    const totalInflow = Number(project.total_inflow ?? 0);
    const materialAmt = Number(project.material_expense ?? 0);
    const operationalAmt = Number(project.operational_expense ?? 0);
    const remainingAmt = Math.max(0, Number(project.running_profit ?? 0));
    const fundBase = Math.max(contractVal, totalInflow, 1);
    const matPct = (materialAmt / fundBase) * 100;
    const opsPct = (operationalAmt / fundBase) * 100;
    const remPct = (remainingAmt / fundBase) * 100;
    const timeline = project.recent_timeline ?? [];

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="max-h-[92vh] w-full max-w-[560px] overflow-y-auto rounded-3xl border border-slate-200/80 bg-[#F4F7FB] p-5 shadow-2xl"
            >
                {/* Header */}
                <div className="mb-4 flex items-start justify-between gap-3 px-1">
                    <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-[#0B66B8]">
                            <Building2 className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                Detail Proyek
                            </h2>
                            <p className="text-xs text-slate-500">
                                Informasi kualifikasi, lokasi, dan progres operasional proyek.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="space-y-4">
                    {/* Card 1: Identitas & Parameter Proyek */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-sky-50 text-[#0B66B8]">
                                    {project.cover_image_url ? (
                                        <img
                                            src={project.cover_image_url}
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <Building2 className="h-5 w-5" />
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="truncate text-sm font-bold text-slate-900">
                                        {project.name}
                                    </h3>
                                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                        <span className="font-mono font-semibold text-slate-600">
                                            {project.project_code}
                                        </span>{' '}
                                        · {project.client_name}
                                    </p>
                                </div>
                            </div>
                            <span
                                className={cn(
                                    'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                    st.badgeClass,
                                )}
                            >
                                <span className={cn('h-1.5 w-1.5 rounded-full', st.dotClass)} />
                                {st.label}
                            </span>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                            <div>
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">Klien</p>
                                <div className="rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                    {project.client_name || '—'}
                                </div>
                            </div>
                            <div>
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">PIC Proyek</p>
                                <div className="truncate rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                    {project.owner_name || '—'}
                                </div>
                            </div>
                            {canViewFinancials && (
                                <div>
                                    <p className="mb-1 text-[11px] font-semibold text-slate-500">Nilai Kontrak</p>
                                    <div className="font-num rounded-xl bg-slate-100/85 px-3 py-2 font-bold text-slate-900">
                                        {formatRp(project.estimated_budget)}
                                    </div>
                                </div>
                            )}
                            <div>
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">Tipe Proyek</p>
                                <div className="rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                    {project.construction_type || 'Bangunan'}
                                </div>
                            </div>
                            <div>
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">Tgl Mulai</p>
                                <div className="rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                    {project.start_date_formatted || project.start_date || '—'}
                                </div>
                            </div>
                            {canViewFinancials && (
                                <div>
                                    <p className="mb-1 text-[11px] font-semibold text-slate-500">Retensi (%)</p>
                                    <div className="font-num rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                        {Number(project.retention_percent ?? 0).toFixed(2)}%
                                    </div>
                                </div>
                            )}
                            <div>
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">Target Selesai</p>
                                <div className="rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                    {project.due_date_formatted || project.due_date || '—'}
                                </div>
                            </div>
                            <div>
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">Progres Fisik</p>
                                <div className="font-num rounded-xl bg-slate-100/85 px-3 py-2 font-bold text-blue-700">
                                    {project.progress_percent}%
                                </div>
                            </div>
                            <div className="col-span-2">
                                <p className="mb-1 text-[11px] font-semibold text-slate-500">Lokasi Proyek</p>
                                <div className="rounded-xl bg-slate-100/85 px-3 py-2 font-medium text-slate-800">
                                    {project.location || 'Lokasi belum diisi'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Cashflow Proyek */}
                    {canViewFinancials && (
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                            <p className="text-xs font-bold text-[#0B66B8]">Cashflow Proyek</p>
                            <div className="mt-2 flex items-center gap-2.5">
                                <p className="font-num text-2xl font-bold tracking-tight text-slate-900">
                                    {formatRp(totalInflow)}
                                </p>
                                <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-[#0B66B8] ring-1 ring-sky-200/70">
                                    {Math.round(project.billing_percent ?? 0)}%
                                </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400">
                                Total dana masuk dari termin yang telah diterima
                            </p>

                            <div className="mt-4 flex h-6 w-full gap-1 overflow-hidden rounded-lg bg-slate-100/90 p-0.5">
                                {matPct > 0 && (
                                    <div
                                        title={`Material: ${formatRp(materialAmt)}`}
                                        className="flex items-center justify-center rounded-md bg-emerald-500 px-1 text-[10px] font-bold text-white"
                                        style={{ width: `${Math.max(matPct, 4)}%` }}
                                    >
                                        {matPct >= 6 ? formatPctId(matPct) : ''}
                                    </div>
                                )}
                                {opsPct > 0 && (
                                    <div
                                        title={`Operasional: ${formatRp(operationalAmt)}`}
                                        className="flex items-center justify-center rounded-md bg-amber-400 px-1 text-[10px] font-bold text-slate-900"
                                        style={{ width: `${Math.max(opsPct, 4)}%` }}
                                    >
                                        {opsPct >= 6 ? formatPctId(opsPct) : ''}
                                    </div>
                                )}
                                {remPct > 0 && (
                                    <div
                                        title={`Dana Tersisa: ${formatRp(remainingAmt)}`}
                                        className="flex items-center justify-center rounded-md bg-sky-400 px-1 text-[10px] font-bold text-white"
                                        style={{ width: `${Math.max(remPct, 4)}%` }}
                                    >
                                        {remPct >= 6 ? formatPctId(remPct) : ''}
                                    </div>
                                )}
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-[11px] font-medium text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                    Material
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                                    Operasional
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="h-2 w-2 rounded-full bg-sky-400" />
                                    Dana Tersisa
                                </span>
                            </div>
                        </div>
                    )}

                    {/* Card 3: Timeline */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-800">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                <Info className="h-3.5 w-3.5" />
                            </span>
                            Timeline
                        </div>
                        {timeline.length === 0 ? (
                            <p className="py-4 text-center text-xs text-slate-400">
                                Belum ada aktivitas transaksi tercatat di proyek ini.
                            </p>
                        ) : (
                            <div className="relative space-y-4 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-[1.5px] before:bg-slate-200">
                                {timeline.map((item, idx) => (
                                    <div key={idx} className="relative flex items-start justify-between gap-3">
                                        <span className="absolute top-1.5 -left-5 h-2.5 w-2.5 rounded-full bg-[#0B66B8] ring-4 ring-white" />
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-bold tracking-wider text-[#0B66B8] uppercase">
                                                {item.tag}
                                            </p>
                                            <p className="text-xs font-bold text-slate-900">{item.title}</p>
                                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                                {item.subtitle} ·{' '}
                                                <span className="font-num font-semibold text-slate-700">
                                                    {formatRp(item.amount)}
                                                </span>
                                            </p>
                                        </div>
                                        <span className="shrink-0 text-[10.5px] font-medium text-slate-400">
                                            {item.short_date}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Sticky Footer */}
                    <div className="flex items-center justify-end gap-2.5 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <button
                            type="button"
                            onClick={onClose}
                            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            Tutup
                        </button>
                        <Link
                            href={route('construction.projects.show', project.id)}
                            className="inline-flex h-9 items-center gap-1 rounded-xl bg-gradient-to-r from-[#0B66B8] to-[#0A4E94] px-4 text-xs font-semibold text-white shadow-sm transition hover:opacity-95"
                        >
                            <ChevronRight className="h-3.5 w-3.5" />
                            Lihat Detail Selengkapnya
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}

interface ProjectEditModalProps {
    project: ProjectDirectoryItem | null;
    pics: Array<{ id: number; name: string }>;
    onClose: () => void;
}

export function ProjectEditModal({
    project,
    pics,
    onClose,
}: ProjectEditModalProps) {
    const form = useForm({
        name: '',
        client_name: '',
        client_phone: '',
        location: '',
        construction_type: 'Bangunan Baru',
        owner_id: '',
        start_date: '',
        due_date: '',
        estimated_budget: 0,
        retention_percent: 0,
        status: 'ongoing',
        progress_percent: 0,
    });

    useEffect(() => {
        if (!project) {
            return;
        }
        form.setData({
            name: project.name || '',
            client_name: project.client_name || '',
            client_phone: project.client_phone || '',
            location: project.location || '',
            construction_type: project.construction_type || 'Bangunan Baru',
            owner_id: project.owner_id ? String(project.owner_id) : '',
            start_date: project.start_date || '',
            due_date: project.due_date || '',
            estimated_budget: Number(project.estimated_budget ?? 0),
            retention_percent: Number(project.retention_percent ?? 0),
            status: project.status || 'ongoing',
            progress_percent: Number(project.progress_percent ?? 0),
        });
        form.clearErrors();
    }, [project?.id]);

    if (!project) {
        return null;
    }

    const formattedContract = `Rp ${Math.round(Number(form.data.estimated_budget || 0)).toLocaleString('id-ID')}`;
    const handleContractChange = (raw: string) => {
        const digits = raw.replace(/[^\d]/g, '');
        form.setData('estimated_budget', digits ? Number(digits) : 0);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.put(route('construction.projects.update', project.id), {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    const basicsComplete = Boolean(form.data.name.trim() && form.data.client_name.trim() && form.data.construction_type);
    const financeComplete = Boolean(form.data.start_date && form.data.due_date);

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="max-h-[92vh] w-full max-w-[680px] overflow-y-auto rounded-3xl border border-slate-200/80 bg-[#F4F7FB] p-5 shadow-2xl"
            >
                {/* Header */}
                <div className="mb-4 flex items-start justify-between gap-3 px-1">
                    <div className="flex items-start gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-[#0B66B8]">
                            <Building2 className="h-5 w-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-slate-900">
                                Edit Proyek
                            </h2>
                            <p className="text-xs text-slate-500">
                                Perbarui detail informasi proyek yang sudah berjalan.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Tutup"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Card 1: Informasi Dasar */}
                    <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                    <Info className="h-3.5 w-3.5" />
                                </span>
                                Informasi Dasar
                            </div>
                            {basicsComplete && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-0.5 text-[10.5px] font-bold text-violet-700">
                                    <Check className="h-3 w-3" /> Lengkap
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Nama Proyek <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Kode Proyek (Otomatis)
                                </label>
                                <input
                                    type="text"
                                    disabled
                                    value={project.project_code}
                                    className="mt-1.5 h-10 w-full cursor-not-allowed rounded-xl border border-transparent bg-slate-100/85 px-3 font-mono text-xs font-semibold text-slate-500"
                                />
                                <p className="mt-1 text-[10px] text-slate-400">
                                    Diatur secara otomatis oleh sistem proyek.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Status Proyek
                                </label>
                                <select
                                    value={form.data.status}
                                    onChange={(e) => form.setData('status', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                >
                                    {Object.entries(PROJECT_STATUS_META).map(([key, meta]) => (
                                        <option key={key} value={key}>
                                            {meta.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Progres Fisik (%)
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={form.data.progress_percent}
                                    onChange={(e) =>
                                        form.setData('progress_percent', Math.min(100, Math.max(0, Number(e.target.value || 0))))
                                    }
                                    className="font-num mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-bold text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Nama Klien <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.client_name}
                                    onChange={(e) => form.setData('client_name', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Lokasi Proyek
                                </label>
                                <input
                                    type="text"
                                    value={form.data.location}
                                    onChange={(e) => form.setData('location', e.target.value)}
                                    placeholder="Kota, Kecamatan / Alamat..."
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-medium text-slate-900 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Tipe Proyek <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    value={form.data.construction_type}
                                    onChange={(e) => form.setData('construction_type', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                >
                                    {EDIT_TYPES.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Penanggung Jawab (PIC)
                                </label>
                                <select
                                    value={form.data.owner_id}
                                    onChange={(e) => form.setData('owner_id', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                >
                                    <option value="">Pilih penanggung jawab...</option>
                                    {pics.map((pic) => (
                                        <option key={pic.id} value={String(pic.id)}>
                                            {pic.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Card 2: Timeline & Keuangan */}
                    <div className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                    <ReceiptText className="h-3.5 w-3.5" />
                                </span>
                                Timeline &amp; Keuangan
                            </div>
                            {financeComplete && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                                    <Check className="h-3 w-3" /> Lengkap
                                </span>
                            )}
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Tanggal Mulai <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={form.data.start_date}
                                    onChange={(e) => form.setData('start_date', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-medium text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Target Selesai <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={form.data.due_date}
                                    onChange={(e) => form.setData('due_date', e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-medium text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Nilai Kontrak <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    required
                                    value={formattedContract}
                                    onChange={(e) => handleContractChange(e.target.value)}
                                    className="font-num mt-1.5 h-10 w-full rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-bold text-slate-900 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Retensi (%)
                                </label>
                                <div className="mt-1.5 flex items-center gap-2">
                                    <input
                                        type="number"
                                        step="0.1"
                                        min={0}
                                        max={50}
                                        value={form.data.retention_percent}
                                        onChange={(e) => form.setData('retention_percent', Number(e.target.value || 0))}
                                        className="font-num h-10 flex-1 rounded-xl border border-transparent bg-slate-100/85 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-[#0B66B8] focus:bg-white focus:ring-2 focus:ring-[#0B66B8]/15"
                                    />
                                    <Link
                                        href={route('construction.projects.show', { project: project.id, tab: 'payments' })}
                                        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
                                    >
                                        <Settings className="h-3.5 w-3.5 text-slate-500" />
                                        Atur Termin
                                    </Link>
                                </div>
                                <p className="mt-1 text-[10px] text-slate-400">
                                    Kosongkan / isi 0 jika tidak ada retensi
                                </p>
                            </div>
                        </div>

                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                            <Settings className="h-3.5 w-3.5 text-slate-400" />
                            {project.terms_count ?? 0} termin pembayaran telah dikonfigurasi.
                        </p>
                    </div>

                    {/* Footer Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-600">
                            <CheckCircle2 className="h-4 w-4" />
                            Siap disimpan
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5 text-rose-500" />
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={form.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B66B8] to-[#0A4E94] px-5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
                            >
                                <Check className="h-3.5 w-3.5" />
                                {form.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
