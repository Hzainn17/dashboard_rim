import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    Building2,
    Calendar,
    ChevronRight,
    FolderPlus,
    MapPin,
    Plus,
    Sparkles,
    Trash2,
    User as UserIcon,
    X,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp, PROJECT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

const CARD_TOP_ACCENT: Record<string, string> = {
    ongoing: 'from-[#EBFBF3]/85 via-[#F2F8FF]/70 to-white border-b-emerald-100/70',
    planning: 'from-slate-100/80 via-slate-50/60 to-white border-b-slate-100',
    review: 'from-sky-50/90 via-indigo-50/40 to-white border-b-sky-100',
    on_hold: 'from-[#FFF8EB]/90 via-amber-50/40 to-white border-b-amber-100',
    done: 'from-indigo-50/75 via-emerald-50/40 to-white border-b-indigo-100',
};

function formatNumberOnly(val: number | null | undefined): string {
    return Math.round(Number(val ?? 0)).toLocaleString('id-ID');
}

function formatShortDate(iso: string | null): string {
    if (!iso) return 'Belum ditentukan';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    const year = parts[0];
    const month = Number(parts[1]);
    const day = Number(parts[2]);
    if (!year || !month || !day) return iso;
    return `${day}/${month}/${year}`;
}

interface ProjectItem {
    id: number;
    project_code: string;
    name: string;
    client_name: string;
    client_phone: string | null;
    location: string | null;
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
    owner_name: string;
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

export default function ConstructionProjectsIndex({
    canViewFinancials,
    projects,
    pics,
    nextProjectCode,
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [modalOpen, setModalOpen] = useState(false);

    const todayIso = new Date().toISOString().slice(0, 10);
    const defaultEndIso = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

    const form = useForm({
        name: '',
        client_name: '',
        client_phone: '',
        location: '',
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

    const statusCounts = useMemo(
        () => ({
            all: projects.length,
            ongoing: projects.filter((p) => p.status === 'ongoing').length,
            planning: projects.filter((p) => p.status === 'planning').length,
            on_hold: projects.filter((p) => p.status === 'on_hold').length,
            done: projects.filter((p) => p.status === 'done').length,
        }),
        [projects],
    );

    const filteredProjects = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return projects.filter((p) => {
            if (statusFilter !== 'all' && p.status !== statusFilter) return false;
            if (!q) return true;
            return (
                p.name.toLowerCase().includes(q) ||
                p.client_name.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                (p.location || '').toLowerCase().includes(q)
            );
        });
    }, [projects, searchQuery, statusFilter]);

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
            onSuccess: () => {
                setModalOpen(false);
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
                        onClick={() => setModalOpen(true)}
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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h1 className="text-[22px] font-bold tracking-tight text-slate-900 sm:text-2xl">
                            Proyek Konstruksi
                        </h1>
                        <p className="mt-0.5 text-[13px] text-slate-500">
                            <span className="font-num font-semibold text-slate-700">
                                {filteredProjects.length}
                            </span>{' '}
                            proyek ditampilkan · pilih kartu proyek untuk membuka Hub Operasional
                        </p>
                    </div>
                    <div className="inline-flex flex-wrap rounded-full bg-slate-100/90 p-1 text-[11.5px]">
                        {(
                            [
                                { key: 'all', label: 'Semua', count: statusCounts.all },
                                { key: 'ongoing', label: 'Aktif', count: statusCounts.ongoing },
                                { key: 'planning', label: 'Persiapan', count: statusCounts.planning },
                                { key: 'on_hold', label: 'Ditahan', count: statusCounts.on_hold },
                                { key: 'done', label: 'Selesai', count: statusCounts.done },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={cn(
                                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition',
                                    statusFilter === tab.key
                                        ? 'bg-white text-slate-900 shadow-xs'
                                        : 'text-slate-500 hover:text-slate-800',
                                )}
                            >
                                <span>{tab.label}</span>
                                <span
                                    className={cn(
                                        'font-num text-[10px]',
                                        statusFilter === tab.key ? 'text-slate-500' : 'text-slate-400',
                                    )}
                                >
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {filteredProjects.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
                        <p className="text-sm font-bold text-slate-700">Belum ada proyek konstruksi</p>
                        <p className="mt-1 text-xs text-slate-500">
                            Tambahkan proyek pembangunan / renovasi baru lengkap dengan nilai kontrak, retensi, dan termin klien.
                        </p>
                        {canViewFinancials && (
                            <button
                                type="button"
                                onClick={() => setModalOpen(true)}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#12203B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Buat Proyek Konstruksi Pertama
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {filteredProjects.map((p) => {
                            const st = PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                            const topAccent = CARD_TOP_ACCENT[p.status] ?? CARD_TOP_ACCENT.ongoing;
                            const billingPct = Math.min(100, Math.max(0, p.billing_percent ?? 0));
                            const estMarginVal = p.est_margin ?? 0;
                            const estMarginPct = p.est_margin_percent ?? 0;

                            return (
                                <Link
                                    key={p.id}
                                    href={route('construction.projects.show', p.id)}
                                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_-4px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_14px_30px_-14px_rgba(15,23,42,0.14)]"
                                >
                                    {/* Top Pastel Tint Header + Meta Chips + Title */}
                                    <div
                                        className={cn(
                                            'border-b bg-gradient-to-b px-5 pt-4 pb-3.5',
                                            topAccent,
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex min-w-0 items-center gap-1.5">
                                                <span className="shrink-0 rounded-lg bg-[#12203B] px-2 py-0.5 font-mono text-[10.5px] font-semibold tracking-wide text-amber-300">
                                                    {p.project_code}
                                                </span>
                                                <span className="truncate rounded-lg border border-slate-200/80 bg-white/85 px-2 py-0.5 text-[10.5px] font-medium text-slate-600">
                                                    {p.construction_type}
                                                </span>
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

                                        <h3 className="mt-3 line-clamp-2 text-[16px] leading-snug font-semibold tracking-[-0.015em] text-slate-900 transition-colors group-hover:text-[#1B3158]">
                                            {p.name}
                                        </h3>

                                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500">
                                            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                                                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                                                {p.client_name}
                                            </span>
                                            {p.location && (
                                                <>
                                                    <span className="text-slate-300">•</span>
                                                    <span className="inline-flex min-w-0 items-center gap-1 truncate text-slate-500">
                                                        <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                                                        <span className="truncate">{p.location}</span>
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Body: Executive Financial Readout & Progress */}
                                    <div className="flex flex-1 flex-col justify-between px-5 pt-4 pb-4">
                                        {canViewFinancials ? (
                                            <div className="space-y-3.5">
                                                {/* Contract Value Hero + Terpakai & Est. Margin */}
                                                <div className="rounded-xl border border-slate-100 bg-slate-50/75 p-3.5">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[10px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                                                            Nilai Kontrak
                                                        </span>
                                                        {p.health && (
                                                            <span
                                                                className={cn(
                                                                    'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                                                    estMarginVal < 0
                                                                        ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
                                                                        : estMarginPct < 15
                                                                          ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70'
                                                                          : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
                                                                )}
                                                            >
                                                                {p.health}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="mt-1 flex items-baseline gap-1.5">
                                                        <span className="text-xs font-normal text-slate-400">
                                                            Rp
                                                        </span>
                                                        <span className="font-num text-[22px] leading-none font-light tracking-[-0.025em] text-slate-900">
                                                            {formatNumberOnly(p.estimated_budget)}
                                                        </span>
                                                    </div>

                                                    <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-2.5">
                                                        <div>
                                                            <p className="text-[10px] font-medium text-slate-400">
                                                                Terpakai
                                                            </p>
                                                            <p className="font-num mt-0.5 text-[12.5px] font-semibold text-slate-800">
                                                                {formatRp(p.total_expenses)}
                                                            </p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="text-[10px] font-medium text-slate-400">
                                                                Est. Margin ({estMarginPct}%)
                                                            </p>
                                                            <p
                                                                className={cn(
                                                                    'font-num mt-0.5 text-[12.5px] font-semibold',
                                                                    estMarginVal < 0
                                                                        ? 'text-rose-600'
                                                                        : estMarginPct < 15
                                                                          ? 'text-amber-700'
                                                                          : 'text-emerald-700',
                                                                )}
                                                            >
                                                                {formatRp(estMarginVal)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Billing & Physical Progress */}
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between text-[11px]">
                                                        <span className="text-slate-500">
                                                            Termin Masuk{' '}
                                                            <strong className="font-num font-semibold text-slate-800">
                                                                {billingPct}%
                                                            </strong>
                                                        </span>
                                                        <span className="text-slate-500">
                                                            Progres{' '}
                                                            <strong className="font-num font-semibold text-emerald-700">
                                                                {p.progress_percent}%
                                                            </strong>
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-[#1B3158] to-emerald-500 transition-all duration-300"
                                                            style={{ width: `${billingPct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="rounded-xl border border-slate-100 bg-slate-50/75 p-3.5">
                                                <div className="flex items-center justify-between text-xs font-semibold text-[#1B3158]">
                                                    <span>Progres Fisik</span>
                                                    <span className="font-num">{p.progress_percent}%</span>
                                                </div>
                                                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
                                                    <div
                                                        className="h-full rounded-full bg-emerald-500"
                                                        style={{ width: `${Math.min(100, p.progress_percent)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {/* Footer Metadata + Hub CTA */}
                                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px]">
                                            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-slate-500">
                                                <span className="inline-flex items-center gap-1 truncate">
                                                    <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                    <span className="truncate">{p.owner_name}</span>
                                                </span>
                                                <span className="font-num inline-flex items-center gap-1 shrink-0">
                                                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                                    {formatShortDate(p.due_date)}
                                                </span>
                                            </div>
                                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#12203B] transition-colors group-hover:bg-[#12203B] group-hover:text-white">
                                                <span>Buka Hub</span>
                                                <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                                            </span>
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal Tambah Proyek Konstruksi + Inline Atur Termin */}
            {modalOpen && (
                <div
                    onClick={() => setModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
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
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal Mulai *</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.data.start_date}
                                        onChange={(e) => form.setData('start_date', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Target Selesai *</label>
                                    <input
                                        type="date"
                                        required
                                        value={form.data.due_date}
                                        onChange={(e) => form.setData('due_date', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-[#1B3158]"
                                    />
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
