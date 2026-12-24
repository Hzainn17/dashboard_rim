import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    Building2,
    Calendar,
    CheckCircle2,
    ChevronRight,
    ExternalLink,
    FolderPlus,
    HardHat,
    ImagePlus,
    LayoutGrid,
    List,
    MapPin,
    Plus,
    ShieldCheck,
    Sparkles,
    Trash2,
    Users,
    Wallet,
    X,
} from 'lucide-react';
import { MemberAvatar } from '@/Components/dashboard/member-avatar';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp, PROJECT_STATUS_META } from '@/lib/construction';
import { prepareWebImage } from '@/lib/image-upload';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface ProjectMemberItem {
    id: number;
    name: string;
    photo_url?: string | null;
}

interface ProjectItem {
    id: number;
    project_code: string;
    name: string;
    client_name: string;
    client_phone: string | null;
    location: string | null;
    google_maps_url: string | null;
    cover_image_url: string | null;
    project_type: string;
    construction_type: string;
    status: string;
    progress_percent: number;
    estimated_budget: number | null;
    retention_percent: number | null;
    billing_percent: number | null;
    total_expenses: number | null;
    est_margin: number | null;
    est_margin_percent: number | null;
    health: string | null;
    start_date: string | null;
    due_date: string | null;
    due_date_formatted: string | null;
    owner_name: string;
    members: ProjectMemberItem[];
}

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

