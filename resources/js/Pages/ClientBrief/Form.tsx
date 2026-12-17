import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Check,
    CheckCircle2,
    Compass,
    ExternalLink,
    FileText,
    ImagePlus,
    LocateFixed,
    Lock,
    MapPin,
    Send,
    Sparkles,
    Trash2,
    ZoomIn,
} from 'lucide-react';
import { ImageLightbox, type LightboxImage } from '@/Components/ImageLightbox';
import {
    type BriefField,
    type BriefFile,
    type BriefMapsValue,
    type BriefResponses,
    getDesignStylePreview,
    groupBriefFields,
    isDesignStyleField,
    isImageUrl,
    isStudioRefFile,
    mapsEmbedUrl,
    mapsOpenUrl,
} from '@/Components/client-brief/types';
import { type PageProps } from '@/types';
import { prepareWebImage } from '@/lib/image-upload';
import { cn } from '@/lib/utils';

interface Props {
    token: string;
    submitUrl?: string;
    project: {
        name: string;
        client_name: string;
        package_name?: string | null;
        building_type?: 'rumah_hunian' | 'komersial' | 'interior';
        template_title?: string;
    };
    studioInfo: {
        name: string;
        logo_url: string;
    };
    fields: BriefField[];
    responses: BriefResponses;
    compassOptions: string[];
    submittedAt?: string | null;
}

function isFieldAnswered(
    field: BriefField,
    val: unknown,
    pendingFiles: File[] | undefined,
): boolean {
    if (field.type === 'files') {
        const existing = Array.isArray(val) ? val : [];
        return existing.length > 0 || (pendingFiles?.length ?? 0) > 0;
    }
    if (field.type === 'multiselect') {
        return Array.isArray(val) && val.length > 0;
    }
    if (field.type === 'maps') {
        const m = val as BriefMapsValue | undefined;
        return Boolean(m && (m.url || (m.lat !== undefined && m.lat !== null && m.lat !== '')));
    }
    return val !== undefined && val !== null && String(val).trim() !== '';
}

