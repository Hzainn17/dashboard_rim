import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    ExternalLink,
    Eye,
    FolderPlus,
    HardHat,
    ImagePlus,
    Info,
    LayoutGrid,
    List,
    MapPin,
    MoreVertical,
    Plus,
    Receipt,
    ShieldCheck,
    Sparkles,
    SquarePen,
    Trash2,
    Users,
    Wallet,
    X,
} from 'lucide-react';
import {
    ProjectDetailModal,
    ProjectDirectoryItem,
    ProjectEditModal,
} from '@/Components/construction/ProjectQuickModals';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp, PROJECT_STATUS_META } from '@/lib/construction';
import { prepareWebImage } from '@/lib/image-upload';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type ProjectItem = ProjectDirectoryItem;

interface TermDraft {
    name: string;
    percentage: number;
    amount: number;
    target_date: string;
    notes: string;
}

interface Props extends PageProps {
    canViewFinancials: boolean;
    projects: ProjectItem[];
    summary: {
        active_count: number;
        retention_review_count: number;
        done_count: number;
        total_contract_value: number;
    };
    pics: Array<{ id: number; name: string }>;
    nextProjectCode: string;
}

const CONSTRUCTION_TYPES = [
    'Bangunan Baru',
    'Renovasi',
    'Interior & Fit-Out',
    'Mekanikal & Elektrikal',
    'Plumbing & Utilitas',
];

type SortOption = 'default' | 'value_desc' | 'progress_desc' | 'due_asc' | 'name_asc';

const MODAL_INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const MODAL_SELECT_CLASS =
    'h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const MODAL_LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';

