import * as React from 'react';
import { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowUpRight,
    Check,
    CheckCircle2,
    ClipboardList,
    Copy,
    FileCheck2,
    FileText,
    FolderPlus,
    HardHat,
    MapPin,
    MessageCircle,
    Plus,
    Search,
    Trash2,
    X,
} from 'lucide-react';
import { AppShell } from '@/Components/dashboard/app-shell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface SurveyItem {
    id: number;
    client_name: string;
    client_phone: string | null;
    project_title: string;
    location: string | null;
    building_type: 'rumah_hunian' | 'komersial' | 'interior';
    building_type_label: string;
    template_title: string;
    survey_date: string | null;
    survey_date_formatted: string | null;
    prospect_status: 'survey' | 'follow_up' | 'converted_planning' | 'converted_field' | 'cancelled';
    form_status: 'draft' | 'sent' | 'submitted';
    public_url: string;
    sent_at: string | null;
    submitted_at: string | null;
    fields_count: number;
    answered_count: number;
    converted_project_id: number | null;
    converted_project_name: string | null;
    converted_project_url: string | null;
    creator_name: string | null;
    created_at_formatted: string | null;
}

interface Props extends PageProps {
    surveys: SurveyItem[];
    summary: {
        total: number;
        active_survey: number;
        follow_up: number;
        converted: number;
        submitted_forms: number;
    };
    filters: {
        search: string;
        status: string;
    };
}

const prospectStatusMeta: Record<
    SurveyItem['prospect_status'],
    { label: string; cls: string }
> = {
    survey: {
        label: 'Tahap Survey',
        cls: 'bg-sky-50 text-sky-800 ring-sky-200',
    },
    follow_up: {
        label: 'Follow Up / Penawaran',
        cls: 'bg-amber-50 text-amber-800 ring-amber-200',
    },
    converted_planning: {
        label: 'Deal Perencanaan',
        cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    },
    converted_field: {
        label: 'Deal Pembangunan',
        cls: 'bg-teal-50 text-teal-800 ring-teal-200',
    },
    cancelled: {
        label: 'Tidak Lanjut / Arsip',
        cls: 'bg-muted text-muted-foreground ring-border',
    },
};

const formStatusMeta: Record<SurveyItem['form_status'], { label: string; cls: string }> = {
    draft: { label: 'Draft Form', cls: 'bg-muted text-muted-foreground' },
    sent: { label: 'Link Terkirim', cls: 'bg-amber-100/80 text-amber-800' },
    submitted: { label: 'Sudah Diisi', cls: 'bg-emerald-100 text-emerald-800' },
};

function formatWaPhone(phone?: string | null): string {
    if (!phone) return '';
    const digits = phone.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('62')) return digits;
    return `62${digits}`;
}

