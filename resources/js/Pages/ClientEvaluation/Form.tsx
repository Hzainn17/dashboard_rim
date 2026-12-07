import * as React from 'react';
import { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    HeartHandshake,
    MapPin,
    Send,
    ShieldCheck,
    Sparkles,
    Star,
    ThumbsUp,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface Props {
    token: string;
    status: 'draft' | 'sent' | 'submitted';
    submittedAt?: string | null;
    project: {
        name: string;
        client_name: string;
        package_name?: string | null;
        location?: string | null;
    };
    studioInfo: {
        name: string;
        logo_url: string;
    };
    evaluation?: {
        rating_design: number | null;
        rating_communication: number | null;
        rating_timeliness: number | null;
        rating_transparency: number | null;
        rating_overall: number | null;
        average_score: number | null;
        recommendation: 'yes' | 'maybe' | 'no' | null;
        respondent_name: string | null;
    } | null;
}

type RatingFieldKey =
    | 'rating_design'
    | 'rating_communication'
    | 'rating_timeliness'
    | 'rating_transparency'
    | 'rating_overall';

const ratingScaleLabels: Record<number, string> = {
    1: 'Sangat Kurang',
    2: 'Kurang',
    3: 'Cukup',
    4: 'Baik',
    5: 'Sangat Memuaskan',
};

const ratingAspects: Array<{
    key: RatingFieldKey;
    title: string;
    subtitle: string;
}> = [
    {
        key: 'rating_design',
        title: 'Kualitas Desain & Gambar Kerja',
        subtitle: 'Kesesuaian desain dengan kebutuhan, estetika, fungsi ruang, dan kelengkapan gambar.',
    },
    {
        key: 'rating_communication',
        title: 'Komunikasi & Kecepatan Respon Tim',
        subtitle: 'Keramahan, kejelasan penjelasan arsitek/PIC, serta respons saat asistensi & revisi.',
    },
    {
        key: 'rating_timeliness',
        title: 'Ketepatan Waktu & Progres',
        subtitle: 'Kesesuaian penyelesaian tiap tahapan perencanaan dengan timeline yang disepakati.',
    },
    {
        key: 'rating_transparency',
        title: 'Transparansi Biaya & Dokumen',
        subtitle: 'Kejelasan penawaran, rincian paket, RAB, serta administrasi pembayaran.',
    },
    {
        key: 'rating_overall',
        title: 'Kepuasan Keseluruhan',
        subtitle: 'Penilaian menyeluruh atas pengalaman bekerja sama bersama tim kami.',
    },
];

const recommendationOptions: Array<{
    value: 'yes' | 'maybe' | 'no';
    label: string;
    hint: string;
}> = [
    {
        value: 'yes',
        label: 'Pasti Rekomendasikan',
        hint: 'Dengan senang hati merekomendasikan ke keluarga / rekan',
    },
    {
        value: 'maybe',
        label: 'Mungkin',
        hint: 'Tergantung kebutuhan proyek rekan',
    },
    {
        value: 'no',
        label: 'Belum',
        hint: 'Masih ada hal penting yang perlu diperbaiki dulu',
    },
];

const permissionOptions: Array<{
    value: 'public_named' | 'public_anonymous' | 'internal';
    label: string;
    hint: string;
}> = [
    {
        value: 'internal',
        label: 'Khusus Evaluasi Internal',
        hint: 'Hanya dibaca oleh Owner untuk evaluasi kualitas tim',
    },
    {
        value: 'public_anonymous',
        label: 'Boleh Secara Anonim',
        hint: 'Boleh dikutip tanpa menampilkan nama lengkap',
    },
    {
        value: 'public_named',
        label: 'Boleh dengan Nama',
        hint: 'Boleh ditampilkan sebagai testimoni resmi',
    },
];

export default function ClientEvaluationForm({
    token,
    status,
    submittedAt,
    project,
    studioInfo,
    evaluation,
}: Props) {
    const { flash } = usePage<PageProps>().props;
    const isSubmitted = status === 'submitted';

    const { data, setData, post, processing, errors } = useForm<{
        respondent_name: string;
        rating_design: number;
        rating_communication: number;
        rating_timeliness: number;
        rating_transparency: number;
        rating_overall: number;
        recommendation: 'yes' | 'maybe' | 'no' | '';
        liked_most: string;
        improvement_notes: string;
        testimonial_permission: 'public_named' | 'public_anonymous' | 'internal';
    }>({
        respondent_name: project.client_name || '',
        rating_design: 0,
        rating_communication: 0,
        rating_timeliness: 0,
        rating_transparency: 0,
        rating_overall: 0,
        recommendation: '',
        liked_most: '',
        improvement_notes: '',
        testimonial_permission: 'internal',
    });

    const [hovered, setHovered] = useState<Partial<Record<RatingFieldKey, number>>>({});

    const ratedCount = ratingAspects.filter((a) => data[a.key] > 0).length;
    const isFormReady = ratedCount === ratingAspects.length && data.recommendation !== '';

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitted || processing) return;
        post(route('feedback.submit', token), {
            preserveScroll: true,
        });
    };

    return (
        <div className="min-h-dvh bg-[#F8F8F6] text-slate-900">
            <Head title={`Evaluasi Kepuasan Klien — ${project.name}`} />

            {/* Top Studio Header */}
            <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
                <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <img
                            src={studioInfo.logo_url || '/rim-projects-logo.png'}
                            alt={studioInfo.name}
                            className="h-9 w-auto max-w-[120px] object-contain"
                        />
                        <div className="hidden border-l border-slate-200 pl-3 sm:block">
                            <p className="text-xs font-semibold text-slate-900">{studioInfo.name}</p>
                            <p className="text-[11px] text-slate-500">Evaluasi Layanan Perencanaan</p>
                        </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#46797b]/25 bg-[#46797b]/10 px-3 py-1 text-[11px] font-semibold text-[#2f5456]">
                        <ShieldCheck className="size-3.5" />
                        Rahasia &amp; Resmi
                    </span>
                </div>
            </header>

            <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
                {/* Project Banner */}
                <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-7">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#46797b]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#2f5456]">
                            {project.package_name || 'Perencanaan'}
                        </span>
                        {project.location && (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                <MapPin className="size-3.5 text-[#46797b]" />
                                {project.location}
                            </span>
                        )}
                    </div>

                    <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                        Formulir Evaluasi &amp; Kepuasan Klien
                    </h1>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Proyek <strong className="text-slate-900">{project.name}</strong> — Halo{' '}
                        <strong className="text-slate-900">{project.client_name}</strong>, mohon
                        kesediaan Bapak/Ibu meluangkan 1–2 menit untuk memberikan penilaian jujur
                        sebagai bahan evaluasi peningkatan kualitas tim kami.
                    </p>
                </section>

                {/* Flash Messages */}
                {flash?.success && (
                    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                        <span>{flash.success}</span>
                    </div>
                )}
                {flash?.error && (
                    <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                        {flash.error}
                    </div>
                )}

                {isSubmitted ? (
                    /* Submitted Thank-You State */
                    <section className="mt-5 rounded-2xl border border-emerald-200 bg-white p-6 text-center shadow-2xs sm:p-10">
                        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
                            <HeartHandshake className="size-7" />
                        </div>
                        <h2 className="mt-4 text-xl font-bold text-slate-900">
                            Terima Kasih atas Penilaian Bapak/Ibu
                        </h2>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                            Evaluasi untuk proyek <strong>{project.name}</strong> telah kami terima
                            pada <span className="font-medium text-slate-800">{submittedAt}</span>.
                            Masukan ini diterima langsung oleh Owner {studioInfo.name} sebagai bahan
                            evaluasi kualitas layanan kami ke depannya.
                        </p>

                        {evaluation?.average_score && (
                            <div className="mx-auto mt-6 inline-flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-3">
                                <div className="flex items-center gap-1 text-amber-500">
                                    {[1, 2, 3, 4, 5].map((n) => (
                                        <Star
                                            key={n}
                                            className={cn(
                                                'size-5',
                                                n <= Math.round(evaluation.average_score ?? 0)
                                                    ? 'fill-amber-400 text-amber-500'
                                                    : 'text-amber-200',
                                            )}
                                        />
                                    ))}
                                </div>
                                <div className="border-l border-amber-200 pl-3 text-left">
                                    <p className="text-[11px] font-medium text-amber-800">
                                        Rata-rata Penilaian Anda
                                    </p>
                                    <p className="text-base font-bold text-slate-900 tabular-nums">
                                        {evaluation.average_score.toFixed(1)} / 5,0
                                    </p>
                                </div>
                            </div>
                        )}
                    </section>
                ) : (
                    /* Active Form */
                    <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-5">
                        {/* Respondent Name */}
                        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                            <label
                                htmlFor="respondent_name"
                                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                            >
                                Nama Pengisi
                            </label>
                            <input
                                id="respondent_name"
                                type="text"
                                value={data.respondent_name}
                                onChange={(e) => setData('respondent_name', e.target.value)}
                                placeholder="Nama Bapak/Ibu"
                                className="mt-2 h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20"
                            />
                        </section>

                        {/* 5 Star Rating Aspects */}
                        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#46797b]">
                                        Bagian 1 · Penilaian Layanan
                                    </p>
                                    <h2 className="mt-0.5 text-base font-bold text-slate-900">
                                        Berikan Penilaian Bintang (1–5)
                                    </h2>
                                </div>
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 tabular-nums">
                                    {ratedCount}/{ratingAspects.length}
                                </span>
                            </div>

                            <div className="mt-4 flex flex-col divide-y divide-slate-100">
                                {ratingAspects.map((aspect, idx) => {
                                    const activeVal = hovered[aspect.key] || data[aspect.key];
                                    const fieldError = errors[aspect.key];

                                    return (
                                        <div key={aspect.key} className="py-4 first:pt-1 last:pb-1">
                                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-sm font-semibold text-slate-900">
                                                        {idx + 1}. {aspect.title}{' '}
                                                        <span className="text-rose-500">*</span>
                                                    </p>
                                                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                                        {aspect.subtitle}
                                                    </p>
                                                </div>

                                                <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                                                    <div
                                                        className="flex items-center gap-1"
                                                        onMouseLeave={() =>
                                                            setHovered((prev) => ({
                                                                ...prev,
                                                                [aspect.key]: 0,
                                                            }))
                                                        }
                                                    >
                                                        {[1, 2, 3, 4, 5].map((star) => {
                                                            const filled = star <= activeVal;
                                                            return (
                                                                <button
                                                                    key={star}
                                                                    type="button"
                                                                    onMouseEnter={() =>
                                                                        setHovered((prev) => ({
                                                                            ...prev,
                                                                            [aspect.key]: star,
                                                                        }))
                                                                    }
                                                                    onClick={() =>
                                                                        setData(aspect.key, star)
                                                                    }
                                                                    aria-label={`${aspect.title}: ${star} bintang (${ratingScaleLabels[star]})`}
                                                                    className="rounded-lg p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#46797b]"
                                                                >
                                                                    <Star
                                                                        className={cn(
                                                                            'size-7 transition-colors',
                                                                            filled
                                                                                ? 'fill-amber-400 text-amber-500'
                                                                                : 'text-slate-300 hover:text-amber-300',
                                                                        )}
                                                                    />
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                    <span
                                                        className={cn(
                                                            'h-4 text-[11px] font-medium',
                                                            activeVal > 0
                                                                ? 'text-amber-700'
                                                                : 'text-slate-400',
                                                        )}
                                                    >
                                                        {activeVal > 0
                                                            ? `${activeVal}/5 · ${ratingScaleLabels[activeVal]}`
                                                            : 'Pilih 1 sampai 5 bintang'}
                                                    </span>
                                                </div>
                                            </div>
                                            {fieldError && (
                                                <p className="mt-1.5 text-xs font-medium text-rose-600">
                                                    {fieldError}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Recommendation */}
                        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#46797b]">
                                Bagian 2 · Rekomendasi
                            </p>
                            <h2 className="mt-0.5 text-base font-bold text-slate-900">
                                Apakah Bapak/Ibu bersedia merekomendasikan {studioInfo.name} kepada
                                rekan atau keluarga? <span className="text-rose-500">*</span>
                            </h2>

                            <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                {recommendationOptions.map((opt) => {
                                    const active = data.recommendation === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() => setData('recommendation', opt.value)}
                                            className={cn(
                                                'flex flex-col rounded-xl border p-3.5 text-left transition',
                                                active
                                                    ? 'border-[#46797b] bg-[#46797b]/8 ring-2 ring-[#46797b]/25'
                                                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'flex items-center gap-1.5 text-sm font-bold',
                                                    active ? 'text-[#2f5456]' : 'text-slate-900',
                                                )}
                                            >
                                                <ThumbsUp className="size-3.5 shrink-0" />
                                                {opt.label}
                                            </span>
                                            <span className="mt-1 text-[11px] leading-snug text-slate-500">
                                                {opt.hint}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            {errors.recommendation && (
                                <p className="mt-2 text-xs font-medium text-rose-600">
                                    {errors.recommendation}
                                </p>
                            )}
                        </section>

                        {/* Open-Ended Feedback */}
                        <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#46797b]">
                                Bagian 3 · Masukan &amp; Saran (Opsional)
                            </p>
                            <h2 className="mt-0.5 text-base font-bold text-slate-900">
                                Ceritakan Pengalaman Bapak/Ibu
                            </h2>

                            <div className="mt-4 flex flex-col gap-4">
                                <div>
                                    <label
                                        htmlFor="liked_most"
                                        className="block text-sm font-semibold text-slate-800"
                                    >
                                        Hal apa yang paling Bapak/Ibu sukai dari layanan kami?
                                    </label>
                                    <textarea
                                        id="liked_most"
                                        rows={3}
                                        value={data.liked_most}
                                        onChange={(e) => setData('liked_most', e.target.value)}
                                        placeholder="Contoh: Desain sesuai keinginan, komunikasi tim sangat membantu..."
                                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20"
                                    />
                                </div>

                                <div>
                                    <label
                                        htmlFor="improvement_notes"
                                        className="block text-sm font-semibold text-slate-800"
                                    >
                                        Hal apa yang menurut Bapak/Ibu masih perlu kami tingkatkan?
                                    </label>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Masukan jujur Bapak/Ibu sangat membantu kami memperbaiki
                                        proses kerja ke depannya.
                                    </p>
                                    <textarea
                                        id="improvement_notes"
                                        rows={3}
                                        value={data.improvement_notes}
                                        onChange={(e) =>
                                            setData('improvement_notes', e.target.value)
                                        }
                                        placeholder="Contoh: Kecepatan revisi, penjelasan detail material, jadwal asistensi..."
                                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20"
                                    />
                                </div>

                                {/* Testimonial permission */}
                                <div className="border-t border-slate-100 pt-4">
                                    <p className="text-xs font-semibold text-slate-800">
                                        Bolehkah komentar positif Bapak/Ibu kami jadikan testimoni?
                                    </p>
                                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                                        {permissionOptions.map((opt) => {
                                            const active =
                                                data.testimonial_permission === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    onClick={() =>
                                                        setData('testimonial_permission', opt.value)
                                                    }
                                                    className={cn(
                                                        'rounded-xl border p-3 text-left transition',
                                                        active
                                                            ? 'border-[#46797b] bg-[#46797b]/8 ring-1 ring-[#46797b]'
                                                            : 'border-slate-200 hover:bg-slate-50',
                                                    )}
                                                >
                                                    <p className="text-xs font-bold text-slate-900">
                                                        {opt.label}
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                                                        {opt.hint}
                                                    </p>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Submit Footer */}
                        <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-[#46797b]/25 bg-white p-5 shadow-2xs sm:flex-row">
                            <div className="flex items-center gap-2 text-xs text-slate-600">
                                <Sparkles className="size-4 shrink-0 text-[#46797b]" />
                                <span>
                                    {isFormReady
                                        ? 'Semua penilaian wajib sudah terisi. Siap dikirim!'
                                        : 'Lengkapi 5 penilaian bintang & pilihan rekomendasi terlebih dahulu.'}
                                </span>
                            </div>
                            <button
                                type="submit"
                                disabled={processing || !isFormReady}
                                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#46797b] px-6 text-sm font-bold text-white shadow-xs transition hover:bg-[#3a6668] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                            >
                                <Send className="size-4" />
                                <span>{processing ? 'Mengirim...' : 'Kirim Evaluasi'}</span>
                            </button>
                        </div>
                    </form>
                )}

                <footer className="mt-8 text-center text-[11px] text-slate-400">
                    © {new Date().getFullYear()} {studioInfo.name} · Formulir Evaluasi Resmi Klien
                </footer>
            </main>
        </div>
    );
}