export default function ConstructionProjectsIndex({
    canViewFinancials,
    projects,
    summary,
    pics,
    nextProjectCode,
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [sortBy, setSortBy] = useState<SortOption>('default');
    const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
    const [modalOpen, setModalOpen] = useState(false);
    const [coverPreview, setCoverPreview] = useState<string | null>(null);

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

        const orderedKeys = ['ongoing', 'planning', 'review', 'retention', 'done_unpaid', 'on_hold', 'done'];
        const coreKeys = new Set(['ongoing', 'planning', 'done']);

        return [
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
            headerActions={
                canViewFinancials ? (
                    <button
                        type="button"
                        onClick={() => {
                            setCoverPreview(null);
                            setModalOpen(true);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#B26A14]"
                    >
                        <FolderPlus className="h-3.5 w-3.5" />
                        Proyek Baru
                    </button>
                ) : null
            }
        >
            <Head title="Proyek Konstruksi — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Editorial Header */}
                <div>
                    <p className="text-[11px] font-semibold tracking-[0.14em] text-[#C97A1A] uppercase">
                        Direktori Proyek Lapangan &amp; Operasional
                    </p>
                    <h1 className="mt-0.5 text-[22px] font-bold tracking-tight text-slate-900 sm:text-2xl">
                        Proyek Konstruksi
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-num font-semibold text-slate-700">{filteredProjects.length}</span>{' '}
                        proyek ditampilkan · pilih kartu atau baris untuk membuka Hub Operasional proyek
                    </p>
                </div>

                {/* 4 Compact Summary KPIs (RIM Studio style) */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                        <div>
                            <p className="text-[11.5px] font-medium text-slate-500">Proyek Berjalan</p>
                            <p className="font-num mt-1 text-2xl font-bold text-slate-900">
                                {summary.active_count}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-slate-400">Konstruksi fisik aktif</p>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                            <HardHat className="h-4 w-4" />
                        </span>
                    </div>

                    <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                        <div>
                            <p className="text-[11.5px] font-medium text-slate-500">Retensi &amp; Inspeksi</p>
                            <p className="font-num mt-1 text-2xl font-bold text-slate-900">
                                {summary.retention_review_count}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-slate-400">Masa pemeliharaan / BAST</p>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-purple-50 text-purple-600">
                            <ShieldCheck className="h-4 w-4" />
                        </span>
                    </div>

                    <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                        <div>
                            <p className="text-[11.5px] font-medium text-slate-500">
                                {canViewFinancials ? 'Total Portofolio' : 'Total Proyek'}
                            </p>
                            <p className="font-num mt-1 text-2xl font-bold text-[#12203B]">
                                {canViewFinancials ? formatCompactRp(summary.total_contract_value) : projects.length}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-slate-400">
                                {canViewFinancials ? 'Akumulasi nilai kontrak' : 'Proyek yang dapat diakses'}
                            </p>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-[#1B3158]">
                            <Wallet className="h-4 w-4" />
                        </span>
                    </div>

                    <div className="flex items-start justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                        <div>
                            <p className="text-[11.5px] font-medium text-slate-500">Proyek Selesai</p>
                            <p className="font-num mt-1 text-2xl font-bold text-slate-900">
                                {summary.done_count}
                            </p>
                            <p className="mt-0.5 text-[10.5px] text-slate-400">Serah terima selesai</p>
                        </div>
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                            <CheckCircle2 className="h-4 w-4" />
                        </span>
                    </div>
                </div>

                {/* Filter, Sort & Grid/Table View Mode Toolbar */}
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100/90 p-1 text-[11.5px]">
                        {statusPills.map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={cn(
                                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition',
                                    statusFilter === tab.key
                                        ? 'bg-[#12203B] text-white shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={cn(
                                        'font-num text-[10px]',
                                        statusFilter === tab.key ? 'text-amber-300' : 'text-slate-400',
                                    )}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as SortOption)}
                            aria-label="Urutkan proyek"
                            className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 outline-none focus:border-[#1B3158]"
                        >
                            <option value="default">Urutkan: Default</option>
                            <option value="value_desc">Nilai Kontrak Tertinggi</option>
                            <option value="progress_desc">Progres Tertinggi</option>
                            <option value="due_asc">Target Terdekat</option>
                            <option value="name_asc">Nama A–Z</option>
                        </select>

                        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-0.5">
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                title="Tampilan Kartu Foto"
                                className={cn(
                                    'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition',
                                    viewMode === 'grid'
                                        ? 'bg-[#12203B] text-white shadow-xs'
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
                                    'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition',
                                    viewMode === 'table'
                                        ? 'bg-[#12203B] text-white shadow-xs'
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
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                            <HardHat className="h-6 w-6" />
                        </div>
                        <p className="mt-3 text-sm font-bold text-slate-700">Tidak ada proyek ditemukan</p>
                        <p className="mt-1 max-w-sm text-xs text-slate-500">
                            Coba ubah filter status/pencarian atau tambahkan proyek konstruksi baru.
                        </p>
                        {canViewFinancials && (
                            <button
                                type="button"
                                onClick={() => setModalOpen(true)}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#12203B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Buat Proyek Konstruksi Baru
                            </button>
                        )}
                    </div>
                ) : viewMode === 'grid' ? (
                    /* VIEW 1: PHOTO CARD GRID (MATCHING RIM STUDIO PROYEK LAPANGAN) */
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                                <Link
                                    key={p.id}
                                    href={route('construction.projects.show', p.id)}
                                    className="group flex flex-col overflow-hidden rounded-[22px] border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1B3158]/35 hover:shadow-lg"
                                >
                                    {/* Cover Photo Banner */}
                                    <div className="relative h-36 w-full overflow-hidden bg-gradient-to-br from-[#0C1426] via-[#12203B] to-[#1B3158]">
                                        {p.cover_image_url ? (
                                            <img
                                                src={p.cover_image_url}
                                                alt={p.name}
                                                className="h-full w-full object-cover opacity-95 transition duration-300 group-hover:scale-105"
                                            />
                                        ) : (
                                            <div className="flex h-full w-full items-center justify-between px-5">
                                                <HardHat className="h-10 w-10 text-amber-400/25" />
                                                <Building2 className="h-16 w-16 text-white/5" />
                                            </div>
                                        )}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/15" />

                                        {/* Top Badges */}
                                        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                <span className="shrink-0 rounded-full bg-[#0F1D36]/85 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 backdrop-blur-xs">
                                                    {p.project_code}
                                                </span>
                                                <span className="hidden truncate rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-xs sm:inline-block">
                                                    {p.construction_type}
                                                </span>
                                            </div>
                                            <span
                                                className={cn(
                                                    'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold shadow-2xs',
                                                    st.badgeClass,
                                                )}
                                            >
                                                <span className={cn('h-1.5 w-1.5 rounded-full', st.dotClass)} />
                                                {st.label}
                                            </span>
                                        </div>

                                        {/* Bottom Title & Client on Photo */}
                                        <div className="absolute right-3.5 bottom-3 left-3.5">
                                            <h3 className="truncate text-[15.5px] font-bold text-white drop-shadow-xs">
                                                {p.name}
                                            </h3>
                                            <p className="truncate text-xs text-slate-200">
                                                Klien: {p.client_name}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Compact Card Body */}
                                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                                        {/* Location + Maps Button */}
                                        <div className="flex items-start justify-between gap-2 rounded-xl bg-amber-50/75 px-3 py-2 text-xs text-amber-950 ring-1 ring-amber-200/60">
                                            <div className="flex min-w-0 items-start gap-1.5">
                                                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                                                <span className="line-clamp-1 font-medium leading-snug">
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
                                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-800 shadow-2xs ring-1 ring-amber-300/80 hover:bg-amber-100"
                                                >
                                                    Maps
                                                    <ExternalLink className="h-2.5 w-2.5" />
                                                </button>
                                            )}
                                        </div>

                                        {/* Financial Micro-Bar (Tight 3 columns) */}
                                        {canViewFinancials ? (
                                            <div className="space-y-2.5">
                                                <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5">
                                                    <div>
                                                        <p className="text-[9.5px] font-semibold text-slate-400 uppercase">
                                                            Kontrak
                                                        </p>
                                                        <p className="font-num mt-0.5 text-xs font-bold text-slate-900">
                                                            {formatCompactRp(p.estimated_budget)}
                                                        </p>
                                                    </div>
                                                    <div className="border-x border-slate-200/70 px-2">
                                                        <p className="text-[9.5px] font-semibold text-slate-400 uppercase">
                                                            Terpakai
                                                        </p>
                                                        <p className="font-num mt-0.5 text-xs font-bold text-slate-700">
                                                            {formatCompactRp(p.total_expenses)}
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="text-[9.5px] font-semibold text-slate-400 uppercase">
                                                            Margin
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

                                                <div className="space-y-1">
                                                    <div className="flex items-center justify-between text-[10.5px]">
                                                        <span className="text-slate-500">
                                                            Termin{' '}
                                                            <strong className="font-num text-slate-800">{billingPct}%</strong>
                                                        </span>
                                                        <span className="text-slate-500">
                                                            Progres{' '}
                                                            <strong className="font-num text-emerald-700">{p.progress_percent}%</strong>
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-[#1B3158] to-emerald-500"
                                                            style={{ width: `${Math.max(0, Math.min(100, p.progress_percent))}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                                                    <span>Progres Fisik</span>
                                                    <span className="font-num">{p.progress_percent}%</span>
                                                </div>
                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full bg-emerald-500"
                                                        style={{ width: `${Math.min(100, p.progress_percent)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* Footer: Avatar Stack + Due Date + Hub CTA */}
                                        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px]">
                                            <div className="flex min-w-0 items-center gap-2">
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
                                                <span className="hidden items-center gap-1 text-slate-400 sm:inline-flex shrink-0">
                                                    <Calendar className="h-3 w-3" />
                                                    {p.due_date_formatted || '—'}
                                                </span>
                                            </div>
                                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-semibold text-[#12203B] transition group-hover:bg-[#12203B] group-hover:text-white">
                                                Hub
                                                <ChevronRight className="h-3 w-3" />
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                ) : (
                    /* VIEW 2: COMPACT SCALABLE TABLE WITH PHOTO THUMBNAILS */
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
                                            <tr key={p.id} className="hover:bg-slate-50/75">
                                                <td className="px-5 py-3">
                                                    <Link
                                                        href={route('construction.projects.show', p.id)}
                                                        className="flex items-center gap-3 group"
                                                    >
                                                        <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-[#0C1426] to-[#1B3158]">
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
                                                                <span className="rounded bg-[#12203B] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-amber-300">
                                                                    {p.project_code}
                                                                </span>
                                                                <p className="truncate font-semibold text-slate-900 group-hover:text-[#1B3158]">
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
                                                            <span className="font-semibold text-emerald-700">P: {p.progress_percent}%</span>
                                                        </div>
                                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                            <div
                                                                className="h-full rounded-full bg-emerald-500"
                                                                style={{ width: `${Math.min(100, p.progress_percent)}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="font-num whitespace-nowrap px-3 py-3 text-slate-500">
                                                    {p.due_date_formatted || '—'}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <Link
                                                        href={route('construction.projects.show', p.id)}
                                                        className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-[#12203B]/5 px-3 py-1 text-[11px] font-semibold text-[#12203B] hover:bg-[#12203B] hover:text-white"
                                                    >
                                                        Buka Hub
                                                        <ChevronRight className="h-3 w-3" />
                                                    </Link>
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

            {/* Modal Tambah Proyek Konstruksi + Foto Cover + Inline Termin */}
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
                            <div>
                                <span className="rounded bg-[#12203B] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                    KODE OTOMATIS: {nextProjectCode}
                                </span>
                                <h2 className="mt-1 text-base font-bold text-slate-900">
                                    Tambah Proyek Konstruksi Baru
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                            {/* Cover Image Uploader */}
                            <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
                                <div className="relative h-24 w-36 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#0C1426] to-[#1B3158]">
                                    {coverPreview ? (
                                        <img src={coverPreview} alt="" className="h-full w-full object-cover" />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-amber-300/70">
                                            <ImagePlus className="h-6 w-6" />
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1">
                                    <p className="text-xs font-bold text-slate-800">Foto Cover Proyek (Opsional)</p>
                                    <p className="mt-0.5 text-[11px] text-slate-500">
                                        Gunakan foto rumah/lokasi proyek agar kartu mudah dikenali saat proyek sudah banyak.
                                    </p>
                                    <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-200 hover:bg-slate-50">
                                        <ImagePlus className="h-3.5 w-3.5" />
                                        {coverPreview ? 'Ganti Foto Cover' : 'Pilih Foto Cover'}
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handleCoverChange}
                                            className="hidden"
                                        />
                                    </label>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nama Proyek *</label>
                                    <input
                                        type="text"
                                        required
                                        value={form.data.name}
                                        onChange={(e) => form.setData('name', e.target.value)}
                                        placeholder="Contoh: Pembangunan Rumah 2 Lantai Dago"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                    {form.errors.name && (
                                        <p className="mt-1 text-[11px] text-rose-600">{form.errors.name}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nama Klien *</label>
                                    <input
                                        type="text"
                                        required
                                        value={form.data.client_name}
                                        onChange={(e) => form.setData('client_name', e.target.value)}
                                        placeholder="Contoh: Bapak Hendra Wijaya"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">No. WhatsApp Klien</label>
                                    <input
                                        type="text"
                                        value={form.data.client_phone}
                                        onChange={(e) => form.setData('client_phone', e.target.value)}
                                        placeholder="08xxxxxxxxxx"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Lokasi Proyek</label>
                                    <input
                                        type="text"
                                        value={form.data.location}
                                        onChange={(e) => form.setData('location', e.target.value)}
                                        placeholder="Kota, Kecamatan"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="text-xs font-semibold text-slate-700">
                                        Link Google Maps (Opsional)
                                    </label>
                                    <input
                                        type="url"
                                        value={form.data.maps_url}
                                        onChange={(e) => form.setData('maps_url', e.target.value)}
                                        placeholder="https://maps.app.goo.gl/..."
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tipe Konstruksi *</label>
                                    <select
                                        value={form.data.construction_type}
                                        onChange={(e) => form.setData('construction_type', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1B3158]"
                                    >
                                        {CONSTRUCTION_TYPES.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Status Proyek</label>
                                    <select
                                        value={form.data.status}
                                        onChange={(e) => form.setData('status', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1B3158]"
                                    >
                                        <option value="planning">Persiapan</option>
                                        <option value="ongoing">Sedang Berjalan</option>
                                        <option value="review">Inspeksi / BAST</option>
                                        <option value="retention">Masa Retensi</option>
                                        <option value="done_unpaid">Menunggu Pelunasan</option>
                                        <option value="on_hold">Ditunda</option>
                                        <option value="done">Selesai</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Penanggung Jawab (PIC)
                                    </label>
                                    <select
                                        value={form.data.owner_id}
                                        onChange={(e) => form.setData('owner_id', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1B3158]"
                                    >
                                        {pics.map((u) => (
                                            <option key={u.id} value={u.id}>
                                                {u.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Mulai *</label>
                                        <input
                                            type="date"
                                            required
                                            value={form.data.start_date}
                                            onChange={(e) => form.setData('start_date', e.target.value)}
                                            className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-[#1B3158]"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Target *</label>
                                        <input
                                            type="date"
                                            required
                                            value={form.data.due_date}
                                            onChange={(e) => form.setData('due_date', e.target.value)}
                                            className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-2.5 text-xs outline-none focus:border-[#1B3158]"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Nilai Kontrak (Rp) *
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        value={form.data.estimated_budget}
                                        onChange={(e) =>
                                            form.setData('estimated_budget', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Retensi (%) — Opsional
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        step="0.5"
                                        value={form.data.retention_percent}
                                        onChange={(e) =>
                                            form.setData('retention_percent', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                            </div>

                            {/* Inline Atur Termin */}
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-bold text-slate-900">
                                            Skema Termin Pembayaran Klien (Opsional)
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            Total terjadwal:{' '}
                                            <strong className="font-num text-slate-900">
                                                {formatCompactRp(termsSum)}
                                            </strong>{' '}
                                            dari {formatCompactRp(form.data.estimated_budget)}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={handleAutoGenerateTerms}
                                            className="inline-flex items-center gap-1 rounded-full bg-[#12203B] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#1B3158]"
                                        >
                                            <Sparkles className="h-3 w-3 text-amber-300" />
                                            Auto-Gen Termin
                                        </button>
                                        <button
                                            type="button"
                                            onClick={addEmptyTerm}
                                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            <Plus className="h-3 w-3" /> Tambah Baris
                                        </button>
                                    </div>
                                </div>

                                {form.data.terms.length > 0 && (
                                    <div className="mt-3 space-y-2">
                                        {form.data.terms.map((t, idx) => (
                                            <div
                                                key={idx}
                                                className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2"
                                            >
                                                <input
                                                    type="text"
                                                    value={t.name}
                                                    onChange={(e) => updateTerm(idx, { name: e.target.value })}
                                                    placeholder="Nama Termin"
                                                    className="col-span-4 h-8 rounded-lg border border-slate-200 px-2 text-xs"
                                                />
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    value={t.percentage}
                                                    onChange={(e) =>
                                                        updateTerm(idx, { percentage: Number(e.target.value || 0) })
                                                    }
                                                    placeholder="%"
                                                    className="font-num col-span-2 h-8 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                />
                                                <input
                                                    type="number"
                                                    min={0}
                                                    value={t.amount}
                                                    onChange={(e) =>
                                                        updateTerm(idx, { amount: Number(e.target.value || 0) })
                                                    }
                                                    placeholder="Nominal"
                                                    className="font-num col-span-3 h-8 rounded-lg border border-slate-200 px-2 text-right text-xs font-semibold"
                                                />
                                                <input
                                                    type="date"
                                                    value={t.target_date}
                                                    onChange={(e) =>
                                                        updateTerm(idx, { target_date: e.target.value })
                                                    }
                                                    className="col-span-2 h-8 rounded-lg border border-slate-200 px-1.5 text-[11px]"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeTerm(idx)}
                                                    className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="rounded-full bg-[#C97A1A] px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14] disabled:opacity-50"
                                >
                                    {form.processing ? 'Menyimpan...' : 'Simpan & Buka Hub Proyek'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ConstructionShell>
    );
}