export default function ProspectSurveysIndex({ surveys, summary, filters, flash }: Props) {
    const [search, setSearch] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [modalOpen, setModalOpen] = useState(false);
    const [copiedId, setCopiedId] = useState<number | null>(null);

    const form = useForm({
        client_name: '',
        client_phone: '',
        project_title: '',
        location: '',
        building_type: 'rumah_hunian' as 'rumah_hunian' | 'komersial' | 'interior',
        survey_date: '',
        notes: '',
    });

    const applyFilters = (next: { search?: string; status?: string }) => {
        router.get(
            route('prospect-surveys.index'),
            {
                search: next.search !== undefined ? next.search : search,
                status: next.status !== undefined ? next.status : statusFilter,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(route('prospect-surveys.store'), {
            onSuccess: () => {
                setModalOpen(false);
                form.reset();
            },
        });
    };

    const handleCopyLink = async (item: SurveyItem) => {
        try {
            await navigator.clipboard.writeText(item.public_url);
            setCopiedId(item.id);
            setTimeout(() => setCopiedId(null), 2000);
        } catch {
            // ignore
        }
    };

    const handleSendWhatsApp = (item: SurveyItem) => {
        router.post(route('prospect-surveys.send', item.id), {}, { preserveScroll: true });
        const waNumber = formatWaPhone(item.client_phone);
        const text = encodeURIComponent(
            `Halo Bapak/Ibu ${item.client_name},\n\nBerikut link *Form Survey Awal* untuk rencana *${item.project_title}* bersama RIM Projects:\n${item.public_url}\n\nMohon dapat dilengkapi sebelum/sesudah jadwal survey agar tim kami dapat menyiapkan rekomendasi & estimasi terbaik. Terima kasih!`,
        );
        const url = waNumber
            ? `https://wa.me/${waNumber}?text=${text}`
            : `https://wa.me/?text=${text}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleDelete = (item: SurveyItem) => {
        if (!confirm(`Hapus data Survey Prospek "${item.client_name} — ${item.project_title}"?`)) {
            return;
        }
        router.delete(route('prospect-surveys.destroy', item.id), { preserveScroll: true });
    };

    return (
        <AppShell initialActive="prospect-surveys">
            <Head title="Survey Prospek (Pra-Deal)" />

            <div className="mx-auto flex max-w-[1400px] flex-col gap-5">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                            Pra-Deal &amp; Survey Awal Klien
                        </p>
                        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-foreground">
                            Survey Prospek Klien
                        </h1>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Buat &amp; kirim Form Survey tanpa perlu bikin Proyek atau Surat Penawaran dulu. Setelah survey &amp; deal, konversi 1 klik ke Penawaran, Proyek Perencanaan, atau Proyek Lapangan.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setModalOpen(true)}
                        className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition hover:bg-primary/90"
                    >
                        <Plus className="size-4" />
                        Buat Form Survey Prospek
                    </button>
                </div>

                {flash?.success && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <div className="rounded-xl border bg-card p-4">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Total Prospek Survey</span>
                            <ClipboardList className="size-4 text-primary" />
                        </div>
                        <p className="mt-2 font-mono text-2xl font-bold text-foreground">
                            {summary.total}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {summary.active_survey} sedang tahap survey · {summary.follow_up} follow up
                        </p>
                    </div>

                    <div className="rounded-xl border bg-card p-4">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Form Sudah Diisi</span>
                            <FileCheck2 className="size-4 text-emerald-600" />
                        </div>
                        <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">
                            {summary.submitted_forms}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Data &amp; foto survey siap dianalisis
                        </p>
                    </div>

                    <div className="rounded-xl border bg-card p-4">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Deal / Jadi Proyek</span>
                            <FolderPlus className="size-4 text-teal-700" />
                        </div>
                        <p className="mt-2 font-mono text-2xl font-bold text-teal-700">
                            {summary.converted}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Terkonversi ke Perencanaan / Lapangan
                        </p>
                    </div>

                    <div className="rounded-xl border bg-card p-4">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Follow Up / Penawaran</span>
                            <FileText className="size-4 text-amber-600" />
                        </div>
                        <p className="mt-2 font-mono text-2xl font-bold text-amber-700">
                            {summary.follow_up}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Menunggu keputusan calon klien
                        </p>
                    </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap gap-1">
                        {[
                            { id: 'all', label: 'Semua' },
                            { id: 'survey', label: 'Tahap Survey' },
                            { id: 'follow_up', label: 'Follow Up' },
                            { id: 'converted', label: 'Sudah Deal' },
                            { id: 'cancelled', label: 'Arsip / Batal' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => {
                                    setStatusFilter(tab.id);
                                    applyFilters({ status: tab.id });
                                }}
                                className={cn(
                                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
                                    statusFilter === tab.id
                                        ? 'bg-primary text-primary-foreground'
                                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                )}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters({ search });
                        }}
                        className="relative w-full sm:w-72"
                    >
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama klien, proyek, lokasi..."
                            className="h-9 w-full rounded-lg border bg-background pr-3 pl-9 text-xs outline-none focus:border-primary"
                        />
                    </form>
                </div>

                {/* Table */}
                <div className="overflow-hidden rounded-xl border bg-card">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead>
                                <tr className="border-b bg-muted/40 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    <th className="px-4 py-3">Calon Klien &amp; Rencana</th>
                                    <th className="px-4 py-3">Template &amp; Jadwal</th>
                                    <th className="px-4 py-3">Status Form</th>
                                    <th className="px-4 py-3">Status Prospek</th>
                                    <th className="px-4 py-3 text-right">Aksi Cepat</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {surveys.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="px-4 py-12 text-center">
                                            <ClipboardList className="mx-auto size-8 text-muted-foreground/40" />
                                            <p className="mt-2 text-sm font-semibold text-foreground">
                                                Belum ada Form Survey Prospek
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                Klik tombol &ldquo;Buat Form Survey Prospek&rdquo; untuk membuat form survey klien baru tanpa harus bikin proyek dulu.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    surveys.map((s) => {
                                        const pMeta = prospectStatusMeta[s.prospect_status];
                                        const fMeta = formStatusMeta[s.form_status];
                                        return (
                                            <tr key={s.id} className="hover:bg-muted/25">
                                                <td className="px-4 py-3.5 align-top">
                                                    <Link
                                                        href={route('prospect-surveys.show', s.id)}
                                                        className="text-sm font-bold text-foreground hover:text-primary hover:underline"
                                                    >
                                                        {s.client_name}
                                                    </Link>
                                                    <p className="mt-0.5 font-medium text-foreground/90">
                                                        {s.project_title}
                                                    </p>
                                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                                                        <span>{s.client_phone || 'Tanpa WA'}</span>
                                                        {s.location && (
                                                            <span className="inline-flex items-center gap-0.5">
                                                                <MapPin className="size-3" />
                                                                {s.location}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                <td className="px-4 py-3.5 align-top">
                                                    <span className="inline-flex rounded-md border border-primary/25 bg-primary/5 px-2 py-0.5 text-[10.5px] font-semibold text-primary">
                                                        {s.building_type_label}
                                                    </span>
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        {s.survey_date_formatted
                                                            ? `Jadwal: ${s.survey_date_formatted}`
                                                            : `Dibuat: ${s.created_at_formatted ?? '-'}`}
                                                    </p>
                                                </td>

                                                <td className="px-4 py-3.5 align-top">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            fMeta.cls,
                                                        )}
                                                    >
                                                        {fMeta.label}
                                                    </span>
                                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                                        Terisi: {s.answered_count}/{s.fields_count} poin
                                                    </p>
                                                </td>

                                                <td className="px-4 py-3.5 align-top">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ring-1',
                                                            pMeta.cls,
                                                        )}
                                                    >
                                                        {pMeta.label}
                                                    </span>
                                                    {s.converted_project_url && (
                                                        <div className="mt-1">
                                                            <Link
                                                                href={s.converted_project_url}
                                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                                                            >
                                                                {s.prospect_status === 'converted_field' ? (
                                                                    <HardHat className="size-3" />
                                                                ) : (
                                                                    <ArrowUpRight className="size-3" />
                                                                )}
                                                                {s.converted_project_name}
                                                            </Link>
                                                        </div>
                                                    )}
                                                </td>

                                                <td className="px-4 py-3.5 text-right align-top">
                                                    <div className="flex flex-wrap justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopyLink(s)}
                                                            className="inline-flex h-7 items-center gap-1 rounded-md border bg-background px-2 text-[11px] font-semibold text-foreground hover:bg-muted"
                                                            title="Salin link form survey klien"
                                                        >
                                                            {copiedId === s.id ? (
                                                                <Check className="size-3 text-emerald-600" />
                                                            ) : (
                                                                <Copy className="size-3" />
                                                            )}
                                                            {copiedId === s.id ? 'Tersalin' : 'Salin Link'}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSendWhatsApp(s)}
                                                            className="inline-flex h-7 items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                                                            title="Kirim link form survey ke WhatsApp klien"
                                                        >
                                                            <MessageCircle className="size-3" />
                                                            WA
                                                        </button>
                                                        <Link
                                                            href={route('prospect-surveys.show', s.id)}
                                                            className="inline-flex h-7 items-center gap-1 rounded-md bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                                                        >
                                                            Buka &amp; Konversi
                                                        </Link>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(s)}
                                                            className="inline-flex h-7 items-center rounded-md border bg-background px-2 text-muted-foreground hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                            title="Hapus prospek survey"
                                                        >
                                                            <Trash2 className="size-3.5" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Modal Buat Form Survey Prospek */}
            {modalOpen && (
                <div
                    onClick={() => setModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg overflow-hidden rounded-2xl border bg-card shadow-2xl"
                    >
                        <div className="flex items-start justify-between border-b px-5 py-4">
                            <div>
                                <h2 className="text-base font-bold text-foreground">
                                    Buat Form Survey Prospek Baru
                                </h2>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Cukup isi info dasar calon klien — link form WA &amp; PDF Blanko langsung siap dipakai tanpa membuat Project dulu.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalOpen(false)}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-3.5 px-5 py-4 text-xs">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block font-semibold">Nama Calon Klien *</label>
                                    <input
                                        type="text"
                                        required
                                        value={form.data.client_name}
                                        onChange={(e) => form.setData('client_name', e.target.value)}
                                        placeholder="Contoh: Bpk. Hendra"
                                        className="h-9 w-full rounded-lg border bg-background px-3 outline-none focus:border-primary"
                                    />
                                    {form.errors.client_name && (
                                        <p className="mt-1 text-[11px] text-rose-600">{form.errors.client_name}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="mb-1 block font-semibold">No. WhatsApp</label>
                                    <input
                                        type="text"
                                        value={form.data.client_phone}
                                        onChange={(e) => form.setData('client_phone', e.target.value)}
                                        placeholder="0812xxxxxxxx"
                                        className="h-9 w-full rounded-lg border bg-background px-3 outline-none focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block font-semibold">Nama / Rencana Proyek *</label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.project_title}
                                    onChange={(e) => form.setData('project_title', e.target.value)}
                                    placeholder="Contoh: Survey Renovasi Rumah 2 Lantai"
                                    className="h-9 w-full rounded-lg border bg-background px-3 outline-none focus:border-primary"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block font-semibold">Lokasi Lahan / Bangunan</label>
                                    <input
                                        type="text"
                                        value={form.data.location}
                                        onChange={(e) => form.setData('location', e.target.value)}
                                        placeholder="Contoh: Cileunyi, Bandung"
                                        className="h-9 w-full rounded-lg border bg-background px-3 outline-none focus:border-primary"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-semibold">Rencana Tanggal Survey</label>
                                    <input
                                        type="date"
                                        value={form.data.survey_date}
                                        onChange={(e) => form.setData('survey_date', e.target.value)}
                                        className="h-9 w-full rounded-lg border bg-background px-3 outline-none focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1.5 block font-semibold">Template Formulir Survey *</label>
                                <div className="grid grid-cols-3 gap-2">
                                    {(
                                        [
                                            { key: 'rumah_hunian', label: 'Rumah Hunian' },
                                            { key: 'komersial', label: 'Komersial' },
                                            { key: 'interior', label: 'Interior' },
                                        ] as const
                                    ).map((tpl) => (
                                        <button
                                            key={tpl.key}
                                            type="button"
                                            onClick={() => form.setData('building_type', tpl.key)}
                                            className={cn(
                                                'h-9 rounded-lg border text-xs font-semibold transition-colors',
                                                form.data.building_type === tpl.key
                                                    ? 'border-primary bg-primary text-primary-foreground'
                                                    : 'bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                                            )}
                                        >
                                            {tpl.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block font-semibold">Catatan Awal (Opsional)</label>
                                <textarea
                                    rows={2}
                                    value={form.data.notes}
                                    onChange={(e) => form.setData('notes', e.target.value)}
                                    placeholder="Misal: Klien belum pasti desain atau langsung bangun, minta survey lokasi dulu."
                                    className="w-full rounded-lg border bg-background p-2.5 outline-none focus:border-primary"
                                />
                            </div>

                            <div className="flex justify-end gap-2 border-t pt-3">
                                <button
                                    type="button"
                                    onClick={() => setModalOpen(false)}
                                    className="h-9 rounded-lg border px-4 font-semibold text-muted-foreground hover:bg-muted"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="h-9 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                >
                                    {form.processing ? 'Membuat...' : 'Buat Form Survey'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AppShell>
    );
}