export default function ClientBriefForm({
    token,
    submitUrl,
    project,
    studioInfo,
    fields,
    responses: initialResponses,
    compassOptions,
    submittedAt,
}: Props) {
    const page = usePage<PageProps & { errors?: Record<string, string> }>();
    const flashSuccess = page.props.flash?.success;
    const errors = page.props.errors || {};

    const [answers, setAnswers] = useState<BriefResponses>(() => ({ ...(initialResponses || {}) }));
    const [newFiles, setNewFiles] = useState<Record<string, File[]>>({});
    const [submitting, setSubmitting] = useState(false);
    const [locatingKey, setLocatingKey] = useState<string | null>(null);
    const [geoError, setGeoError] = useState<string | null>(null);
    const [lightbox, setLightbox] = useState<{
        images: LightboxImage[];
        index: number;
    } | null>(null);

    const openLightbox = (images: LightboxImage[], index = 0) => {
        if (images.length === 0) return;
        setLightbox({ images, index });
    };

    const isLocked = Boolean(submittedAt);
    const sections = useMemo(() => groupBriefFields(fields), [fields]);

    const progressStats = useMemo(() => {
        const total = fields.length;
        const answered = fields.filter((f) =>
            isFieldAnswered(f, answers[f.key], newFiles[f.key]),
        ).length;
        const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
        return { total, answered, percent };
    }, [fields, answers, newFiles]);

    const setAnswer = (key: string, value: unknown) => {
        if (isLocked) return;
        setAnswers((prev) => ({ ...prev, [key]: value }));
    };

    const toggleMultiOption = (key: string, option: string) => {
        if (isLocked) return;
        const current = Array.isArray(answers[key]) ? (answers[key] as string[]) : [];
        const next = current.includes(option)
            ? current.filter((o) => o !== option)
            : [...current, option];
        setAnswer(key, next);
    };

    const handleUseMyLocation = (key: string) => {
        if (isLocked) return;
        if (!navigator.geolocation) {
            setGeoError('Browser Anda tidak mendukung akses lokasi GPS.');
            return;
        }
        setGeoError(null);
        setLocatingKey(key);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = Number(pos.coords.latitude.toFixed(6));
                const lng = Number(pos.coords.longitude.toFixed(6));
                const prev = (answers[key] as BriefMapsValue) || {};
                setAnswer(key, {
                    ...prev,
                    lat,
                    lng,
                    url: prev.url || `https://www.google.com/maps?q=${lat},${lng}`,
                });
                setLocatingKey(null);
            },
            () => {
                setGeoError(
                    'Gagal mengambil lokasi GPS. Pastikan izin lokasi diaktifkan atau tempel link Google Maps.',
                );
                setLocatingKey(null);
            },
            { enableHighAccuracy: true, timeout: 10000 },
        );
    };

    const handleFileSelect = async (key: string, fileList: FileList | null) => {
        if (isLocked || !fileList) return;
        const rawFiles = Array.from(fileList);
        const prepared: File[] = [];
        for (const f of rawFiles) {
            if (f.type.startsWith('image/')) {
                const res = await prepareWebImage(f, {
                    maxWidth: 1400,
                    maxHeight: 1400,
                    maxBytes: 10 * 1024 * 1024,
                    quality: 0.8,
                });
                prepared.push(res.file);
            } else {
                prepared.push(f);
            }
        }
        setNewFiles((prev) => ({
            ...prev,
            [key]: [...(prev[key] || []), ...prepared],
        }));
    };

    const removeNewFile = (key: string, index: number) => {
        if (isLocked) return;
        setNewFiles((prev) => ({
            ...prev,
            [key]: (prev[key] || []).filter((_, i) => i !== index),
        }));
    };

    const removeExistingFile = (key: string, urlToRemove: string) => {
        if (isLocked) return;
        const current = Array.isArray(answers[key]) ? (answers[key] as BriefFile[]) : [];
        setAnswer(
            key,
            current.filter((f) => f.url !== urlToRemove),
        );
    };

    const toggleStudioRef = (field: BriefField, refImg: BriefFile) => {
        if (isLocked) return;
        const current = Array.isArray(answers[field.key]) ? (answers[field.key] as BriefFile[]) : [];
        const exists = current.some((f) => f.url === refImg.url);
        if (exists) {
            setAnswer(
                field.key,
                current.filter((f) => f.url !== refImg.url),
            );
        } else {
            setAnswer(field.key, [
                ...current,
                { url: refImg.url, name: refImg.name || 'Referensi Studio', source: 'studio_ref' },
            ]);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (isLocked) return;
        setSubmitting(true);

        const formData = new FormData();

        fields.forEach((field) => {
            const val = answers[field.key];

            if (field.type === 'files') {
                const existing = Array.isArray(val) ? (val as BriefFile[]) : [];
                existing.forEach((f) => {
                    if (isStudioRefFile(f, field)) {
                        formData.append(`selected_refs[${field.key}][]`, f.url);
                    } else {
                        formData.append(`existing[${field.key}][]`, f.url);
                    }
                });
                (newFiles[field.key] || []).forEach((file) => {
                    formData.append(`files[${field.key}][]`, file);
                });
                return;
            }

            if (field.type === 'maps') {
                const mapVal = (val as BriefMapsValue) || {};
                if (mapVal.url) formData.append(`answers[${field.key}][url]`, String(mapVal.url));
                if (mapVal.lat !== undefined && mapVal.lat !== null && mapVal.lat !== '') {
                    formData.append(`answers[${field.key}][lat]`, String(mapVal.lat));
                }
                if (mapVal.lng !== undefined && mapVal.lng !== null && mapVal.lng !== '') {
                    formData.append(`answers[${field.key}][lng]`, String(mapVal.lng));
                }
                return;
            }

            if (field.type === 'multiselect') {
                const arr = Array.isArray(val) ? (val as string[]) : [];
                arr.forEach((item) => {
                    formData.append(`answers[${field.key}][]`, item);
                });
                return;
            }

            if (val !== undefined && val !== null && val !== '') {
                formData.append(`answers[${field.key}]`, String(val));
            }
        });

        router.post(submitUrl || route('brief.submit', token), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setNewFiles({});
            },
            onFinish: () => setSubmitting(false),
        });
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#edf3f3] via-[#f5f7f8] to-[#eef2f3] pb-16">
            <Head
                title={`${project.template_title || 'Formulir Informasi Klien'} — ${project.name}`}
            />

            {/* Sticky Top Progress Bar */}
            <div className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
                <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6">
                    <div className="flex min-w-0 items-center gap-2.5">
                        <img
                            src={studioInfo.logo_url}
                            alt={studioInfo.name}
                            className="h-6 w-auto shrink-0 object-contain"
                        />
                        <div className="min-w-0 border-l border-slate-200 pl-2.5">
                            <p className="truncate text-xs font-bold text-slate-900">
                                {project.name}
                            </p>
                            <p className="truncate text-[10.5px] text-slate-500">
                                {project.template_title || 'Formulir Informasi Klien'}
                            </p>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                        <div className="hidden w-28 overflow-hidden rounded-full bg-slate-200 sm:block">
                            <div
                                className="h-1.5 rounded-full bg-[#46797b] transition-all duration-300"
                                style={{ width: `${progressStats.percent}%` }}
                            />
                        </div>
                        <span className="rounded-full bg-[#46797b]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#2f5456] tabular-nums">
                            {progressStats.answered}/{progressStats.total} terisi
                        </span>
                    </div>
                </div>
            </div>

            <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
                {/* Architectural Studio Cover Header */}
                <div className="overflow-hidden rounded-3xl border border-[#d4e2e3] bg-white shadow-sm">
                    <div className="relative bg-gradient-to-br from-[#162426] via-[#28484a] to-[#46797b] px-6 py-7 text-white sm:px-9 sm:py-8">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#dcf2f2] backdrop-blur-xs">
                                <Sparkles className="size-3.5" />
                                {project.template_title || 'Formulir Informasi Klien'}
                            </span>
                            {project.package_name && (
                                <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white">
                                    {project.package_name}
                                </span>
                            )}
                        </div>

                        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                            {project.name}
                        </h1>
                        <p className="mt-1.5 text-xs text-[#cde4e4] sm:text-sm">
                            Dokumen Brief Klien · {studioInfo.name}
                        </p>
                    </div>

                    <div className="space-y-4 p-6 sm:px-9">
                        <p className="text-[13px] leading-relaxed text-slate-600">
                            Halo Bapak/Ibu <strong className="text-slate-900">{project.client_name}</strong>,
                            silakan lengkapi pertanyaan di bawah ini secara santai sesuai kebutuhan dan selera Anda.
                            Kolom bertanda <span className="font-bold text-rose-500">*</span> wajib diisi, sementara kolom lain boleh dikosongkan bila belum pasti.
                        </p>

                        {/* Section Quick Jump Chips */}
                        {sections.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="mr-1 text-[11px] font-semibold text-slate-400">
                                    Bagian:
                                </span>
                                {sections.map((sec, sIdx) => (
                                    <a
                                        key={sec.section}
                                        href={`#section-${sIdx + 1}`}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#46797b] hover:bg-[#46797b]/5 hover:text-[#2f5456]"
                                    >
                                        <span className="font-mono text-[10px] font-bold text-[#46797b]">
                                            {String(sIdx + 1).padStart(2, '0')}
                                        </span>
                                        <span>{sec.section}</span>
                                    </a>
                                ))}
                            </div>
                        )}

                        {submittedAt && (
                            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900">
                                <Lock className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                                <div>
                                    <p className="font-bold">
                                        Data sudah dikirim pada {submittedAt} &amp; terkunci aman.
                                    </p>
                                    <p className="mt-0.5 text-[11.5px] text-emerald-800/90">
                                        Anda tetap dapat melihat ringkasan jawaban di bawah ini. Jika ada perubahan, silakan hubungi tim {studioInfo.name} melalui WhatsApp.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {flashSuccess && (
                    <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-5 py-3.5 text-xs font-semibold text-emerald-800 shadow-2xs">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span>{flashSuccess}</span>
                    </div>
                )}

                {Object.keys(errors).length > 0 && (
                    <div className="mt-5 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-xs text-rose-800 shadow-2xs">
                        <p className="font-bold">Mohon lengkapi beberapa kolom wajib berikut:</p>
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                            {Object.values(errors).map((msg, i) => (
                                <li key={i}>{msg}</li>
                            ))}
                        </ul>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-6">
                    {sections.map((group, sectionIdx) => {
                        const sectionAnswered = group.fields.filter((f) =>
                            isFieldAnswered(f, answers[f.key], newFiles[f.key]),
                        ).length;

                        return (
                            <section
                                key={group.section}
                                id={`section-${sectionIdx + 1}`}
                                className="scroll-mt-20 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xs"
                            >
                                {/* Section Header */}
                                <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-4 sm:px-8">
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-[#46797b] font-mono text-xs font-bold text-white shadow-2xs">
                                            {String(sectionIdx + 1).padStart(2, '0')}
                                        </span>
                                        <div>
                                            <h2 className="text-sm font-bold tracking-tight text-slate-900 sm:text-[15px]">
                                                {group.section}
                                            </h2>
                                            <p className="text-[11px] text-slate-500">
                                                {group.fields.length} pertanyaan
                                            </p>
                                        </div>
                                    </div>
                                    <span
                                        className={cn(
                                            'rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums',
                                            sectionAnswered === group.fields.length
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-slate-200/70 text-slate-600',
                                        )}
                                    >
                                        {sectionAnswered}/{group.fields.length}
                                    </span>
                                </div>

                                {/* Questions List */}
                                <div className="divide-y divide-slate-100 px-6 sm:px-8">
                                    {group.fields.map((field, fieldIdx) => {
                                        const val = answers[field.key];
                                        const errMsg =
                                            errors[`answers.${field.key}`] ||
                                            errors[`answers.${field.key}.url`] ||
                                            errors[`files.${field.key}`];
                                        const options = field.options || [];
                                        const selectedMulti = Array.isArray(val)
                                            ? (val as string[])
                                            : [];

                                        return (
                                            <div
                                                key={field.key}
                                                className="flex flex-col gap-3 py-5 first:pt-6 last:pb-6"
                                            >
                                                {/* Question Label + Helper */}
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="space-y-1">
                                                        <label className="block text-[13.5px] font-semibold leading-snug text-slate-900">
                                                            <span className="mr-1.5 font-mono text-xs font-bold text-[#46797b]">
                                                                {fieldIdx + 1}.
                                                            </span>
                                                            {field.label}
                                                            {field.required && (
                                                                <span className="ml-1 text-rose-500">
                                                                    *
                                                                </span>
                                                            )}
                                                        </label>
                                                        {field.help && (
                                                            <p className="text-xs leading-relaxed text-slate-500">
                                                                {field.help}
                                                            </p>
                                                        )}
                                                    </div>

                                                    {field.type === 'multiselect' && (
                                                        <span className="shrink-0 rounded-full bg-[#46797b]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2f5456]">
                                                            {selectedMulti.length > 0
                                                                ? `${selectedMulti.length} dipilih`
                                                                : 'Boleh pilih >1'}
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Reference Images Gallery (uploaded by Architect/Owner) — Selectable for `files` fields, Preview for other types */}
                                                {field.reference_images &&
                                                    field.reference_images.length > 0 &&
                                                    (field.type === 'files' ? (
                                                        (() => {
                                                            const currentFiles = Array.isArray(val)
                                                                ? (val as BriefFile[])
                                                                : [];
                                                            const selectedRefUrls = new Set(
                                                                currentFiles
                                                                    .filter((f) => isStudioRefFile(f, field))
                                                                    .map((f) => f.url),
                                                            );
                                                            return (
                                                                <div className="rounded-2xl border border-[#dce8e8] bg-[#f7fbfb] p-3.5">
                                                                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                                                                        <p className="text-[11.5px] font-semibold text-[#2f5456]">
                                                                            Pilih dari Referensi Tim RIM{' '}
                                                                            <span className="font-normal text-slate-500">
                                                                                (klik gambar untuk memilih, boleh &gt;1)
                                                                            </span>
                                                                        </p>
                                                                        <span className="rounded-full bg-[#46797b]/12 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2f5456]">
                                                                            {selectedRefUrls.size > 0
                                                                                ? `${selectedRefUrls.size} referensi dipilih`
                                                                                : 'Opsional'}
                                                                        </span>
                                                                    </div>
                                                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                                                        {field.reference_images.map(
                                                                            (refImg, rIdx) => {
                                                                                const isPicked = selectedRefUrls.has(
                                                                                    refImg.url,
                                                                                );
                                                                                return (
                                                                                    <button
                                                                                        key={`${refImg.url}-${rIdx}`}
                                                                                        type="button"
                                                                                        disabled={isLocked}
                                                                                        onClick={() =>
                                                                                            toggleStudioRef(
                                                                                                field,
                                                                                                refImg,
                                                                                            )
                                                                                        }
                                                                                        className={cn(
                                                                                            'group relative overflow-hidden rounded-xl border bg-white text-left transition-all',
                                                                                            isPicked
                                                                                                ? 'border-[#46797b] ring-2 ring-[#46797b] shadow-sm'
                                                                                                : 'border-slate-200 hover:border-[#46797b]/60',
                                                                                        )}
                                                                                    >
                                                                                        <div className="relative overflow-hidden bg-slate-100">
                                                                                            <img
                                                                                                src={refImg.url}
                                                                                                alt={
                                                                                                    refImg.name ||
                                                                                                    'Referensi'
                                                                                                }
                                                                                                loading="lazy"
                                                                                                className="h-32 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                                            />
                                                                                            <span
                                                                                                className={cn(
                                                                                                    'absolute top-2 right-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm transition',
                                                                                                    isPicked
                                                                                                        ? 'bg-[#46797b] text-white'
                                                                                                        : 'bg-white/90 text-slate-600 ring-1 ring-slate-200',
                                                                                                )}
                                                                                            >
                                                                                                {isPicked ? (
                                                                                                    <>
                                                                                                        <Check className="size-3" />
                                                                                                        Dipilih
                                                                                                    </>
                                                                                                ) : (
                                                                                                    'Pilih'
                                                                                                )}
                                                                                            </span>
                                                                                            <span
                                                                                                role="button"
                                                                                                tabIndex={0}
                                                                                                title="Perbesar gambar referensi"
                                                                                                onClick={(e) => {
                                                                                                    e.stopPropagation();
                                                                                                    openLightbox(
                                                                                                        field.reference_images!.map(
                                                                                                            (img) => ({
                                                                                                                url: img.url,
                                                                                                                name: img.name,
                                                                                                                badge: 'Referensi Tim RIM',
                                                                                                            }),
                                                                                                        ),
                                                                                                        rIdx,
                                                                                                    );
                                                                                                }}
                                                                                                onKeyDown={(e) => {
                                                                                                    if (
                                                                                                        e.key === 'Enter' ||
                                                                                                        e.key === ' '
                                                                                                    ) {
                                                                                                        e.preventDefault();
                                                                                                        e.stopPropagation();
                                                                                                        openLightbox(
                                                                                                            field.reference_images!.map(
                                                                                                                (img) => ({
                                                                                                                    url: img.url,
                                                                                                                    name: img.name,
                                                                                                                    badge: 'Referensi Tim RIM',
                                                                                                                }),
                                                                                                            ),
                                                                                                            rIdx,
                                                                                                        );
                                                                                                    }
                                                                                                }}
                                                                                                className="absolute right-2 bottom-2 inline-flex size-6 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/80"
                                                                                            >
                                                                                                <ZoomIn className="size-3.5" />
                                                                                            </span>
                                                                                        </div>
                                                                                        {refImg.name && (
                                                                                            <p
                                                                                                className={cn(
                                                                                                    'truncate px-2.5 py-1.5 text-[11px] font-medium',
                                                                                                    isPicked
                                                                                                        ? 'bg-[#46797b]/5 text-[#24494B] font-semibold'
                                                                                                        : 'text-slate-600',
                                                                                                )}
                                                                                            >
                                                                                                {refImg.name}
                                                                                            </p>
                                                                                        )}
                                                                                    </button>
                                                                                );
                                                                            },
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })()
                                                    ) : (
                                                        <div className="rounded-2xl border border-[#dce8e8] bg-[#f7fbfb] p-3">
                                                            <p className="mb-2 text-[11px] font-semibold text-[#2f5456]">
                                                                Referensi Gambar (klik untuk perbesar)
                                                            </p>
                                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                                                {field.reference_images.map(
                                                                    (refImg, rIdx) => (
                                                                        <button
                                                                            key={`${refImg.url}-${rIdx}`}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                openLightbox(
                                                                                    field.reference_images!.map(
                                                                                        (img) => ({
                                                                                            url: img.url,
                                                                                            name: img.name,
                                                                                            badge: 'Referensi Studio',
                                                                                        }),
                                                                                    ),
                                                                                    rIdx,
                                                                                )
                                                                            }
                                                                            className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-2xs transition hover:border-[#46797b]"
                                                                        >
                                                                            <div className="relative overflow-hidden">
                                                                                <img
                                                                                    src={refImg.url}
                                                                                    alt={
                                                                                        refImg.name ||
                                                                                        'Referensi'
                                                                                    }
                                                                                    loading="lazy"
                                                                                    className="h-32 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                                />
                                                                                <span className="absolute right-2 bottom-2 inline-flex size-6 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
                                                                                    <ZoomIn className="size-3.5" />
                                                                                </span>
                                                                            </div>
                                                                            {refImg.name && (
                                                                                <p className="truncate px-2.5 py-1.5 text-[11px] font-medium text-slate-600">
                                                                                    {refImg.name}
                                                                                </p>
                                                                            )}
                                                                        </button>
                                                                    ),
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}

                                                {/* Text & URL */}
                                                {(field.type === 'text' ||
                                                    field.type === 'url') && (
                                                    <input
                                                        type={field.type === 'url' ? 'url' : 'text'}
                                                        required={field.required}
                                                        disabled={isLocked}
                                                        placeholder="Ketik jawaban Anda di sini..."
                                                        value={typeof val === 'string' ? val : ''}
                                                        onChange={(e) =>
                                                            setAnswer(field.key, e.target.value)
                                                        }
                                                        className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20 disabled:bg-slate-50 disabled:text-slate-600"
                                                    />
                                                )}

                                                {/* Number */}
                                                {field.type === 'number' && (
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="any"
                                                        required={field.required}
                                                        disabled={isLocked}
                                                        placeholder="Masukkan angka..."
                                                        value={
                                                            val !== undefined && val !== null
                                                                ? String(val)
                                                                : ''
                                                        }
                                                        onChange={(e) =>
                                                            setAnswer(field.key, e.target.value)
                                                        }
                                                        className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20 disabled:bg-slate-50 disabled:text-slate-600"
                                                    />
                                                )}

                                                {/* Textarea */}
                                                {field.type === 'textarea' && (
                                                    <textarea
                                                        rows={3}
                                                        required={field.required}
                                                        disabled={isLocked}
                                                        placeholder="Tuliskan penjelasan atau catatan Anda di sini..."
                                                        value={typeof val === 'string' ? val : ''}
                                                        onChange={(e) =>
                                                            setAnswer(field.key, e.target.value)
                                                        }
                                                        className="rounded-xl border border-slate-300 bg-white p-3.5 text-[13px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20 disabled:bg-slate-50 disabled:text-slate-600"
                                                    />
                                                )}

                                                {/* Single Select: Clean Radio Cards when <= 6 options, Dropdown when > 6 */}
                                                {field.type === 'select' &&
                                                    (options.length <= 6 ? (
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                            {options.map((opt) => {
                                                                const active = val === opt;
                                                                return (
                                                                    <button
                                                                        key={opt}
                                                                        type="button"
                                                                        disabled={isLocked}
                                                                        onClick={() =>
                                                                            setAnswer(
                                                                                field.key,
                                                                                opt,
                                                                            )
                                                                        }
                                                                        className={cn(
                                                                            'flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] font-medium transition-all',
                                                                            active
                                                                                ? 'border-[#46797b] bg-[#46797b]/8 text-[#1b3638] ring-1 ring-[#46797b]'
                                                                                : 'border-slate-200 bg-white text-slate-700 hover:border-[#46797b]/50 hover:bg-slate-50/70',
                                                                            isLocked &&
                                                                                'cursor-default opacity-90',
                                                                        )}
                                                                    >
                                                                        <span
                                                                            className={cn(
                                                                                'flex size-4 shrink-0 items-center justify-center rounded-full border transition',
                                                                                active
                                                                                    ? 'border-[#46797b] bg-[#46797b]'
                                                                                    : 'border-slate-300 bg-white',
                                                                            )}
                                                                        >
                                                                            {active && (
                                                                                <span className="size-1.5 rounded-full bg-white" />
                                                                            )}
                                                                        </span>
                                                                        <span className="leading-snug">
                                                                            {opt}
                                                                        </span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <select
                                                            required={field.required}
                                                            disabled={isLocked}
                                                            value={
                                                                typeof val === 'string' ? val : ''
                                                            }
                                                            onChange={(e) =>
                                                                setAnswer(field.key, e.target.value)
                                                            }
                                                            className="h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[13px] text-slate-900 focus:border-[#46797b] focus:outline-none focus:ring-2 focus:ring-[#46797b]/20 disabled:bg-slate-50"
                                                        >
                                                            <option value="">
                                                                -- Pilih salah satu --
                                                            </option>
                                                            {options.map((opt) => (
                                                                <option key={opt} value={opt}>
                                                                    {opt}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    ))}

                                                {/* Multiselect: Visual Cards for Design Style, Crisp Checkbox Cards Grid for all other multi-choices */}
                                                {field.type === 'multiselect' &&
                                                    (isDesignStyleField(field) ? (
                                                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                                            {options.map((opt) => {
                                                                const selected =
                                                                    selectedMulti.includes(opt);
                                                                const preview =
                                                                    getDesignStylePreview(
                                                                        opt,
                                                                        field.key === 'gaya_interior'
                                                                            ? 'interior'
                                                                            : project.building_type,
                                                                        field.option_images,
                                                                    );
                                                                return (
                                                                    <button
                                                                        key={opt}
                                                                        type="button"
                                                                        disabled={isLocked}
                                                                        onClick={() =>
                                                                            toggleMultiOption(
                                                                                field.key,
                                                                                opt,
                                                                            )
                                                                        }
                                                                        className={cn(
                                                                            'group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all',
                                                                            selected
                                                                                ? 'border-[#46797b] bg-[#46797b]/5 ring-2 ring-[#46797b]'
                                                                                : 'border-slate-200 bg-white hover:border-[#46797b]/50 hover:shadow-xs',
                                                                        )}
                                                                    >
                                                                        {preview ? (
                                                                            <div className="relative h-28 w-full overflow-hidden bg-slate-100">
                                                                                <img
                                                                                    src={
                                                                                        preview.image
                                                                                    }
                                                                                    alt={`Contoh gaya ${opt}`}
                                                                                    loading="lazy"
                                                                                    onError={(e) => {
                                                                                        if (
                                                                                            preview.fallbackImage &&
                                                                                            e.currentTarget.src !==
                                                                                                window.location.origin +
                                                                                                    preview.fallbackImage
                                                                                        ) {
                                                                                            e.currentTarget.src =
                                                                                                preview.fallbackImage;
                                                                                        }
                                                                                    }}
                                                                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                                                                />
                                                                                <span
                                                                                    role="button"
                                                                                    tabIndex={0}
                                                                                    title={`Perbesar contoh ${opt}`}
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        openLightbox(
                                                                                            [
                                                                                                {
                                                                                                    url: preview.image,
                                                                                                    name: opt,
                                                                                                    badge: 'Referensi Gaya Desain',
                                                                                                },
                                                                                            ],
                                                                                            0,
                                                                                        );
                                                                                    }}
                                                                                    onKeyDown={(e) => {
                                                                                        if (
                                                                                            e.key === 'Enter' ||
                                                                                            e.key === ' '
                                                                                        ) {
                                                                                            e.preventDefault();
                                                                                            e.stopPropagation();
                                                                                            openLightbox(
                                                                                                [
                                                                                                    {
                                                                                                        url: preview.image,
                                                                                                        name: opt,
                                                                                                        badge: 'Referensi Gaya Desain',
                                                                                                    },
                                                                                                ],
                                                                                                0,
                                                                                            );
                                                                                        }
                                                                                    }}
                                                                                    className="absolute top-2 left-2 inline-flex size-6 items-center justify-center rounded-full bg-black/55 text-white shadow-xs transition hover:bg-black/80"
                                                                                >
                                                                                    <ZoomIn className="size-3.5" />
                                                                                </span>
                                                                                {selected && (
                                                                                    <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-[#46797b] text-white shadow-sm">
                                                                                        <Check className="size-3.5 stroke-[3]" />
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        ) : (
                                                                            <div className="relative flex h-28 w-full items-center justify-center bg-slate-50 text-xs font-semibold text-slate-400">
                                                                                {opt}
                                                                                {selected && (
                                                                                    <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-[#46797b] text-white shadow-sm">
                                                                                        <Check className="size-3.5 stroke-[3]" />
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                        <div className="p-3">
                                                                            <p className="text-xs font-bold text-slate-900">
                                                                                {opt}
                                                                            </p>
                                                                            {preview && (
                                                                                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                                                                                    {
                                                                                        preview.subtitle
                                                                                    }
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                            {options.map((opt) => {
                                                                const selected =
                                                                    selectedMulti.includes(opt);
                                                                return (
                                                                    <button
                                                                        key={opt}
                                                                        type="button"
                                                                        disabled={isLocked}
                                                                        onClick={() =>
                                                                            toggleMultiOption(
                                                                                field.key,
                                                                                opt,
                                                                            )
                                                                        }
                                                                        className={cn(
                                                                            'flex items-center gap-3 rounded-xl border px-3.5 py-3 text-left text-[13px] font-medium transition-all',
                                                                            selected
                                                                                ? 'border-[#46797b] bg-[#46797b]/8 text-[#1b3638] ring-1 ring-[#46797b]'
                                                                                : 'border-slate-200 bg-white text-slate-700 hover:border-[#46797b]/50 hover:bg-slate-50/70',
                                                                            isLocked &&
                                                                                'cursor-default opacity-90',
                                                                        )}
                                                                    >
                                                                        <span
                                                                            className={cn(
                                                                                'flex size-4.5 shrink-0 items-center justify-center rounded-md border transition',
                                                                                selected
                                                                                    ? 'border-[#46797b] bg-[#46797b] text-white'
                                                                                    : 'border-slate-300 bg-white',
                                                                            )}
                                                                        >
                                                                            {selected && (
                                                                                <Check className="size-3 stroke-[3]" />
                                                                            )}
                                                                        </span>
                                                                        <span className="leading-snug">
                                                                            {opt}
                                                                        </span>
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    ))}

                                                {/* Compass */}
                                                {field.type === 'compass' && (
                                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                                        {compassOptions.map((dir) => {
                                                            const active = val === dir;
                                                            return (
                                                                <button
                                                                    key={dir}
                                                                    type="button"
                                                                    disabled={isLocked}
                                                                    onClick={() =>
                                                                        setAnswer(field.key, dir)
                                                                    }
                                                                    className={cn(
                                                                        'inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition',
                                                                        active
                                                                            ? 'border-[#46797b] bg-[#46797b] text-white shadow-2xs'
                                                                            : 'border-slate-200 bg-white text-slate-700 hover:border-[#46797b]/50 hover:bg-slate-50',
                                                                    )}
                                                                >
                                                                    <Compass className="size-3.5" />
                                                                    <span>{dir}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* Maps */}
                                                {field.type === 'maps' &&
                                                    (() => {
                                                        const mapVal =
                                                            (val as BriefMapsValue) || {};
                                                        const embedSrc = mapsEmbedUrl(mapVal);
                                                        const openHref = mapsOpenUrl(mapVal);

                                                        return (
                                                            <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
                                                                <div className="flex flex-col gap-2 sm:flex-row">
                                                                    <input
                                                                        type="text"
                                                                        disabled={isLocked}
                                                                        value={mapVal.url || ''}
                                                                        onChange={(e) =>
                                                                            setAnswer(field.key, {
                                                                                ...mapVal,
                                                                                url: e.target.value,
                                                                            })
                                                                        }
                                                                        placeholder="Tempel link Google Maps (cth: https://maps.google.com/?q=-6.917,107.619)"
                                                                        className="h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-[#46797b] focus:outline-none disabled:bg-slate-100"
                                                                    />
                                                                    {!isLocked && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                handleUseMyLocation(
                                                                                    field.key,
                                                                                )
                                                                            }
                                                                            disabled={
                                                                                locatingKey ===
                                                                                field.key
                                                                            }
                                                                            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#46797b] px-4 text-xs font-semibold text-white hover:bg-[#3a6668] disabled:opacity-50"
                                                                        >
                                                                            <LocateFixed className="size-3.5" />
                                                                            <span>
                                                                                {locatingKey ===
                                                                                field.key
                                                                                    ? 'Mencari GPS...'
                                                                                    : 'Gunakan Lokasi Saya'}
                                                                            </span>
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                {geoError && (
                                                                    <p className="text-[11px] text-rose-600">
                                                                        {geoError}
                                                                    </p>
                                                                )}

                                                                {(mapVal.lat || mapVal.lng) && (
                                                                    <div className="flex items-center justify-between text-[11px] text-slate-600">
                                                                        <span className="inline-flex items-center gap-1">
                                                                            <MapPin className="size-3 text-[#46797b]" />
                                                                            Koordinat: {mapVal.lat},{' '}
                                                                            {mapVal.lng}
                                                                        </span>
                                                                        {openHref && (
                                                                            <a
                                                                                href={openHref}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="inline-flex items-center gap-1 font-semibold text-[#46797b] hover:underline"
                                                                            >
                                                                                <span>
                                                                                    Buka Maps
                                                                                </span>
                                                                                <ExternalLink className="size-3" />
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {embedSrc && (
                                                                    <iframe
                                                                        title="Pratinjau Lokasi"
                                                                        src={embedSrc}
                                                                        className="h-48 w-full rounded-xl border border-slate-200"
                                                                        loading="lazy"
                                                                    />
                                                                )}
                                                            </div>
                                                        );
                                                    })()}

                                                {/* Files */}
                                                {field.type === 'files' &&
                                                    (() => {
                                                        const allFiles = Array.isArray(val)
                                                            ? (val as BriefFile[])
                                                            : [];
                                                        const existing = allFiles.filter(
                                                            (f) => !isStudioRefFile(f, field),
                                                        );
                                                        const hasStudioRefs =
                                                            Array.isArray(field.reference_images) &&
                                                            field.reference_images.length > 0;
                                                        const pending = newFiles[field.key] || [];

                                                        return (
                                                            <div className="flex flex-col gap-2.5">
                                                                {!isLocked && (
                                                                    <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center transition hover:border-[#46797b] hover:bg-[#46797b]/5">
                                                                        <div className="flex size-10 items-center justify-center rounded-full bg-[#46797b]/10 text-[#46797b]">
                                                                            <ImagePlus className="size-5" />
                                                                        </div>
                                                                        <span className="text-xs font-semibold text-slate-800">
                                                                            {hasStudioRefs
                                                                                ? 'Atau Upload Referensi Sendiri (Opsional)'
                                                                                : 'Klik untuk pilih Foto atau Dokumen PDF'}
                                                                        </span>
                                                                        <span className="text-[11px] text-slate-500">
                                                                            {hasStudioRefs
                                                                                ? 'Anda bisa pilih dari referensi di atas, upload sendiri, atau keduanya (maks. 10 MB/file)'
                                                                                : 'JPG, PNG, WebP, HEIC, atau PDF (maks. 10 MB per file)'}
                                                                        </span>
                                                                        <input
                                                                            type="file"
                                                                            multiple
                                                                            accept=".jpg,.jpeg,.png,.webp,.heic,.pdf"
                                                                            onChange={(e) =>
                                                                                handleFileSelect(
                                                                                    field.key,
                                                                                    e.target.files,
                                                                                )
                                                                            }
                                                                            className="hidden"
                                                                        />
                                                                    </label>
                                                                )}

                                                                {existing.length > 0 && (
                                                                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                                                        {existing.map((f) => {
                                                                            const imageFiles =
                                                                                existing.filter((item) =>
                                                                                    isImageUrl(item.url),
                                                                                );
                                                                            const isImg = isImageUrl(
                                                                                f.url,
                                                                            );
                                                                            const imgIdx =
                                                                                imageFiles.findIndex(
                                                                                    (item) =>
                                                                                        item.url ===
                                                                                        f.url,
                                                                                );

                                                                            return (
                                                                                <div
                                                                                    key={f.url}
                                                                                    className="relative flex items-center gap-2 rounded-xl border bg-white p-2 text-[11px]"
                                                                                >
                                                                                    {isImg ? (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                openLightbox(
                                                                                                    imageFiles.map(
                                                                                                        (item) => ({
                                                                                                            url: item.url,
                                                                                                            name: item.name,
                                                                                                            badge: 'Lampiran Anda',
                                                                                                        }),
                                                                                                    ),
                                                                                                    Math.max(
                                                                                                        0,
                                                                                                        imgIdx,
                                                                                                    ),
                                                                                                )
                                                                                            }
                                                                                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                                                                        >
                                                                                            <img
                                                                                                src={f.url}
                                                                                                alt={f.name}
                                                                                                className="size-10 shrink-0 rounded-lg object-cover"
                                                                                            />
                                                                                            <span className="flex-1 truncate font-medium text-slate-700 hover:underline">
                                                                                                {f.name}
                                                                                            </span>
                                                                                        </button>
                                                                                    ) : (
                                                                                        <>
                                                                                            <FileText className="size-5 shrink-0 text-slate-400" />
                                                                                            <a
                                                                                                href={f.url}
                                                                                                target="_blank"
                                                                                                rel="noreferrer"
                                                                                                className="flex-1 truncate font-medium text-slate-700 hover:underline"
                                                                                            >
                                                                                                {f.name}
                                                                                            </a>
                                                                                        </>
                                                                                    )}
                                                                                    {!isLocked && (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                removeExistingFile(
                                                                                                    field.key,
                                                                                                    f.url,
                                                                                                )
                                                                                            }
                                                                                            className="p-0.5 text-rose-500 hover:text-rose-700"
                                                                                            title="Hapus file"
                                                                                        >
                                                                                            <Trash2 className="size-3.5" />
                                                                                        </button>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}

                                                                {pending.length > 0 && (
                                                                    <div className="flex flex-col gap-1.5">
                                                                        {pending.map(
                                                                            (file, idx) => (
                                                                                <div
                                                                                    key={`${file.name}-${idx}`}
                                                                                    className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900"
                                                                                >
                                                                                    <span className="truncate font-medium">
                                                                                        Siap diunggah:{' '}
                                                                                        {file.name}
                                                                                    </span>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() =>
                                                                                            removeNewFile(
                                                                                                field.key,
                                                                                                idx,
                                                                                            )
                                                                                        }
                                                                                        className="ml-2 shrink-0 font-semibold text-rose-600 hover:underline"
                                                                                    >
                                                                                        Batal
                                                                                    </button>
                                                                                </div>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()}

                                                {errMsg && (
                                                    <p className="text-xs font-medium text-rose-600">
                                                        {errMsg}
                                                    </p>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>
                        );
                    })}

                    {/* Submit Footer */}
                    {!isLocked && (
                        <div className="flex flex-col items-center justify-between gap-3 rounded-3xl border border-[#d4e2e3] bg-white p-5 shadow-xs sm:flex-row sm:px-7">
                            <div className="text-center sm:text-left">
                                <p className="text-xs font-bold text-slate-900">
                                    Siap mengirimkan data ke tim {studioInfo.name}?
                                </p>
                                <p className="text-[11px] text-slate-500">
                                    Progres terisi: {progressStats.answered} dari{' '}
                                    {progressStats.total} pertanyaan ({progressStats.percent}%).
                                </p>
                            </div>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#46797b] px-7 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#3a6668] disabled:opacity-50 sm:w-auto"
                            >
                                <Send className="size-4" />
                                <span>
                                    {submitting
                                        ? 'Mengirim Data...'
                                        : 'Kirim Data ke Tim Arsitek'}
                                </span>
                            </button>
                        </div>
                    )}
                </form>
            </div>

            {lightbox && (
                <ImageLightbox
                    images={lightbox.images}
                    initialIndex={lightbox.index}
                    onClose={() => setLightbox(null)}
                />
            )}
        </div>
    );
}
