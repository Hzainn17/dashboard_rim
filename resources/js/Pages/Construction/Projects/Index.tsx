import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowUpRight,
    Calendar,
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
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Daftar Proyek Konstruksi
                        </h1>
                        <p className="text-xs text-slate-500">
                            {filteredProjects.length} proyek ditampilkan · pilih kartu proyek untuk masuk ke Hub Operasional.
                        </p>
                    </div>
                    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                        {[
                            { key: 'all', label: 'Semua' },
                            { key: 'ongoing', label: 'Aktif' },
                            { key: 'planning', label: 'Persiapan' },
                            { key: 'on_hold', label: 'Ditahan' },
                            { key: 'done', label: 'Selesai' },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setStatusFilter(tab.key)}
                                className={cn(
                                    'rounded-full px-3.5 py-1 font-semibold transition',
                                    statusFilter === tab.key
                                        ? 'bg-[#12203B] text-white'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                {tab.label}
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
                            return (
                                <Link
                                    key={p.id}
                                    href={route('construction.projects.show', p.id)}
                                    className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-[#1B3158]/40 hover:shadow-md"
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5">
                                                <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                                                    {p.project_code}
                                                </span>
                                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                                    {p.construction_type}
                                                </span>
                                            </div>
                                            <span
                                                className={cn(
                                                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                    st.badgeClass,
                                                )}
                                            >
                                                <span className={cn('h-1.5 w-1.5 rounded-full', st.dotClass)} />
                                                {st.label}
                                            </span>
                                        </div>

                                        <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-[#1B3158]">
                                            {p.name}
                                        </h3>
                                        <p className="mt-0.5 text-xs font-medium text-slate-500">
                                            Klien: {p.client_name}
                                        </p>

                                        <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                                            {p.location && (
                                                <p className="flex items-center gap-1.5 truncate">
                                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                    <span className="truncate">{p.location}</span>
                                                </p>
                                            )}
                                            <p className="flex items-center gap-1.5">
                                                <UserIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                PJ: {p.owner_name}
                                            </p>
                                            <p className="flex items-center gap-1.5">
                                                <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                                Target: {p.due_date || 'Belum ditentukan'}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="mt-4 border-t border-slate-100 pt-3.5">
                                        {canViewFinancials ? (
                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between text-[11px]">
                                                    <span className="text-slate-500">
                                                        Penagihan {p.billing_percent ?? 0}%
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'font-semibold',
                                                            (p.est_margin ?? 0) < 0
                                                                ? 'text-rose-600'
                                                                : 'text-emerald-700',
                                                        )}
                                                    >
                                                        Est. Margin {p.est_margin_percent ?? 0}%
                                                    </span>
                                                </div>
                                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full bg-[#1B3158]"
                                                        style={{ width: `${Math.min(100, p.billing_percent ?? 0)}%` }}
                                                    />
                                                </div>
                                                <div className="flex items-end justify-between pt-1">
                                                    <div>
                                                        <p className="text-[10px] font-semibold text-slate-400 uppercase">
                                                            Nilai Kontrak
                                                        </p>
                                                        <p className="font-num text-sm font-bold text-slate-900">
                                                            {formatRp(p.estimated_budget)}
                                                        </p>
                                                    </div>
                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C97A1A]">
                                                        Buka Hub <ArrowUpRight className="h-3.5 w-3.5" />
                                                    </span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between text-xs font-semibold text-[#1B3158]">
                                                <span>Progres Fisik {p.progress_percent}%</span>
                                                <span className="inline-flex items-center gap-1">
                                                    Buka Hub <ArrowUpRight className="h-3.5 w-3.5" />
                                                </span>
                                            </div>
                                        )}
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
