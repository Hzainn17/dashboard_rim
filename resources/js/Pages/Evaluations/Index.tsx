import * as React from 'react';
import { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    Check,
    CheckCircle2,
    Copy,
    Download,
    ExternalLink,
    MessageCircle,
    MessageSquareHeart,
    Search,
    Send,
    Star,
    ThumbsUp,
    UserCheck,
    X,
} from 'lucide-react';
import { AppShell } from '@/Components/dashboard/app-shell';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface EvaluationItem {
    id: number;
    project_id: number;
    project_name: string;
    client_name: string;
    client_phone?: string | null;
    package_name: string;
    project_status: string;
    pic_name: string;
    average_score: number | null;
    rating_design: number | null;
    rating_communication: number | null;
    rating_timeliness: number | null;
    rating_transparency: number | null;
    rating_overall: number | null;
    recommendation: 'yes' | 'maybe' | 'no' | null;
    liked_most?: string | null;
    improvement_notes?: string | null;
    testimonial_permission: 'public_named' | 'public_anonymous' | 'internal';
    submitted_at?: string | null;
    public_url: string;
}

interface PendingProjectItem {
    project_id: number;
    project_name: string;
    client_name: string;
    client_phone?: string | null;
    package_name: string;
    project_status: string;
    pic_name: string;
    evaluation_status: 'not_created' | 'draft' | 'sent';
    sent_at?: string | null;
    public_url?: string | null;
}

interface Props extends PageProps {
    summary: {
        submitted_count: number;
        completed_projects_count: number;
        total_planning_projects: number;
        average_overall: number | null;
        recommend_rate: number | null;
        recommend_yes_count: number;
        aspects: {
            design: number | null;
            communication: number | null;
            timeliness: number | null;
            transparency: number | null;
            overall: number | null;
        };
    };
    evaluations: EvaluationItem[];
    pendingProjects: PendingProjectItem[];
    picOptions: string[];
    filters: {
        search: string;
        pic: string;
    };
}

function formatWaPhone(raw?: string | null): string {
    if (!raw) return '';
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('0')) return '62' + digits.slice(1);
    return digits;
}