function FormProgressRing({ filled, total }: { filled: number; total: number }) {
    const safeTotal = Math.max(1, total);
    const pct = Math.min(1, Math.max(0, filled / safeTotal));
    const r = 10;
    const c = 2 * Math.PI * r;
    const dashOffset = c * (1 - pct);

    return (
        <div className="flex items-center gap-2.5 text-xs text-slate-500">
            <svg width="26" height="26" viewBox="0 0 26 26" className="-rotate-90 shrink-0">
                <circle cx="13" cy="13" r={r} fill="none" stroke="#E2E8F0" strokeWidth="3.5" />
                <circle
                    cx="13"
                    cy="13"
                    r={r}
                    fill="none"
                    stroke={filled >= total ? '#10B981' : '#22C55E'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={c}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-300"
                />
            </svg>
            <span>
                <strong className="font-semibold text-slate-800">
                    {filled} dari {total}
                </strong>{' '}
                isian wajib terisi
            </span>
        </div>
    );
}

function SectionBadge({ remaining, optional = false }: { remaining?: number; optional?: boolean }) {
    if (optional) {
        return (
            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500">
                Opsional
            </span>
        );
    }
    if (!remaining || remaining <= 0) {
        return (
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                <Check className="h-3 w-3" />
                Lengkap
            </span>
        );
    }
    return (
        <span className="inline-flex items-center rounded-md border border-violet-200/70 bg-violet-50 px-2 py-0.5 text-[10.5px] font-semibold text-violet-700">
            {remaining} wajib diisi
        </span>
    );
}

export default function ConstructionProjectsIndex({
    canViewFinancials,
    projects,
    summary,
    pics,
    nextProjectCode,
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ongoing');
    const [sortBy, setSortBy] = useState<SortOption>('default');
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const [modalOpen, setModalOpen] = useState(false);
    const [coverPreview, setCoverPreview] = useState<string | null>(null);
    const [detailProject, setDetailProject] = useState<ProjectItem | null>(null);
    const [editProject, setEditProject] = useState<ProjectItem | null>(null);
    const [menuProjectId, setMenuProjectId] = useState<number | null>(null);
    const [statusSubmenuOpen, setStatusSubmenuOpen] = useState(false);

    useEffect(() => {
        if (menuProjectId === null) {
            setStatusSubmenuOpen(false);
            return;
        }
        const handleOutside = () => {
            setMenuProjectId(null);
            setStatusSubmenuOpen(false);
        };
        document.addEventListener('click', handleOutside);
        return () => document.removeEventListener('click', handleOutside);
    }, [menuProjectId]);

    const handleQuickStatus = (projectId: number, status: string) => {
        setMenuProjectId(null);
        setStatusSubmenuOpen(false);
        router.patch(
            route('construction.projects.status', projectId),
            { status },
            { preserveScroll: true },
        );
    };

    const handleDeleteProject = (p: ProjectItem) => {
        setMenuProjectId(null);
        if (!window.confirm(`Hapus proyek "${p.name}" (${p.project_code}) dari daftar aktif?`)) {
            return;
        }
        router.delete(route('construction.projects.destroy', p.id), {
            preserveScroll: true,
        });
    };

    const renderActionButtons = (p: ProjectItem, alignUp = false) => (
        <div
            className="relative flex shrink-0 items-center gap-0.5"
            onClick={(e) => e.stopPropagation()}
        >
            <button
                type="button"
                title="Detail Proyek"
                aria-label="Detail Proyek"
                onClick={() => setDetailProject(p)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-sky-50 hover:text-[#0B66B8]"
            >
                <Eye className="h-3.5 w-3.5" />
            </button>
            {canViewFinancials && (
                <>
                    <button
                        type="button"
                        title="Edit Proyek"
                        aria-label="Edit Proyek"
                        onClick={() => setEditProject(p)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-sky-50 hover:text-[#0B66B8]"
                    >
                        <SquarePen className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        title="Aksi Lainnya"
                        aria-label="Aksi Lainnya"
                        onClick={(e) => {
                            e.stopPropagation();
                            setStatusSubmenuOpen(false);
                            setMenuProjectId((cur) => (cur === p.id ? null : p.id));
                        }}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                        <MoreVertical className="h-3.5 w-3.5" />
                    </button>

                    {menuProjectId === p.id && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className={cn(
                                'absolute right-0 z-30 w-48 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-1.5 text-xs shadow-xl',
                                alignUp ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
                            )}
                        >
                            <button
                                type="button"
                                onClick={() => setStatusSubmenuOpen((v) => !v)}
                                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                                <span>Ubah Status</span>
                                <ChevronRight
                                    className={cn(
                                        'h-3.5 w-3.5 text-slate-400 transition-transform',
                                        statusSubmenuOpen && 'rotate-90',
                                    )}
                                />
                            </button>
                            {statusSubmenuOpen && (
                                <div className="my-1 space-y-0.5 rounded-xl bg-slate-50 p-1">
                                    {Object.entries(PROJECT_STATUS_META).map(([key, meta]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => handleQuickStatus(p.id, key)}
                                            className={cn(
                                                'flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-[11px] font-medium transition hover:bg-white',
                                                p.status === key ? 'bg-white font-bold text-[#0B66B8]' : 'text-slate-600',
                                            )}
                                        >
                                            <span className={cn('h-1.5 w-1.5 rounded-full', meta.dotClass)} />
                                            {meta.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => handleQuickStatus(p.id, 'done')}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
                                Tandai Selesai
                            </button>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                                type="button"
                                onClick={() => handleDeleteProject(p)}
                                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold text-rose-600 transition hover:bg-rose-50"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus Proyek
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    );

    const todayIso = new Date().toISOString().slice(0, 10);
    const defaultEndIso = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

    const form = useForm({
        name: '',
        client_name: '',
        client_phone: '',
        location: '',
        maps_url: '',
        cover_image: null as File | null,
        construction_type: 'Bangunan Baru',
        project_type: 'pembangunan',
        owner_id: pics[0]?.id ? String(pics[0].id) : '',
        start_date: todayIso,
        due_date: defaultEndIso,
        estimated_budget: 0,
        retention_percent: 5,
        status: 'ongoing',
        description: '',
        terms: [] as TermDraft[],
    });

    const statusPills = useMemo(() => {
        const counts: Record<string, number> = { all: projects.length };
        projects.forEach((p) => {
            counts[p.status] = (counts[p.status] ?? 0) + 1;
        });

        const orderedKeys = ['planning', 'review', 'retention', 'done_unpaid', 'on_hold', 'done'];
        const coreKeys = new Set(['planning', 'done']);

        return [
            { key: 'ongoing', label: PROJECT_STATUS_META.ongoing?.label ?? 'Sedang Berjalan', count: counts.ongoing ?? 0 },
            { key: 'all', label: 'Semua', count: counts.all },
            ...orderedKeys
                .filter((k) => coreKeys.has(k) || (counts[k] ?? 0) > 0)
                .map((k) => ({
                    key: k,
                    label: PROJECT_STATUS_META[k]?.label ?? k,
                    count: counts[k] ?? 0,
                })),
        ];
    }, [projects]);

    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const base = projects.filter((p) => {
            if (statusFilter !== 'all' && p.status !== statusFilter) return false;
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.client_name.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                (p.location || '').toLowerCase().includes(q)
            );
        });

        if (sortBy === 'value_desc') {
            return [...base].sort((a, b) => (b.estimated_budget ?? 0) - (a.estimated_budget ?? 0));
        }
        if (sortBy === 'progress_desc') {
            return [...base].sort((a, b) => b.progress_percent - a.progress_percent);
        }
        if (sortBy === 'due_asc') {
            return [...base].sort((a, b) => (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31'));
        }
        if (sortBy === 'name_asc') {
            return [...base].sort((a, b) => a.name.localeCompare(b.name));
        }
        return base;
    }, [projects, searchQuery, statusFilter, sortBy]);

    const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.files?.[0];
        if (!raw) return;
        const { file: optimized } = await prepareWebImage(raw);
        form.setData('cover_image', optimized);
        setCoverPreview(URL.createObjectURL(optimized));
    };

    const handleAutoGenerateTerms = () => {
        const contract = Number(form.data.estimated_budget || 0);
        const retention = Number(form.data.retention_percent || 0);
        const billablePct = Math.max(0, 100 - retention);
        if (contract <= 0) return;

        const splits =
            retention > 0
                ? [
                      { name: 'Down Payment (DP)', pct: Math.min(30, billablePct) },
                      { name: 'Termin I (Struktur)', pct: Math.min(35, Math.max(0, billablePct - 30)) },
                      { name: 'Termin II (Finishing)', pct: Math.max(0, billablePct - 65) },
                      { name: `Retensi (${retention}%)`, pct: retention },
                  ].filter((s) => s.pct > 0)
                : [
                      { name: 'Down Payment (DP)', pct: 30 },
                      { name: 'Termin I', pct: 40 },
                      { name: 'Termin II (Pelunasan)', pct: 30 },
                  ];

        form.setData(
            'terms',
            splits.map((s) => ({
                name: s.name,
                percentage: s.pct,
                amount: Math.round((contract * s.pct) / 100),
                target_date: '',
                notes: '',
            })),
        );
    };

    const addEmptyTerm = () => {
        form.setData('terms', [
            ...form.data.terms,
            {
                name: `Termin ${form.data.terms.length + 1}`,
                percentage: 0,
                amount: 0,
                target_date: '',
                notes: '',
            },
        ]);
    };

    const updateTerm = (idx: number, patch: Partial<TermDraft>) => {
        const next = form.data.terms.map((t, i) => {
            if (i !== idx) return t;
            const merged = { ...t, ...patch };
            if (patch.percentage !== undefined && form.data.estimated_budget > 0) {
                merged.amount = Math.round((form.data.estimated_budget * Number(patch.percentage)) / 100);
            }
            return merged;
        });
        form.setData('terms', next);
    };

    const removeTerm = (idx: number) => {
        form.setData(
            'terms',
            form.data.terms.filter((_, i) => i !== idx),
        );
    };

    const termsSum = form.data.terms.reduce((s, t) => s + Number(t.amount || 0), 0);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(route('construction.projects.store'), {
            forceFormData: true,
            onSuccess: () => {
                setModalOpen(false);
                setCoverPreview(null);
                form.reset();
            },
        });
    };

    return (
        <ConstructionShell
            activeNav="projects"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari nama proyek, kode PRJ, klien, atau lokasi..."
        >
            <Head title="Proyek Konstruksi — RIM Konstruksi" />

            <div className="space-y-6">
                {/* Sleek Editorial Header + Primary Royal Blue CTA */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.14em] text-blue-600 uppercase">
                            Direktori Proyek Lapangan &amp; Operasional
                        </p>
                        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                            Proyek Konstruksi
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            <span className="font-num font-semibold text-slate-800">{filteredProjects.length}</span>{' '}
                            proyek ditampilkan · pilih kartu atau baris untuk membuka Hub Operasional proyek
                        </p>
                    </div>
                    {canViewFinancials && (
                        <button
                            type="button"
                            onClick={() => {
                                setCoverPreview(null);
                                setModalOpen(true);
                            }}
                            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <FolderPlus className="h-4 w-4" />
                            Proyek Baru
                        </button>
                    )}
                </div>

                {/* 4 Informational Gradient-Tinted KPI Cards (Non-Clickable) */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <div className="flex flex-col justify-between rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 text-left shadow-xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#10B981] text-white shadow-xs">
                                <HardHat className="h-5 w-5" />
                            </span>
                            <span className="rounded-full border border-emerald-200/80 bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                Aktif
                            </span>
                        </div>
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-slate-600">Proyek Berjalan</p>
                            <p className="font-num mt-1 text-2xl font-bold tracking-tight text-slate-900">
                                {summary.active_count}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Konstruksi fisik aktif</p>
                        </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-violet-200/70 bg-gradient-to-b from-violet-50/90 via-white to-white p-5 text-left shadow-xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6] text-white shadow-xs">
                                <ShieldCheck className="h-5 w-5" />
                            </span>
                            <span className="rounded-full border border-violet-200/80 bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-violet-700">
                                Holding
                            </span>
                        </div>
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-slate-600">Retensi &amp; Inspeksi</p>
                            <p className="font-num mt-1 text-2xl font-bold tracking-tight text-slate-900">
                                {summary.retention_review_count}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Masa pemeliharaan / BAST</p>
                        </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 text-left shadow-xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-xs">
                                <Wallet className="h-5 w-5" />
                            </span>
                            <span className="rounded-full border border-sky-200/80 bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-sky-700">
                                {canViewFinancials ? 'Kontrak' : 'Akses'}
                            </span>
                        </div>
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-slate-600">
                                {canViewFinancials ? 'Total Portofolio' : 'Total Proyek'}
                            </p>
                            <p className="font-num mt-1 text-2xl font-bold tracking-tight text-slate-900">
                                {canViewFinancials ? formatCompactRp(summary.total_contract_value) : projects.length}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                {canViewFinancials ? 'Akumulasi nilai kontrak' : 'Proyek yang dapat diakses'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-gradient-to-b from-slate-100/80 via-white to-white p-5 text-left shadow-xs">
                        <div className="flex items-start justify-between gap-2">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F244A] text-white shadow-xs">
                                <CheckCircle2 className="h-5 w-5" />
                            </span>
                            <span className="rounded-full border border-slate-200 bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                                BAST
                            </span>
                        </div>
                        <div className="mt-4">
                            <p className="text-xs font-semibold text-slate-600">Proyek Selesai</p>
                            <p className="font-num mt-1 text-2xl font-bold tracking-tight text-slate-900">
                                {summary.done_count}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Serah terima selesai</p>
                        </div>
                    </div>
                </div>

                {/* Floating Pill Status Filter, Sort & Grid/Table View Mode Toolbar */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1 text-xs">
                        {statusPills.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={cn(
                                    'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                                    statusFilter === tab.key
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={cn(
                                        'font-num rounded-full px-1.5 py-0.2 text-[10px]',
                                        statusFilter === tab.key
                                            ? 'bg-blue-50 text-blue-600'
                                            : 'bg-slate-200/70 text-slate-500',
                                    )}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as SortOption)}
                                aria-label="Urutkan proyek"
                                className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-white pl-3 pr-8 text-xs font-semibold text-slate-700 shadow-2xs outline-none focus:border-blue-400"
                            >
                                <option value="default">Urutkan: Default</option>
                                <option value="value_desc">Nilai Kontrak Tertinggi</option>
                                <option value="progress_desc">Progres Tertinggi</option>
                                <option value="due_asc">Target Terdekat</option>
                                <option value="name_asc">Nama A–Z</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        </div>

                        <div className="inline-flex rounded-[8px] border border-slate-200 bg-white p-0.5 shadow-2xs">
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                title="Tampilan Kartu Foto"
                                className={cn(
                                    'inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-[11px] font-semibold transition',
                                    viewMode === 'grid'
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800',
                                )}
                            >
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Kartu</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('table')}
                                title="Tampilan Daftar Ringkas"
                                className={cn(
                                    'inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-[11px] font-semibold transition',
                                    viewMode === 'table'
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800',
                                )}
                            >
                                <List className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Daftar</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Empty State */}
                {filteredProjects.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                            <HardHat className="h-6 w-6" />
                        </div>
                        <p className="mt-3 text-sm font-bold text-slate-700">Tidak ada proyek ditemukan</p>
                        <p className="mt-1 max-w-sm text-xs text-slate-500">
                            {statusFilter !== 'all'
                                ? 'Tidak ada proyek pada status ini. Coba tampilkan semua proyek atau buat proyek baru.'
                                : 'Coba ubah kata kunci pencarian atau tambahkan proyek konstruksi baru.'}
                        </p>
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                            {statusFilter !== 'all' && projects.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setStatusFilter('all')}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Lihat Semua Proyek ({projects.length})
                                </button>
                            )}
                            {canViewFinancials && (
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 py-2 text-xs font-semibold text-white"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Buat Proyek Baru
                                </button>
                            )}
                        </div>
                    </div>
                ) : viewMode === 'grid' ? (
                    /* VIEW 1: UPGRADED PHOTO CARD GRID */
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {filteredProjects.map((p) => {
                            const st = PROJECT_STATUS_META[p.status] ?? {
                                label: p.status,
                                badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
                                dotClass: 'bg-slate-400',
                            };
                            const billingPct = Math.min(100, Math.max(0, p.billing_percent ?? 0));
                            const estMarginVal = p.est_margin ?? 0;
                            const estMarginPct = p.est_margin_percent ?? 0;

                            return (
                                <div
                                    key={p.id}
                                    className="group flex flex-col rounded-3xl border border-slate-200/80 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_14px_32px_-12px_rgba(15,61,145,0.22)]"
                                >
                                    {/* Cover Photo Banner */}
                                    <Link
                                        href={route('construction.projects.show', p.id)}
                                        className="relative block h-44 w-full overflow-hidden rounded-t-3xl bg-gradient-to-br from-[#0B172A] via-[#122647] to-[#1B3E75]"
                                    >
                                        {p.cover_image_url ? (
                                            <img
                                                src={p.cover_image_url}
                                                alt={p.name}
                                                className="h-full w-full object-cover opacity-95 transition-transform duration-500 group-hover:scale-105"
                                            />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-between px-6">
                                                <HardHat className="h-11 w-11 text-amber-400/30" />
                                                <Building2 className="h-20 w-20 text-white/5" />
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-[#0B172A]/95 via-[#0B172A]/35 to-[#0B172A]/15" />

                                        {/* Top Badges */}
                                        <div className="absolute top-3.5 right-3.5 left-3.5 flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                <span className="shrink-0 rounded-md bg-amber-400/20 px-2.5 py-0.5 font-mono text-[10.5px] font-bold text-amber-300 ring-1 ring-amber-300/35 backdrop-blur-sm">
                                                    {p.project_code}
                                                </span>
                                                <span className="hidden truncate rounded-md bg-white/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm sm:inline-block">
                                                    {p.construction_type}
                                                </span>
                                            </div>
                                            <span
                                                className={cn(
                                                    'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold shadow-2xs backdrop-blur-sm',
                                                    st.badgeClass,
                                                )}
                                            >
                                                <span className={cn('h-1.5 w-1.5 rounded-full', st.dotClass)} />
                                                {st.label}
                                            </span>
                                        </div>

                                        {/* Bottom Title & Client on Photo */}
                                        <div className="absolute right-4 bottom-3.5 left-4">
                                            <h3 className="truncate text-[16px] font-bold tracking-tight text-white drop-shadow-xs">
                                                {p.name}
                                            </h3>
                                            <p className="mt-0.5 truncate text-xs text-slate-200">
                                                Klien: <span className="font-medium text-white">{p.client_name}</span>
                                            </p>
                                        </div>
                                    </Link>

                                    {/* Refined Cool-Slate Card Body */}
                                    <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                                        {/* Location + Maps Button */}
                                        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2 text-xs text-slate-700">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600" />
                                                <span className="truncate font-medium">
                                                    {p.location || 'Lokasi belum diisi'}
                                                </span>
                                            </div>
                                            {p.google_maps_url && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        e.stopPropagation();
                                                        window.open(p.google_maps_url || '', '_blank', 'noopener,noreferrer');
                                                    }}
                                                    title="Buka di Google Maps"
                                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-sky-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-sky-700 shadow-2xs transition hover:bg-sky-50"
                                                >
                                                    Maps
                                                    <ExternalLink className="h-2.5 w-2.5" />
                                                </button>
                                            )}
                                        </div>

                                        {/* Financial Summary Bar */}
                                        {canViewFinancials ? (
                                            <div className="space-y-3">
                                                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                                                    <div>
                                                        <p className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                            Kontrak
                                                        </p>
                                                        <p className="font-num mt-0.5 text-xs font-bold text-slate-900">
                                                            {formatCompactRp(p.estimated_budget)}
                                                        </p>
                                                    </div>
                                                    <div className="border-x border-slate-200/70 px-2">
                                                        <p className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                            Terpakai
                                                        </p>
                                                        <p className="font-num mt-0.5 text-xs font-bold text-slate-700">
                                                            {formatCompactRp(p.total_expenses)}
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
                                                            Est. Margin
                                                        </p>
                                                        <p
                                                            className={cn(
                                                                'font-num mt-0.5 text-xs font-bold',
                                                                estMarginVal < 0
                                                                    ? 'text-rose-600'
                                                                    : estMarginPct < 15
                                                                      ? 'text-amber-700'
                                                                      : 'text-emerald-700',
                                                            )}
                                                        >
                                                            {formatCompactRp(estMarginVal)}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-[11px]">
                                                        <span className="text-slate-500">
                                                            Termin{' '}
                                                            <strong className="font-num text-slate-800">{billingPct}%</strong>
                                                        </span>
                                                        <span className="text-slate-500">
                                                            Progres{' '}
                                                            <strong className="font-num text-blue-700">{p.progress_percent}%</strong>
                                                        </span>
                                                    </div>
                                                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-[#0F3D91] via-[#1D63DC] to-emerald-500 transition-all duration-300"
                                                            style={{ width: `${Math.max(0, Math.min(100, p.progress_percent))}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                                                    <span>Progres Fisik</span>
                                                    <span className="font-num text-blue-700">{p.progress_percent}%</span>
                                                </div>
                                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full bg-gradient-to-r from-[#0F3D91] to-emerald-500"
                                                        style={{ width: `${Math.min(100, p.progress_percent)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* Footer: Avatar Stack + Due Date + Hub CTA */}
                                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px]">
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                {p.members && p.members.length > 0 ? (
                                                    <div className="flex -space-x-1.5">
                                                        {p.members.slice(0, 3).map((m) => (
                                                            <MemberAvatar
                                                                key={m.id}
                                                                id={m.id}
                                                                name={m.name}
                                                                photoUrl={m.photo_url}
                                                                className="size-6 text-[9.5px] ring-2 ring-white"
                                                            />
                                                        ))}
                                                        {p.members.length > 3 && (
                                                            <span className="inline-flex size-6 items-center justify-center rounded-full bg-slate-100 text-[9.5px] font-semibold text-slate-600 ring-2 ring-white">
                                                                +{p.members.length - 3}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 truncate text-slate-500">
                                                        <Users className="h-3 w-3 shrink-0 text-slate-400" />
                                                        <span className="truncate">{p.owner_name}</span>
                                                    </span>
                                                )}
                                                <span className="hidden shrink-0 items-center gap-1 text-slate-400 sm:inline-flex">
                                                    <Calendar className="h-3 w-3" />
                                                    {p.due_date_formatted || '—'}
                                                </span>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                {renderActionButtons(p, true)}
                                                <Link
                                                    href={route('construction.projects.show', p.id)}
                                                    className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-gradient-to-r hover:from-[#0F3D91] hover:to-[#1D63DC] hover:text-white"
                                                >
                                                    Hub
                                                    <ChevronRight className="h-3.5 w-3.5" />
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* VIEW 2: COMPACT SCALABLE TABLE WITH PHOTO THUMBNAILS */
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Proyek &amp; Klien</th>
                                        <th className="px-3 py-3">Status</th>
                                        {canViewFinancials && (
                                            <>
                                                <th className="px-3 py-3 text-right">Nilai Kontrak</th>
                                                <th className="px-3 py-3 text-right">Terpakai</th>
                                                <th className="px-3 py-3 text-right">Est. Margin</th>
                                            </>
                                        )}
                                        <th className="px-3 py-3">Termin / Progres</th>
                                        <th className="px-3 py-3">Target</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredProjects.map((p) => {
                                        const st = PROJECT_STATUS_META[p.status] ?? {
                                            label: p.status,
                                            badgeClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
                                            dotClass: 'bg-slate-400',
                                        };
                                        const estMarginVal = p.est_margin ?? 0;
                                        return (
                                            <tr key={p.id} className="transition hover:bg-slate-50/75">
                                                <td className="px-5 py-3">
                                                    <Link
                                                        href={route('construction.projects.show', p.id)}
                                                        className="group flex items-center gap-3"
                                                    >
                                                        <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-[#0B172A] to-[#1B3E75]">
                                                            {p.cover_image_url ? (
                                                                <img
                                                                    src={p.cover_image_url}
                                                                    alt=""
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            ) : (
                                                                <div className="flex h-full w-full items-center justify-center">
                                                                    <HardHat className="h-4 w-4 text-amber-300/60" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="rounded bg-[#0F244A] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-amber-300">
                                                                    {p.project_code}
                                                                </span>
                                                                <p className="truncate font-semibold text-slate-900 group-hover:text-blue-700">
                                                                    {p.name}
                                                                </p>
                                                            </div>
                                                            <p className="mt-0.5 truncate text-[11px] text-slate-400">
                                                                {p.client_name}
                                                                {p.location ? ` · ${p.location}` : ''}
                                                            </p>
                                                        </div>
                                                    </Link>
                                                </td>
                                                <td className="px-3 py-3">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                            st.badgeClass,
                                                        )}
                                                    >
                                                        <span className={cn('h-1.5 w-1.5 rounded-full', st.dotClass)} />
                                                        {st.label}
                                                    </span>
                                                </td>
                                                {canViewFinancials && (
                                                    <>
                                                        <td className="font-num px-3 py-3 text-right font-bold text-slate-900">
                                                            {formatRp(p.estimated_budget)}
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right text-slate-600">
                                                            {formatCompactRp(p.total_expenses)}
                                                        </td>
                                                        <td
                                                            className={cn(
                                                                'font-num px-3 py-3 text-right font-semibold',
                                                                estMarginVal < 0 ? 'text-rose-600' : 'text-emerald-700',
                                                            )}
                                                        >
                                                            {formatCompactRp(estMarginVal)}
                                                        </td>
                                                    </>
                                                )}
                                                <td className="px-3 py-3">
                                                    <div className="w-28 space-y-1">
                                                        <div className="flex justify-between text-[10px] text-slate-500">
                                                            <span>T: {p.billing_percent ?? 0}%</span>
                                                            <span className="font-semibold text-blue-700">P: {p.progress_percent}%</span>
                                                        </div>
                                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                            <div
                                                                className="h-full rounded-full bg-gradient-to-r from-[#0F3D91] to-emerald-500"
                                                                style={{ width: `${Math.min(100, p.progress_percent)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="font-num whitespace-nowrap px-3 py-3 text-slate-500">
                                                    {p.due_date_formatted || '—'}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <div className="inline-flex items-center justify-end gap-1.5">
                                                        {renderActionButtons(p, false)}
                                                        <Link
                                                            href={route('construction.projects.show', p.id)}
                                                            className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-lg bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-gradient-to-r hover:from-[#0F3D91] hover:to-[#1D63DC] hover:text-white"
                                                        >
                                                            Buka Hub
                                                            <ChevronRight className="h-3 w-3" />
                                                        </Link>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Modal Tambah Proyek Konstruksi Baru (Holsite 1:1) */}
            {modalOpen && (() => {
                const nameOk = Boolean(form.data.name.trim());
                const clientOk = Boolean(form.data.client_name.trim());
                const startOk = Boolean(form.data.start_date);
                const dueOk = Boolean(form.data.due_date);
                const budgetOk = Number(form.data.estimated_budget || 0) > 0;
                const filledCount = [nameOk, clientOk, startOk, dueOk, budgetOk].filter(Boolean).length;
                const basicsMissing = (nameOk ? 0 : 1) + (clientOk ? 0 : 1);
                const scheduleMissing = (startOk ? 0 : 1) + (dueOk ? 0 : 1);
                const financeMissing = budgetOk ? 0 : 1;
                const billableTarget = Math.max(
                    0,
                    Math.round(Number(form.data.estimated_budget || 0) * (1 - Number(form.data.retention_percent || 0) / 100)),
                );
                const termsDiff = termsSum - billableTarget;
                const termsBalanced = form.data.terms.length > 0 && Math.abs(termsDiff) <= 1;

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                        <form
                            onSubmit={handleSubmit}
                            className="flex max-h-[92vh] w-full max-w-[740px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                        <Building2 className="h-4 w-4" />
                                    </span>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                                Tambah Proyek Konstruksi Baru
                                            </h2>
                                            <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-bold text-slate-700">
                                                {nextProjectCode}
                                            </span>
                                        </div>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Lengkapi identitas proyek, jadwal pelaksanaan, nilai kontrak, dan termin klien.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    aria-label="Tutup"
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {/* Body Cards */}
                            <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                                {/* Card 1: Foto Cover Proyek */}
                                <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                    <div className="mb-3 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <ImagePlus className="h-4 w-4 text-blue-600" />
                                            <h3 className="text-[13.5px] font-bold text-slate-900">Foto Cover Proyek</h3>
                                        </div>
                                        <SectionBadge optional />
                                    </div>

                                    <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center">
                                        <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-[8px] bg-gradient-to-br from-[#0F244A] to-[#1D4ED8]">
                                            {coverPreview ? (
                                                <img src={coverPreview} alt="" className="h-full w-full object-cover" />
                                            ) : (
                                                <div className="flex h-full w-full items-center justify-center text-white/75">
                                                    <ImagePlus className="h-5 w-5" />
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-xs font-semibold text-slate-700">
                                                Foto Lokasi / Tampak Proyek
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-400">
                                                JPG, PNG, atau WEBP. Memudahkan identifikasi kartu proyek di direktori.
                                            </p>
                                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                                <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50">
                                                    <ImagePlus className="h-3.5 w-3.5 text-blue-600" />
                                                    {coverPreview ? 'Ganti Foto' : 'Pilih Foto Cover'}
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        onChange={handleCoverChange}
                                                        className="hidden"
                                                    />
                                                </label>
                                                {coverPreview && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setCoverPreview(null);
                                                            form.setData('cover_image', null);
                                                        }}
                                                        className="inline-flex h-8 items-center gap-1 rounded-[8px] px-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                                    >
                                                        Hapus
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: Informasi Dasar Proyek */}
                                <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                    <div className="mb-3.5 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Info className="h-4 w-4 text-violet-600" />
                                            <h3 className="text-[13.5px] font-bold text-slate-900">Informasi Dasar Proyek</h3>
                                        </div>
                                        <SectionBadge remaining={basicsMissing} />
                                    </div>

                                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>
                                                Nama Proyek <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={form.data.name}
                                                onChange={(e) => form.setData('name', e.target.value)}
                                                placeholder="Contoh: Pembangunan Rumah 2 Lantai Dago"
                                                className={MODAL_INPUT_CLASS}
                                            />
                                            {form.errors.name && (
                                                <p className="mt-1 text-[11px] text-rose-600">{form.errors.name}</p>
                                            )}
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>
                                                Nama Klien <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={form.data.client_name}
                                                onChange={(e) => form.setData('client_name', e.target.value)}
                                                placeholder="Contoh: Bapak Hendra Wijaya"
                                                className={MODAL_INPUT_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>No. WhatsApp Klien</label>
                                            <input
                                                type="text"
                                                value={form.data.client_phone}
                                                onChange={(e) => form.setData('client_phone', e.target.value)}
                                                placeholder="08xxxxxxxxxx"
                                                className={MODAL_INPUT_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Lokasi Proyek</label>
                                            <input
                                                type="text"
                                                value={form.data.location}
                                                onChange={(e) => form.setData('location', e.target.value)}
                                                placeholder="Kota, Kecamatan"
                                                className={MODAL_INPUT_CLASS}
                                            />
                                        </div>
                                        <div className="sm:col-span-2">
                                            <label className={MODAL_LABEL_CLASS}>Link Google Maps (Opsional)</label>
                                            <input
                                                type="url"
                                                value={form.data.maps_url}
                                                onChange={(e) => form.setData('maps_url', e.target.value)}
                                                placeholder="https://maps.app.goo.gl/..."
                                                className={MODAL_INPUT_CLASS}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Card 3: Detail Konstruksi & Jadwal */}
                                <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                    <div className="mb-3.5 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="h-4 w-4 text-blue-600" />
                                            <h3 className="text-[13.5px] font-bold text-slate-900">Detail Konstruksi &amp; Jadwal</h3>
                                        </div>
                                        <SectionBadge remaining={scheduleMissing} />
                                    </div>

                                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>
                                                Tipe Konstruksi <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={form.data.construction_type}
                                                    onChange={(e) => form.setData('construction_type', e.target.value)}
                                                    className={MODAL_SELECT_CLASS}
                                                >
                                                    {CONSTRUCTION_TYPES.map((t) => (
                                                        <option key={t} value={t}>
                                                            {t}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Status Proyek</label>
                                            <div className="relative">
                                                <select
                                                    value={form.data.status}
                                                    onChange={(e) => form.setData('status', e.target.value)}
                                                    className={MODAL_SELECT_CLASS}
                                                >
                                                    <option value="planning">Persiapan</option>
                                                    <option value="ongoing">Sedang Berjalan</option>
                                                    <option value="review">Inspeksi / BAST</option>
                                                    <option value="retention">Masa Retensi</option>
                                                    <option value="done_unpaid">Menunggu Pelunasan</option>
                                                    <option value="on_hold">Ditunda</option>
                                                    <option value="done">Selesai</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Penanggung Jawab (PIC)</label>
                                            <div className="relative">
                                                <select
                                                    value={form.data.owner_id}
                                                    onChange={(e) => form.setData('owner_id', e.target.value)}
                                                    className={MODAL_SELECT_CLASS}
                                                >
                                                    {pics.map((u) => (
                                                        <option key={u.id} value={u.id}>
                                                            {u.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>
                                                Tanggal Mulai <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                required
                                                value={form.data.start_date}
                                                onChange={(val) => form.setData('start_date', val)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>
                                                Target Selesai <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                required
                                                value={form.data.due_date}
                                                onChange={(val) => form.setData('due_date', val)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Card 4: Kontrak & Finansial */}
                                <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                    <div className="mb-3.5 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <Wallet className="h-4 w-4 text-emerald-600" />
                                            <h3 className="text-[13.5px] font-bold text-slate-900">Kontrak &amp; Finansial</h3>
                                        </div>
                                        <SectionBadge remaining={financeMissing} />
                                    </div>

                                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>
                                                Nilai Kontrak <span className="text-rose-500">*</span>
                                            </label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={form.data.estimated_budget}
                                                onValueChange={(val) => form.setData('estimated_budget', val)}
                                                className={cn(MODAL_INPUT_CLASS, 'font-bold')}
                                            />
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Retensi (%)</label>
                                            <div className="relative flex items-center">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={50}
                                                    step="0.5"
                                                    value={form.data.retention_percent}
                                                    onChange={(e) =>
                                                        form.setData('retention_percent', Number(e.target.value || 0))
                                                    }
                                                    className={cn(MODAL_INPUT_CLASS, 'font-num pr-8')}
                                                />
                                                <span className="pointer-events-none absolute right-3 text-xs font-semibold text-slate-400">
                                                    %
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 5: Skema Termin Pembayaran Klien */}
                                <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Receipt className="h-4 w-4 text-emerald-600" />
                                            <div>
                                                <h3 className="text-[13.5px] font-bold text-slate-900">
                                                    Skema Termin Pembayaran Klien
                                                </h3>
                                            </div>
                                            <SectionBadge optional />
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={handleAutoGenerateTerms}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700"
                                            >
                                                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                                                Auto-Gen Termin
                                            </button>
                                            <button
                                                type="button"
                                                onClick={addEmptyTerm}
                                                className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-slate-200 bg-white px-3 text-[11.5px] font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                Tambah Baris
                                            </button>
                                        </div>
                                    </div>

                                    {form.data.terms.length > 0 && (
                                        <div className="mt-3 space-y-2">
                                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] bg-slate-50 px-3 py-2 text-[11.5px]">
                                                <span className="text-slate-500">
                                                    Total terjadwal:{' '}
                                                    <strong className="font-num text-slate-900">
                                                        {formatRp(termsSum)}
                                                    </strong>{' '}
                                                    dari <span className="font-num">{formatRp(billableTarget)}</span>
                                                </span>
                                                {termsBalanced ? (
                                                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                                                        <Check className="h-3.5 w-3.5" />
                                                        Sesuai nilai tagihan
                                                    </span>
                                                ) : (
                                                    <span className="font-semibold text-amber-600">
                                                        Selisih {formatRp(Math.abs(termsDiff))}
                                                    </span>
                                                )}
                                            </div>

                                            {form.data.terms.map((t, idx) => (
                                                <div
                                                    key={idx}
                                                    className="grid grid-cols-12 items-center gap-2 rounded-[8px] border border-slate-200/80 bg-slate-50/50 p-2"
                                                >
                                                    <input
                                                        type="text"
                                                        value={t.name}
                                                        onChange={(e) => updateTerm(idx, { name: e.target.value })}
                                                        placeholder="Nama Termin"
                                                        className="col-span-4 h-9 rounded-[8px] border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                                                    />
                                                    <div className="relative col-span-2 flex items-center">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={100}
                                                            value={t.percentage}
                                                            onChange={(e) =>
                                                                updateTerm(idx, { percentage: Number(e.target.value || 0) })
                                                            }
                                                            placeholder="%"
                                                            className="font-num h-9 w-full rounded-[8px] border border-slate-200 bg-white pl-2 pr-6 text-right text-xs font-medium outline-none focus:border-blue-500"
                                                        />
                                                        <span className="pointer-events-none absolute right-2 text-[10.5px] font-semibold text-slate-400">
                                                            %
                                                        </span>
                                                    </div>
                                                    <RupiahInput
                                                        min={0}
                                                        value={t.amount}
                                                        onValueChange={(val) => updateTerm(idx, { amount: val })}
                                                        placeholder="Nominal"
                                                        className="col-span-3 h-9 rounded-[8px] border border-slate-200 bg-white px-2.5 text-right text-xs font-semibold outline-none focus:border-blue-500"
                                                    />
                                                    <div className="col-span-2">
                                                        <ConstructionDatePicker
                                                            value={t.target_date}
                                                            onChange={(val) => updateTerm(idx, { target_date: val })}
                                                            placeholder="Tanggal..."
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeTerm(idx)}
                                                        className="col-span-1 flex h-8 w-full items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Sticky Footer */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                                <FormProgressRing filled={filledCount} total={5} />
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setModalOpen(false)}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        <X className="h-3.5 w-3.5 text-rose-500" />
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={form.processing}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                                    >
                                        <Check className="h-3.5 w-3.5" />
                                        {form.processing ? 'Menyimpan...' : 'Simpan & Buka Hub'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                );
            })()}
            {/* Detail & Edit Modals (Holsite 1:1) */}
            <ProjectDetailModal
                project={detailProject}
                canViewFinancials={canViewFinancials}
                onClose={() => setDetailProject(null)}
            />
            <ProjectEditModal
                project={editProject}
                pics={pics}
                onClose={() => setEditProject(null)}
            />
        </ConstructionShell>
    );
}