function buildWhatsAppUrl(item: {
    client_phone?: string | null;
    client_name: string;
    project_name: string;
    public_url: string;
}): string {
    const phone = formatWaPhone(item.client_phone);
    const text = [
        `Halo ${item.client_name}, terima kasih telah mempercayakan perencanaan proyek *${item.project_name}* kepada RIM Projects.`,
        '',
        'Sebagai bahan evaluasi peningkatan kualitas layanan kami, mohon kesediaan Bapak/Ibu meluangkan 1–2 menit untuk mengisi formulir kepuasan singkat berikut:',
        item.public_url,
        '',
        'Masukan Bapak/Ibu sangat berarti bagi kami. Terima kasih banyak!',
    ].join('\n');

    return phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

const projectStatusLabel: Record<string, { label: string; cls: string }> = {
    done: { label: 'Selesai', cls: 'bg-blue-50 text-blue-800 ring-blue-200' },
    final_review: { label: 'Review Akhir', cls: 'bg-violet-50 text-violet-800 ring-violet-200' },
    ongoing: { label: 'Berjalan', cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
    review: { label: 'Asistensi', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
    planning: { label: 'Perencanaan', cls: 'bg-zinc-100 text-zinc-700 ring-zinc-200' },
    survey: { label: 'Survey', cls: 'bg-cyan-50 text-cyan-800 ring-cyan-200' },
    on_hold: { label: 'Ditunda', cls: 'bg-rose-50 text-rose-800 ring-rose-200' },
};

const recommendationBadge: Record<string, { label: string; cls: string }> = {
    yes: { label: 'Pasti Rekomendasikan', cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
    maybe: { label: 'Mungkin Rekomendasikan', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
    no: { label: 'Belum Merekomendasikan', cls: 'bg-rose-50 text-rose-800 ring-rose-200' },
};

const permissionBadge: Record<string, { label: string; cls: string }> = {
    public_named: { label: 'Boleh Testimoni (Nama)', cls: 'bg-teal-50 text-teal-800 ring-teal-200' },
    public_anonymous: { label: 'Boleh Testimoni (Anonim)', cls: 'bg-sky-50 text-sky-800 ring-sky-200' },
    internal: { label: 'Evaluasi Internal Saja', cls: 'bg-zinc-100 text-zinc-700 ring-zinc-200' },
};

export default function EvaluationsIndex({
    summary,
    evaluations,
    pendingProjects,
    picOptions,
    filters,
}: Props) {
    const { flash } = usePage<PageProps>().props;
    const [activeSection, setActiveSection] = useState<'responses' | 'send'>(
        evaluations.length > 0 ? 'responses' : 'send',
    );
    const [search, setSearch] = useState(filters.search || '');
    const [picFilter, setPicFilter] = useState(filters.pic || 'all');
    const [onlyClosedPending, setOnlyClosedPending] = useState(true);
    const [copiedId, setCopiedId] = useState<number | null>(null);
    const [sendingProjectId, setSendingProjectId] = useState<number | null>(null);

    const applyFilters = (next: { search?: string; pic?: string }) => {
        router.get(
            route('evaluations.index'),
            {
                search: next.search !== undefined ? next.search : search,
                pic: next.pic !== undefined ? next.pic : picFilter,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const handleCopyLink = async (projectId: number, url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setCopiedId(projectId);
            window.setTimeout(() => setCopiedId((prev) => (prev === projectId ? null : prev)), 2000);
        } catch {
            window.prompt('Salin link evaluasi klien berikut:', url);
        }
    };

    const handlePrepareLink = (projectId: number) => {
        setSendingProjectId(projectId);
        router.post(
            route('projects.evaluation.send', projectId),
            {},
            {
                preserveScroll: true,
                onFinish: () => setSendingProjectId(null),
            },
        );
    };

    const closedPendingCount = pendingProjects.filter(
        (p) => p.project_status === 'done' || p.project_status === 'final_review',
    ).length;

    const visiblePendingProjects = onlyClosedPending && closedPendingCount > 0
        ? pendingProjects.filter(
              (p) => p.project_status === 'done' || p.project_status === 'final_review',
          )
        : pendingProjects;

    const aspectRows = [
        { label: 'Kualitas Desain', value: summary.aspects.design },
        { label: 'Komunikasi & Respon', value: summary.aspects.communication },
        { label: 'Ketepatan Waktu', value: summary.aspects.timeliness },
        { label: 'Transparansi Biaya', value: summary.aspects.transparency },
        { label: 'Kepuasan Keseluruhan', value: summary.aspects.overall },
    ];

    return (
        <AppShell initialRole="admin" initialActive="evaluations">
            <Head title="Evaluasi Kepuasan Klien" />

            <div className="mx-auto flex max-w-[1400px] flex-col gap-5">
                {/* Editorial Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <p className="text-[10.5px] font-semibold tracking-[0.14em] text-[#46797B] uppercase">
                            Khusus Owner / Super Admin · Proyek Perencanaan
                        </p>
                        <h1 className="mt-0.5 text-[24px] font-medium tracking-tight text-[#151A1C] sm:text-[28px]">
                            Evaluasi Kepuasan Klien
                        </h1>
                        <p className="mt-1 text-xs text-slate-500">
                            Kumpulkan penilaian jujur dari klien pasca-proyek sebagai bahan evaluasi kualitas desain, komunikasi tim, dan ketepatan jadwal.
                        </p>
                    </div>

                    {summary.submitted_count > 0 && (
                        <a
                            href={route('evaluations.export')}
                            className="inline-flex h-9 items-center gap-1.5 self-start rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-[#151A1C] shadow-sm transition hover:bg-[#EAF2F3] hover:text-[#24494B] sm:self-auto"
                        >
                            <Download className="size-3.5 text-[#46797B]" />
                            <span>Export Rekap CSV</span>
                        </a>
                    )}
                </div>

                {/* Flash Messages */}
                {flash?.success && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs font-medium text-emerald-800">
                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs font-medium text-rose-800">
                        <AlertCircle className="size-4 shrink-0 text-rose-600" />
                        <span>{flash.error}</span>
                    </div>
                )}

                {/* Top KPI Summary + 5-Aspect Breakdown */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:col-span-7">
                        <div className="flex flex-col justify-between rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-[12px] font-medium text-slate-500">
                                    Kepuasan Keseluruhan
                                </p>
                                <span className="flex size-8 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                                    <Star className="size-4 fill-amber-400 text-amber-500" />
                                </span>
                            </div>
                            <div className="mt-3 flex items-baseline gap-1.5">
                                <span className="text-[28px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {summary.average_overall !== null
                                        ? summary.average_overall.toFixed(1).replace('.', ',')
                                        : '—'}
                                </span>
                                <span className="text-xs text-slate-400">/ 5,0</span>
                            </div>
                            <p className="mt-2 text-[11px] text-slate-400">
                                Rata-rata dari {summary.submitted_count} evaluasi masuk
                            </p>
                        </div>

                        <div className="flex flex-col justify-between rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-[12px] font-medium text-slate-500">
                                    Tingkat Rekomendasi
                                </p>
                                <span className="flex size-8 items-center justify-center rounded-full bg-[#EAF2F3] text-[#46797B]">
                                    <ThumbsUp className="size-4" />
                                </span>
                            </div>
                            <div className="mt-3 flex items-baseline gap-1">
                                <span className="text-[28px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {summary.recommend_rate !== null
                                        ? `${summary.recommend_rate}%`
                                        : '—'}
                                </span>
                            </div>
                            <p className="mt-2 text-[11px] text-slate-400">
                                {summary.recommend_yes_count} klien memilih “Pasti Rekomendasikan”
                            </p>
                        </div>

                        <div className="flex flex-col justify-between rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5">
                            <div className="flex items-start justify-between gap-2">
                                <p className="text-[12px] font-medium text-slate-500">
                                    Respon Masuk
                                </p>
                                <span className="flex size-8 items-center justify-center rounded-full bg-violet-50 text-violet-600">
                                    <MessageSquareHeart className="size-4" />
                                </span>
                            </div>
                            <div className="mt-3 flex items-baseline gap-1.5">
                                <span className="text-[28px] font-semibold tracking-tight text-[#151A1C] tabular-nums">
                                    {summary.submitted_count}
                                </span>
                                <span className="text-xs text-slate-400">
                                    / {summary.total_planning_projects} proyek
                                </span>
                            </div>
                            <p className="mt-2 text-[11px] text-slate-400">
                                {summary.completed_projects_count} proyek berstatus Selesai / Review Akhir
                            </p>
                        </div>
                    </div>

                    {/* 5 Aspect Score Bars */}
                    <div className="flex flex-col justify-between rounded-[20px] border border-slate-200/70 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
                        <p className="text-[13px] font-semibold text-[#151A1C]">
                            Rata-rata Skor per Aspek Penilaian
                        </p>
                        <div className="mt-3 flex flex-col gap-2">
                            {aspectRows.map((row) => {
                                const pct = row.value ? Math.min(100, (row.value / 5) * 100) : 0;
                                return (
                                    <div key={row.label} className="flex items-center gap-3 text-xs">
                                        <span className="w-36 shrink-0 truncate text-slate-500">
                                            {row.label}
                                        </span>
                                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EAF2F3]">
                                            <div
                                                className={cn(
                                                    'h-full rounded-full transition-all',
                                                    row.value !== null && row.value < 3.5
                                                        ? 'bg-amber-500'
                                                        : 'bg-gradient-to-r from-[#1E3B42] to-[#46797B]',
                                                )}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                        <span className="w-9 shrink-0 text-right font-mono font-semibold text-[#151A1C] tabular-nums">
                                            {row.value !== null ? row.value.toFixed(1) : '—'}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Section Switcher + Filters */}
                <div className="flex flex-col gap-3 rounded-[20px] border border-slate-200/70 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="inline-flex rounded-full border border-slate-200/80 bg-[#F6F8F9] p-1">
                        <button
                            type="button"
                            onClick={() => setActiveSection('responses')}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                activeSection === 'responses'
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            <span>Hasil Evaluasi Masuk</span>
                            <span
                                className={cn(
                                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                    activeSection === 'responses'
                                        ? 'bg-white/20 text-white'
                                        : 'bg-[#EAF2F3] text-[#24494B]',
                                )}
                            >
                                {evaluations.length}
                            </span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection('send')}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                activeSection === 'send'
                                    ? 'bg-[#162328] text-white shadow-sm'
                                    : 'text-slate-500 hover:text-[#151A1C]',
                            )}
                        >
                            <span>Kirim Form ke Klien</span>
                            {pendingProjects.length > 0 && (
                                <span
                                    className={cn(
                                        'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                                        activeSection === 'send'
                                            ? 'bg-white/20 text-white'
                                            : 'bg-slate-200/70 text-slate-600',
                                    )}
                                >
                                    {pendingProjects.length}
                                </span>
                            )}
                        </button>
                    </div>

                    {activeSection === 'responses' ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilters({ search });
                                }}
                                className="relative flex-1 sm:w-60"
                            >
                                <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari proyek, klien, catatan..."
                                    className="h-9 w-full rounded-lg border bg-background pr-7 pl-8 text-xs focus:border-foreground focus:outline-none"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearch('');
                                            applyFilters({ search: '' });
                                        }}
                                        className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </form>

                            {picOptions.length > 0 && (
                                <select
                                    value={picFilter}
                                    onChange={(e) => {
                                        setPicFilter(e.target.value);
                                        applyFilters({ pic: e.target.value });
                                    }}
                                    className="h-9 rounded-lg border bg-background px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none"
                                >
                                    <option value="all">Semua PIC / Lead</option>
                                    {picOptions.map((pic) => (
                                        <option key={pic} value={pic}>
                                            PIC: {pic}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                    ) : (
                        closedPendingCount > 0 && (
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                                <input
                                    type="checkbox"
                                    checked={onlyClosedPending}
                                    onChange={(e) => setOnlyClosedPending(e.target.checked)}
                                    className="size-3.5 rounded border-muted-foreground/40 text-primary"
                                />
                                <span>
                                    Prioritaskan proyek Selesai / Review Akhir ({closedPendingCount})
                                </span>
                            </label>
                        )
                    )}
                </div>

                {/* Section 1: Submitted Evaluations */}
                {activeSection === 'responses' && (
                    evaluations.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-16 text-center">
                            <MessageSquareHeart className="size-10 text-muted-foreground/50" />
                            <h3 className="mt-3 text-sm font-semibold text-foreground">
                                Belum ada evaluasi klien yang masuk
                            </h3>
                            <p className="mt-1 max-w-md text-xs text-muted-foreground">
                                Kirimkan link form kepuasan kepada klien proyek perencanaan yang
                                sudah selesai agar masukan mereka langsung terekam rapi di sini.
                            </p>
                            <button
                                type="button"
                                onClick={() => setActiveSection('send')}
                                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#46797b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3a6668]"
                            >
                                <Send className="size-3.5" />
                                <span>Kirim Form Evaluasi ke Klien</span>
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            {evaluations.map((ev) => (
                                <article
                                    key={ev.id}
                                    className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-2xs"
                                >
                                    {/* Card Header */}
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Link
                                                    href={route('projects.show', ev.project_id)}
                                                    className="truncate text-sm font-bold text-foreground hover:text-[#46797b] hover:underline"
                                                >
                                                    {ev.project_name}
                                                </Link>
                                                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                                    {ev.package_name}
                                                </span>
                                            </div>
                                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                <span>
                                                    Klien:{' '}
                                                    <strong className="text-foreground">
                                                        {ev.client_name}
                                                    </strong>
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <UserCheck className="size-3 text-[#46797b]" />
                                                    PIC: {ev.pic_name}
                                                </span>
                                                {ev.submitted_at && <span>{ev.submitted_at}</span>}
                                            </div>
                                        </div>

                                        <div className="flex shrink-0 flex-col items-end rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-1.5">
                                            <span className="inline-flex items-center gap-1 text-base font-bold text-amber-900 tabular-nums">
                                                <Star className="size-4 fill-amber-400 text-amber-500" />
                                                {ev.average_score?.toFixed(1) ?? '—'}
                                            </span>
                                            <span className="text-[10px] font-medium text-amber-700">
                                                dari 5,0
                                            </span>
                                        </div>
                                    </div>

                                    {/* 5 Aspect Pills */}
                                    <div className="grid grid-cols-5 gap-1.5 rounded-lg border bg-muted/20 p-2 text-center">
                                        {[
                                            { label: 'Desain', val: ev.rating_design },
                                            { label: 'Komunikasi', val: ev.rating_communication },
                                            { label: 'Waktu', val: ev.rating_timeliness },
                                            { label: 'Biaya', val: ev.rating_transparency },
                                            { label: 'Total', val: ev.rating_overall },
                                        ].map((a) => (
                                            <div key={a.label} className="flex flex-col">
                                                <span className="text-[10px] text-muted-foreground">
                                                    {a.label}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'mt-0.5 font-mono text-xs font-bold tabular-nums',
                                                        (a.val ?? 5) <= 3
                                                            ? 'text-amber-700'
                                                            : 'text-foreground',
                                                    )}
                                                >
                                                    {a.val ?? '—'}★
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Feedback Notes */}
                                    <div className="flex flex-col gap-2.5 text-xs">
                                        {ev.liked_most && (
                                            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-3">
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                                                    Hal yang Disukai Klien
                                                </p>
                                                <p className="mt-1 whitespace-pre-line leading-relaxed text-foreground">
                                                    {ev.liked_most}
                                                </p>
                                            </div>
                                        )}

                                        {ev.improvement_notes && (
                                            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                                                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                                                    Bahan Evaluasi / Perlu Ditingkatkan
                                                </p>
                                                <p className="mt-1 whitespace-pre-line leading-relaxed text-foreground">
                                                    {ev.improvement_notes}
                                                </p>
                                            </div>
                                        )}

                                        {!ev.liked_most && !ev.improvement_notes && (
                                            <p className="italic text-muted-foreground">
                                                Klien hanya mengisi penilaian bintang tanpa catatan
                                                tambahan.
                                            </p>
                                        )}
                                    </div>

                                    {/* Footer Badges */}
                                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {ev.recommendation &&
                                                recommendationBadge[ev.recommendation] && (
                                                    <span
                                                        className={cn(
                                                            'rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ring-1',
                                                            recommendationBadge[ev.recommendation]
                                                                .cls,
                                                        )}
                                                    >
                                                        {
                                                            recommendationBadge[ev.recommendation]
                                                                .label
                                                        }
                                                    </span>
                                                )}
                                            {permissionBadge[ev.testimonial_permission] && (
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ring-1',
                                                        permissionBadge[ev.testimonial_permission]
                                                            .cls,
                                                    )}
                                                >
                                                    {
                                                        permissionBadge[ev.testimonial_permission]
                                                            .label
                                                    }
                                                </span>
                                            )}
                                        </div>

                                        <a
                                            href={ev.public_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
                                        >
                                            <span>Lihat Form</span>
                                            <ExternalLink className="size-3" />
                                        </a>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )
                )}

                {/* Section 2: Send Evaluation Form to Planning Clients */}
                {activeSection === 'send' && (
                    <div className="overflow-hidden rounded-xl border bg-card">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Proyek Perencanaan</th>
                                        <th className="px-4 py-3">Klien &amp; PIC</th>
                                        <th className="px-4 py-3">Status Proyek</th>
                                        <th className="px-4 py-3">Status Evaluasi</th>
                                        <th className="px-4 py-3 text-right">Aksi Kirim</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {visiblePendingProjects.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-4 py-10 text-center text-muted-foreground"
                                            >
                                                Semua proyek perencanaan pada filter ini sudah
                                                mengirimkan evaluasi kepuasan.
                                            </td>
                                        </tr>
                                    ) : (
                                        visiblePendingProjects.map((item) => {
                                            const projBadge = projectStatusLabel[
                                                item.project_status
                                            ] ?? {
                                                label: item.project_status,
                                                cls: 'bg-zinc-100 text-zinc-700 ring-zinc-200',
                                            };

                                            return (
                                                <tr
                                                    key={item.project_id}
                                                    className="hover:bg-muted/20"
                                                >
                                                    <td className="px-4 py-3">
                                                        <Link
                                                            href={route(
                                                                'projects.show',
                                                                item.project_id,
                                                            )}
                                                            className="font-semibold text-foreground hover:text-[#46797b] hover:underline"
                                                        >
                                                            {item.project_name}
                                                        </Link>
                                                        <p className="text-[11px] text-muted-foreground">
                                                            {item.package_name}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <p className="font-medium text-foreground">
                                                            {item.client_name}
                                                        </p>
                                                        <p className="text-[11px] text-muted-foreground">
                                                            PIC: {item.pic_name}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1',
                                                                projBadge.cls,
                                                            )}
                                                        >
                                                            {projBadge.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {item.evaluation_status === 'sent' ? (
                                                            <div>
                                                                <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 ring-1 ring-amber-200">
                                                                    Menunggu Klien
                                                                </span>
                                                                {item.sent_at && (
                                                                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                                                                        Dibuat {item.sent_at}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground">
                                                                Belum dikirim
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                                            {item.public_url ? (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            void handleCopyLink(
                                                                                item.project_id,
                                                                                item.public_url!,
                                                                            )
                                                                        }
                                                                        className="inline-flex h-8 items-center gap-1 rounded-lg border bg-background px-2.5 text-[11px] font-semibold hover:bg-muted"
                                                                    >
                                                                        {copiedId ===
                                                                        item.project_id ? (
                                                                            <>
                                                                                <Check className="size-3 text-emerald-600" />
                                                                                Tersalin
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <Copy className="size-3" />
                                                                                Salin Link
                                                                            </>
                                                                        )}
                                                                    </button>
                                                                    <a
                                                                        href={buildWhatsAppUrl({
                                                                            client_phone:
                                                                                item.client_phone,
                                                                            client_name:
                                                                                item.client_name,
                                                                            project_name:
                                                                                item.project_name,
                                                                            public_url:
                                                                                item.public_url,
                                                                        })}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                                                    >
                                                                        <MessageCircle className="size-3" />
                                                                        Kirim WA
                                                                    </a>
                                                                </>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        sendingProjectId ===
                                                                        item.project_id
                                                                    }
                                                                    onClick={() =>
                                                                        handlePrepareLink(
                                                                            item.project_id,
                                                                        )
                                                                    }
                                                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#46797b] px-3 text-[11px] font-semibold text-white hover:bg-[#3a6668] disabled:opacity-50"
                                                                >
                                                                    <Send className="size-3" />
                                                                    <span>
                                                                        {sendingProjectId ===
                                                                        item.project_id
                                                                            ? 'Menyiapkan...'
                                                                            : 'Buat Link Evaluasi'}
                                                                    </span>
                                                                </button>
                                                            )}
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
                )}
            </div>
        </AppShell>
    );
}
