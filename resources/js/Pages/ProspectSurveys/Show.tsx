import * as React from 'react';
import { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpRight,
    Check,
    CheckCircle2,
    Compass,
    Copy,
    Edit3,
    ExternalLink,
    FileSpreadsheet,
    FileText,
    FolderPlus,
    HardHat,
    ImagePlus,
    MapPin,
    MessageCircle,
    Printer,
    RefreshCw,
    Save,
    Trash2,
    Unlock,
    X,
    ZoomIn,
} from 'lucide-react';
import { AppShell } from '@/Components/dashboard/app-shell';
import { ImageLightbox, type LightboxImage } from '@/Components/ImageLightbox';
import {
    type BriefField,
    type BriefFile,
    type BriefMapsValue,
    type BriefResponses,
    groupBriefFields,
    isImageUrl,
    isStudioRefFile,
    mapsOpenUrl,
} from '@/Components/client-brief/types';
import { prepareWebImage } from '@/lib/image-upload';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface ProspectSurveyDetail {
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
    print_url: string;
    quote_prefill_url: string;
    sent_at: string | null;
    submitted_at: string | null;
    notes: string | null;
    fields: BriefField[];
    responses: BriefResponses;
    compass_options: string[];
    fields_count: number;
    answered_count: number;
    converted_project_id: number | null;
    converted_project_name: string | null;
    converted_project_url: string | null;
}

interface Props extends PageProps {
    survey: ProspectSurveyDetail;
}

function formatWaPhone(phone?: string | null): string {
    if (!phone) return '';
    const digits = phone.replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) return `62${digits.slice(1)}`;
    if (digits.startsWith('62')) return digits;
    return `62${digits}`;
}

export default function ProspectSurveyShow({ survey, flash }: Props) {
    const [copied, setCopied] = useState(false);
    const [unlocking, setUnlocking] = useState(false);
    const [isEditingResponses, setIsEditingResponses] = useState(false);
    const [editInfoOpen, setEditInfoOpen] = useState(false);
    const [manualAnswers, setManualAnswers] = useState<BriefResponses>(() => ({
        ...(survey.responses || {}),
    }));
    const [manualNewFiles, setManualNewFiles] = useState<Record<string, File[]>>({});
    const [savingResponses, setSavingResponses] = useState(false);
    const [lightbox, setLightbox] = useState<{ images: LightboxImage[]; index: number } | null>(
        null,
    );

    const infoForm = useForm({
        client_name: survey.client_name,
        client_phone: survey.client_phone || '',
        project_title: survey.project_title,
        location: survey.location || '',
        survey_date: survey.survey_date || '',
        prospect_status: survey.prospect_status,
        notes: survey.notes || '',
    });

    const isFormLocked = survey.form_status === 'submitted' || Boolean(survey.submitted_at);
    const sections = groupBriefFields(survey.fields || []);

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(survey.public_url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore
        }
    };

    const handleSendWhatsApp = () => {
        router.post(route('prospect-surveys.send', survey.id), {}, { preserveScroll: true });
        const waNumber = formatWaPhone(survey.client_phone);
        const text = encodeURIComponent(
            !isFormLocked && survey.answered_count > 0
                ? `Halo Bapak/Ibu ${survey.client_name},\n\nKunci *Form Survey Awal* untuk *${survey.project_title}* sudah kami buka kembali.\nJawaban sebelumnya tetap tersimpan — Bapak/Ibu bisa langsung buka link yang sama untuk melengkapi data:\n${survey.public_url}\n\nTerima kasih!`
                : `Halo Bapak/Ibu ${survey.client_name},\n\nBerikut link *Form Survey Awal* untuk rencana *${survey.project_title}* bersama RIM Projects:\n${survey.public_url}\n\nMohon dapat dilengkapi sebelum/sesudah jadwal survey agar tim kami dapat menyiapkan rekomendasi terbaik. Terima kasih!`,
        );
        const url = waNumber
            ? `https://wa.me/${waNumber}?text=${text}`
            : `https://wa.me/?text=${text}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleUnlock = () => {
        if (
            !confirm(
                'Buka kunci form survey ini agar calon klien bisa mengedit/melengkapi kembali? Data lama TIDAK akan hilang.',
            )
        ) {
            return;
        }
        setUnlocking(true);
        router.post(
            route('prospect-surveys.unlock', survey.id),
            {},
            { preserveScroll: true, onFinish: () => setUnlocking(false) },
        );
    };

    const handleRegenerate = () => {
        if (!confirm('Buat ulang link form baru? Link lama tidak bisa dipakai lagi.')) return;
        router.post(route('prospect-surveys.regenerate', survey.id), {}, { preserveScroll: true });
    };

    const handleApplyTemplate = (tpl: 'rumah_hunian' | 'komersial' | 'interior') => {
        if (tpl === survey.building_type) return;
        if (!confirm('Ganti template pertanyaan survey? Struktur pertanyaan akan disesuaikan.')) return;
        router.post(
            route('prospect-surveys.apply-template', survey.id),
            { building_type: tpl },
            { preserveScroll: true },
        );
    };

    const handleConvertPlanning = () => {
        if (
            !confirm(
                `Jadikan prospek "${survey.client_name} — ${survey.project_title}" sebagai Proyek Perencanaan?\n\nSeluruh jawaban & foto hasil survey otomatis dipindahkan ke Tahap 1 Data Klien proyek baru.`,
            )
        ) {
            return;
        }
        router.post(route('prospect-surveys.convert-planning', survey.id));
    };

    const handleConvertField = () => {
        if (
            !confirm(
                `Jadikan prospek "${survey.client_name} — ${survey.project_title}" sebagai Proyek Lapangan (Pembangunan)?`,
            )
        ) {
            return;
        }
        router.post(route('prospect-surveys.convert-field', survey.id));
    };

    const handleQuickStatus = (nextStatus: ProspectSurveyDetail['prospect_status']) => {
        router.put(
            route('prospect-surveys.update', survey.id),
            {
                client_name: survey.client_name,
                client_phone: survey.client_phone || '',
                project_title: survey.project_title,
                location: survey.location || '',
                survey_date: survey.survey_date || '',
                prospect_status: nextStatus,
                notes: survey.notes || '',
            },
            { preserveScroll: true },
        );
    };

    const handleSaveInfo = (e: React.FormEvent) => {
        e.preventDefault();
        infoForm.put(route('prospect-surveys.update', survey.id), {
            preserveScroll: true,
            onSuccess: () => setEditInfoOpen(false),
        });
    };

    const handleManualFileSelect = async (key: string, fileList: FileList | null) => {
        if (!fileList) return;
        const prepared: File[] = [];
        for (const f of Array.from(fileList)) {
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
        setManualNewFiles((prev) => ({
            ...prev,
            [key]: [...(prev[key] || []), ...prepared],
        }));
    };

    const handleSaveManualResponses = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingResponses(true);
        const fd = new FormData();
        survey.fields.forEach((field) => {
            const val = manualAnswers[field.key];
            if (field.type === 'files') {
                const existing = Array.isArray(val) ? (val as BriefFile[]) : [];
                existing.forEach((f) => {
                    if (isStudioRefFile(f, field)) {
                        fd.append(`selected_refs[${field.key}][]`, f.url);
                    } else {
                        fd.append(`existing[${field.key}][]`, f.url);
                    }
                });
                (manualNewFiles[field.key] || []).forEach((file) =>
                    fd.append(`files[${field.key}][]`, file),
                );
                return;
            }
            if (field.type === 'maps') {
                const mv = (val as BriefMapsValue) || {};
                if (mv.url) fd.append(`answers[${field.key}][url]`, String(mv.url));
                if (mv.lat !== undefined && mv.lat !== null && mv.lat !== '') {
                    fd.append(`answers[${field.key}][lat]`, String(mv.lat));
                }
                if (mv.lng !== undefined && mv.lng !== null && mv.lng !== '') {
                    fd.append(`answers[${field.key}][lng]`, String(mv.lng));
                }
                return;
            }
            if (field.type === 'multiselect') {
                const arr = Array.isArray(val) ? (val as string[]) : [];
                arr.forEach((item) => fd.append(`answers[${field.key}][]`, item));
                return;
            }
            if (val !== undefined && val !== null && val !== '') {
                fd.append(`answers[${field.key}]`, String(val));
            }
        });

        router.post(route('prospect-surveys.responses', survey.id), fd, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setIsEditingResponses(false);
                setManualNewFiles({});
            },
            onFinish: () => setSavingResponses(false),
        });
    };

    return (
        <AppShell initialActive="prospect-surveys">
            <Head title={`Survey Prospek — ${survey.client_name}`} />

            <div className="mx-auto flex max-w-[1300px] flex-col gap-5">
                {/* Top Back + Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <Link
                            href={route('prospect-surveys.index')}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                        >
                            <ArrowLeft className="size-3.5" />
                            Kembali ke Daftar Survey Prospek
                        </Link>
                        <h1 className="mt-1.5 text-[24px] font-medium tracking-tight text-[#151A1C] sm:text-[26px]">
                            {survey.client_name} — {survey.project_title}
                        </h1>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span>WA: {survey.client_phone || '-'}</span>
                            {survey.location && (
                                <span className="inline-flex items-center gap-1">
                                    <MapPin className="size-3.5" />
                                    {survey.location}
                                </span>
                            )}
                            {survey.survey_date_formatted && (
                                <span>Jadwal Survey: {survey.survey_date_formatted}</span>
                            )}
                        </div>
                        {survey.notes && (
                            <p className="mt-2 rounded-lg bg-muted/40 px-3 py-1.5 text-xs text-foreground/90">
                                Catatan: {survey.notes}
                            </p>
                        )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <select
                            value={survey.prospect_status}
                            onChange={(e) =>
                                handleQuickStatus(
                                    e.target.value as ProspectSurveyDetail['prospect_status'],
                                )
                            }
                            className="h-9 rounded-full border border-slate-200/80 bg-white px-3.5 text-xs font-semibold text-[#151A1C] shadow-sm outline-none focus:border-[#46797B]"
                        >
                            <option value="survey">Status: Tahap Survey</option>
                            <option value="follow_up">Status: Follow Up / Penawaran</option>
                            <option value="converted_planning">Status: Deal Perencanaan</option>
                            <option value="converted_field">Status: Deal Pembangunan</option>
                            <option value="cancelled">Status: Tidak Lanjut / Arsip</option>
                        </select>
                        <button
                            type="button"
                            onClick={() => setEditInfoOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-[#151A1C] shadow-sm transition hover:bg-[#EAF2F3] hover:text-[#24494B]"
                        >
                            <Edit3 className="size-3.5" />
                            Edit Info
                        </button>
                    </div>
                </div>

                {flash?.success && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                        <CheckCircle2 className="size-4 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* 3-Way Conversion Action Card */}
                {survey.converted_project_url ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/80 px-5 py-4">
                        <div>
                            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                                Sudah Dikonversi Menjadi Proyek Aktif
                            </p>
                            <p className="mt-0.5 text-sm font-semibold text-emerald-950">
                                {survey.converted_project_name}
                            </p>
                            <p className="text-xs text-emerald-800/90">
                                Seluruh jawaban &amp; foto hasil survey sudah terhubung ke proyek tersebut.
                            </p>
                        </div>
                        <Link
                            href={survey.converted_project_url}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                            Buka Halaman Proyek
                            <ArrowUpRight className="size-4" />
                        </Link>
                    </div>
                ) : (
                    <div className="rounded-[22px] border border-[#46797B]/20 bg-gradient-to-r from-[#EAF2F3]/80 via-[#F5FAFA] to-white p-5 shadow-sm">
                        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                            <div className="min-w-0 max-w-xl">
                                <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#46797B]">
                                    Kelanjutan Setelah Survey (1 Klik)
                                </p>
                                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                    Jika calon klien sudah menentukan arahnya setelah survey, langsung teruskan ke Penawaran atau konversi jadi Proyek (seluruh jawaban &amp; foto survey ikut terbawa otomatis).
                                </p>
                            </div>
                            <div className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-3">
                                <Link
                                    href={survey.quote_prefill_url}
                                    className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300/80 bg-amber-50 px-4 text-xs font-semibold text-amber-900 shadow-sm transition hover:bg-amber-100"
                                >
                                    <FileSpreadsheet className="size-3.5 shrink-0" />
                                    <span>Buat Penawaran</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleConvertPlanning}
                                    className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#131C20] via-[#1B353C] to-[#46797B] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
                                >
                                    <FolderPlus className="size-3.5 shrink-0" />
                                    <span>Proyek Perencanaan</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConvertField}
                                    className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#46797B]/30 bg-[#EAF2F3] px-4 text-xs font-semibold text-[#24494B] shadow-sm transition hover:bg-[#DCE9EA]"
                                >
                                    <HardHat className="size-3.5 shrink-0" />
                                    <span>Proyek Lapangan</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Form Control Header Card */}
                <div className="rounded-[22px] border border-slate-200/70 bg-white p-5 shadow-sm">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-sm font-bold text-foreground">
                                    Form Survey Awal — {survey.building_type_label}
                                </h2>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                        survey.form_status === 'submitted'
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : survey.form_status === 'sent'
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-muted text-muted-foreground',
                                    )}
                                >
                                    {survey.form_status === 'submitted'
                                        ? 'Sudah Diisi (Terkunci)'
                                        : survey.form_status === 'sent'
                                          ? 'Link Terkirim'
                                          : 'Draft'}
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Terisi {survey.answered_count} dari {survey.fields_count} pertanyaan
                                {survey.submitted_at ? ` · Diperbarui ${survey.submitted_at}` : ''}
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {isFormLocked && (
                                <button
                                    type="button"
                                    disabled={unlocking}
                                    onClick={handleUnlock}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                                >
                                    <Unlock className="size-3.5" />
                                    {unlocking ? 'Membuka...' : 'Buka Kunci Form'}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    if (!isEditingResponses) {
                                        setManualAnswers({ ...(survey.responses || {}) });
                                        setManualNewFiles({});
                                    }
                                    setIsEditingResponses(!isEditingResponses);
                                }}
                                className={cn(
                                    'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors',
                                    isEditingResponses
                                        ? 'border-foreground bg-foreground text-background'
                                        : 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15',
                                )}
                            >
                                <Edit3 className="size-3.5" />
                                {isEditingResponses ? 'Tutup Input Manual' : 'Isi / Edit Manual'}
                            </button>
                            <button
                                type="button"
                                onClick={handleSendWhatsApp}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#46797b] px-3.5 text-xs font-semibold text-white hover:bg-[#3a6668]"
                            >
                                <MessageCircle className="size-3.5" />
                                Kirim WhatsApp
                            </button>
                        </div>
                    </div>

                    {/* 3-Column Utility Bar */}
                    <div className="mt-4 grid grid-cols-1 gap-3 border-t pt-4 lg:grid-cols-12">
                        <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3 lg:col-span-4">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Template Formulir Survey
                            </span>
                            <div className="grid grid-cols-3 gap-1 rounded-lg border bg-background p-1">
                                {(
                                    [
                                        { key: 'rumah_hunian', label: 'Rumah' },
                                        { key: 'komersial', label: 'Komersial' },
                                        { key: 'interior', label: 'Interior' },
                                    ] as const
                                ).map((tpl) => (
                                    <button
                                        key={tpl.key}
                                        type="button"
                                        onClick={() => handleApplyTemplate(tpl.key)}
                                        className={cn(
                                            'rounded-md px-2 py-1 text-[11px] font-semibold transition-colors',
                                            survey.building_type === tpl.key
                                                ? 'bg-primary text-primary-foreground'
                                                : 'text-muted-foreground hover:bg-muted',
                                        )}
                                    >
                                        {tpl.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3 lg:col-span-3">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Download PDF Survey
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                                <a
                                    href={`${survey.print_url}?mode=blank`}
                                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border bg-background px-2 text-[11px] font-semibold hover:bg-muted"
                                >
                                    <Printer className="size-3.5 text-primary" />
                                    PDF Blanko
                                </a>
                                <a
                                    href={`${survey.print_url}?mode=filled`}
                                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border bg-background px-2 text-[11px] font-semibold hover:bg-muted"
                                >
                                    <FileText className="size-3.5 text-primary" />
                                    PDF Terisi
                                </a>
                            </div>
                        </div>

                        <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3 lg:col-span-5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Link Form Online Calon Klien
                            </span>
                            <div className="flex items-center gap-1.5">
                                <input
                                    type="text"
                                    readOnly
                                    value={survey.public_url}
                                    onClick={(e) => e.currentTarget.select()}
                                    className="h-8 min-w-0 flex-1 rounded-lg border bg-background px-2.5 text-[11px]"
                                />
                                <button
                                    type="button"
                                    onClick={handleCopyLink}
                                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border bg-background px-2.5 text-[11px] font-semibold hover:bg-muted"
                                >
                                    {copied ? (
                                        <Check className="size-3.5 text-emerald-600" />
                                    ) : (
                                        <Copy className="size-3.5" />
                                    )}
                                    {copied ? 'Tersalin' : 'Salin'}
                                </button>
                                <a
                                    href={survey.public_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted"
                                    title="Buka pratinjau form"
                                >
                                    <ExternalLink className="size-3.5" />
                                </a>
                                <button
                                    type="button"
                                    onClick={handleRegenerate}
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted"
                                    title="Buat ulang link token"
                                >
                                    <RefreshCw className="size-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Manual Edit Mode OR Read-Only Results Display */}
                {isEditingResponses ? (
                    <form onSubmit={handleSaveManualResponses} className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
                            <p className="text-xs text-foreground">
                                <strong>Mode Input Manual Hasil Survey:</strong> Lengkapi hasil wawancara &amp; upload foto lahan, lalu klik Simpan.
                            </p>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsEditingResponses(false)}
                                    className="rounded-lg border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingResponses}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                                >
                                    <Save className="size-3.5" />
                                    {savingResponses ? 'Menyimpan...' : 'Simpan Jawaban'}
                                </button>
                            </div>
                        </div>

                        {sections.map((grp) => (
                            <div key={grp.section} className="rounded-2xl border bg-card p-5">
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-primary">
                                    {grp.section}
                                </h3>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {grp.fields.map((field) => {
                                        const val = manualAnswers[field.key];
                                        return (
                                            <div
                                                key={field.key}
                                                className={cn(
                                                    field.type === 'textarea' ||
                                                        field.type === 'files' ||
                                                        field.type === 'multiselect'
                                                        ? 'md:col-span-2'
                                                        : '',
                                                )}
                                            >
                                                <label className="mb-1 block text-xs font-semibold text-foreground">
                                                    {field.label}
                                                </label>
                                                {field.type === 'textarea' ? (
                                                    <textarea
                                                        rows={3}
                                                        value={String(val ?? '')}
                                                        onChange={(e) =>
                                                            setManualAnswers((prev) => ({
                                                                ...prev,
                                                                [field.key]: e.target.value,
                                                            }))
                                                        }
                                                        className="w-full rounded-lg border bg-background p-2.5 text-xs outline-none focus:border-primary"
                                                    />
                                                ) : field.type === 'select' || field.type === 'compass' ? (
                                                    <select
                                                        value={String(val ?? '')}
                                                        onChange={(e) =>
                                                            setManualAnswers((prev) => ({
                                                                ...prev,
                                                                [field.key]: e.target.value,
                                                            }))
                                                        }
                                                        className="h-9 w-full rounded-lg border bg-background px-2.5 text-xs outline-none focus:border-primary"
                                                    >
                                                        <option value="">-- Pilih --</option>
                                                        {(field.type === 'compass'
                                                            ? survey.compass_options
                                                            : field.options || []
                                                        ).map((opt) => (
                                                            <option key={opt} value={opt}>
                                                                {opt}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : field.type === 'multiselect' ? (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {(field.options || []).map((opt) => {
                                                            const arr = Array.isArray(val)
                                                                ? (val as string[])
                                                                : [];
                                                            const active = arr.includes(opt);
                                                            return (
                                                                <button
                                                                    key={opt}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setManualAnswers((prev) => ({
                                                                            ...prev,
                                                                            [field.key]: active
                                                                                ? arr.filter((x) => x !== opt)
                                                                                : [...arr, opt],
                                                                        }))
                                                                    }
                                                                    className={cn(
                                                                        'rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                                                                        active
                                                                            ? 'border-primary bg-primary text-primary-foreground'
                                                                            : 'bg-background text-muted-foreground hover:bg-muted',
                                                                    )}
                                                                >
                                                                    {opt}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                ) : field.type === 'maps' ? (
                                                    <input
                                                        type="url"
                                                        placeholder="Tempel link Google Maps (https://maps.google.com/...)"
                                                        value={(val as BriefMapsValue)?.url || ''}
                                                        onChange={(e) =>
                                                            setManualAnswers((prev) => ({
                                                                ...prev,
                                                                [field.key]: {
                                                                    ...((prev[field.key] as BriefMapsValue) || {}),
                                                                    url: e.target.value,
                                                                },
                                                            }))
                                                        }
                                                        className="h-9 w-full rounded-lg border bg-background px-3 text-xs outline-none focus:border-primary"
                                                    />
                                                ) : field.type === 'files' ? (
                                                    <div className="space-y-2.5">
                                                        {field.reference_images && field.reference_images.length > 0 && (
                                                            <div className="space-y-1.5">
                                                                <p className="text-[11px] font-semibold text-primary">
                                                                    Pilih dari Referensi Tim RIM (opsional):
                                                                </p>
                                                                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                                                                    {field.reference_images.map((ref) => {
                                                                        const currentFiles = Array.isArray(val) ? (val as BriefFile[]) : [];
                                                                        const isSelected = currentFiles.some((f) => f.url === ref.url);
                                                                        return (
                                                                            <button
                                                                                key={ref.url}
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    setManualAnswers((prev) => {
                                                                                        const list = Array.isArray(prev[field.key])
                                                                                            ? (prev[field.key] as BriefFile[])
                                                                                            : [];
                                                                                        const exists = list.some((x) => x.url === ref.url);
                                                                                        return {
                                                                                            ...prev,
                                                                                            [field.key]: exists
                                                                                                ? list.filter((x) => x.url !== ref.url)
                                                                                                : [
                                                                                                      ...list,
                                                                                                      {
                                                                                                          url: ref.url,
                                                                                                          name: ref.name || 'Referensi Studio',
                                                                                                          source: 'studio_ref',
                                                                                                      },
                                                                                                  ],
                                                                                        };
                                                                                    })
                                                                                }
                                                                                className={cn(
                                                                                    'relative overflow-hidden rounded-lg border text-left transition',
                                                                                    isSelected
                                                                                        ? 'border-primary ring-2 ring-primary/30'
                                                                                        : 'border-border hover:border-primary/50',
                                                                                )}
                                                                            >
                                                                                <div className="h-16 w-full bg-muted">
                                                                                    <img
                                                                                        src={ref.url}
                                                                                        alt={ref.name}
                                                                                        className="h-full w-full object-cover"
                                                                                    />
                                                                                </div>
                                                                                {isSelected && (
                                                                                    <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-primary text-white">
                                                                                        <Check className="size-2.5" />
                                                                                    </span>
                                                                                )}
                                                                                <p className="truncate px-1.5 py-1 text-[10px] font-medium">
                                                                                    {ref.name}
                                                                                </p>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}
                                                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-primary/50 bg-primary/5 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10">
                                                            <ImagePlus className="size-4" />
                                                            <span>Pilih Foto / PDF</span>
                                                            <input
                                                                type="file"
                                                                multiple
                                                                accept="image/*,.pdf"
                                                                className="hidden"
                                                                onChange={(e) =>
                                                                    handleManualFileSelect(
                                                                        field.key,
                                                                        e.target.files,
                                                                    )
                                                                }
                                                            />
                                                        </label>
                                                        <div className="flex flex-wrap gap-2">
                                                            {(Array.isArray(val) ? (val as BriefFile[]) : [])
                                                                .filter((f) => !isStudioRefFile(f, field))
                                                                .map((f) => (
                                                                    <span
                                                                        key={f.url}
                                                                        className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-[11px]"
                                                                    >
                                                                        {f.name}
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setManualAnswers((prev) => ({
                                                                                    ...prev,
                                                                                    [field.key]: (
                                                                                        (prev[field.key] as BriefFile[]) ||
                                                                                        []
                                                                                    ).filter((x) => x.url !== f.url),
                                                                                }))
                                                                            }
                                                                            className="text-rose-600"
                                                                        >
                                                                            <Trash2 className="size-3" />
                                                                        </button>
                                                                    </span>
                                                                ))}
                                                            {(manualNewFiles[field.key] || []).map((nf, i) => (
                                                                <span
                                                                    key={i}
                                                                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800"
                                                                >
                                                                    + {nf.name}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <input
                                                        type={field.type === 'number' ? 'number' : 'text'}
                                                        value={String(val ?? '')}
                                                        onChange={(e) =>
                                                            setManualAnswers((prev) => ({
                                                                ...prev,
                                                                [field.key]: e.target.value,
                                                            }))
                                                        }
                                                        className="h-9 w-full rounded-lg border bg-background px-3 text-xs outline-none focus:border-primary"
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </form>
                ) : (
                    <div className="space-y-4">
                        {sections.map((grp) => (
                            <div key={grp.section} className="rounded-2xl border bg-card p-5">
                                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-primary">
                                    {grp.section}
                                </h3>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    {grp.fields.map((field) => {
                                        const val = survey.responses?.[field.key];
                                        return (
                                            <div
                                                key={field.key}
                                                className={cn(
                                                    'rounded-xl border bg-muted/15 p-3',
                                                    field.type === 'files' || field.type === 'textarea'
                                                        ? 'md:col-span-2'
                                                        : '',
                                                )}
                                            >
                                                <p className="text-[11px] font-semibold text-muted-foreground">
                                                    {field.label}
                                                </p>
                                                <div className="mt-1 text-xs text-foreground">
                                                    {field.type === 'files' ? (
                                                        Array.isArray(val) && val.length > 0 ? (() => {
                                                            const allFiles = val as BriefFile[];
                                                            const selectedStudioRefs = allFiles.filter((f) => isStudioRefFile(f, field));
                                                            const clientUploads = allFiles.filter((f) => !isStudioRefFile(f, field));
                                                            const allImageFiles = allFiles
                                                                .filter((x) => isImageUrl(x.url))
                                                                .map((x) => ({ url: x.url, name: x.name }));
                                                            const renderGroup = (items: BriefFile[], badge: 'studio' | 'client') => (
                                                                <div className="flex flex-wrap gap-2">
                                                                    {items.map((f) =>
                                                                        isImageUrl(f.url) ? (
                                                                            <button
                                                                                key={f.url}
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    const targetIdx = allImageFiles.findIndex((img) => img.url === f.url);
                                                                                    setLightbox({
                                                                                        images: allImageFiles,
                                                                                        index: targetIdx >= 0 ? targetIdx : 0,
                                                                                    });
                                                                                }}
                                                                                className="group relative h-20 w-24 overflow-hidden rounded-lg border bg-background"
                                                                            >
                                                                                <img
                                                                                    src={f.url}
                                                                                    alt={f.name}
                                                                                    className="h-full w-full object-cover"
                                                                                />
                                                                                <span
                                                                                    className={cn(
                                                                                        'absolute left-1 top-1 rounded px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white',
                                                                                        badge === 'studio' ? 'bg-primary/90' : 'bg-emerald-700/90',
                                                                                    )}
                                                                                >
                                                                                    {badge === 'studio' ? 'Referensi RIM' : 'Upload Klien'}
                                                                                </span>
                                                                                <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
                                                                                    <ZoomIn className="size-4 text-white" />
                                                                                </span>
                                                                            </button>
                                                                        ) : (
                                                                            <a
                                                                                key={f.url}
                                                                                href={f.url}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="inline-flex items-center gap-1 rounded-md border bg-background px-2.5 py-1 text-[11px] font-medium text-primary hover:underline"
                                                                            >
                                                                                <FileText className="size-3.5" />
                                                                                {f.name}
                                                                            </a>
                                                                        ),
                                                                    )}
                                                                </div>
                                                            );

                                                            return (
                                                                <div className="mt-1.5 space-y-2.5">
                                                                    {selectedStudioRefs.length > 0 && (
                                                                        <div className="space-y-1">
                                                                            <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                                                                Dipilih dari Referensi Tim RIM ({selectedStudioRefs.length})
                                                                            </p>
                                                                            {renderGroup(selectedStudioRefs, 'studio')}
                                                                        </div>
                                                                    )}
                                                                    {clientUploads.length > 0 && (
                                                                        <div className="space-y-1">
                                                                            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                                                                Di-upload oleh Klien ({clientUploads.length})
                                                                            </p>
                                                                            {renderGroup(clientUploads, 'client')}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })() : (
                                                            <span className="text-muted-foreground/70">
                                                                Belum ada lampiran
                                                            </span>
                                                        )
                                                    ) : field.type === 'maps' ? (
                                                        mapsOpenUrl(val as BriefMapsValue) ? (
                                                            <a
                                                                href={mapsOpenUrl(val as BriefMapsValue)!}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                                                            >
                                                                <MapPin className="size-3.5" />
                                                                Buka Titik Google Maps
                                                            </a>
                                                        ) : (
                                                            <span className="text-muted-foreground/70">
                                                                Belum diisi
                                                            </span>
                                                        )
                                                    ) : field.type === 'multiselect' ? (
                                                        Array.isArray(val) && val.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {(val as string[]).map((v) => (
                                                                    <span
                                                                        key={v}
                                                                        className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary"
                                                                    >
                                                                        {v}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <span className="text-muted-foreground/70">
                                                                Belum diisi
                                                            </span>
                                                        )
                                                    ) : field.type === 'compass' ? (
                                                        val ? (
                                                            <span className="inline-flex items-center gap-1 font-semibold">
                                                                <Compass className="size-3.5 text-primary" />
                                                                {String(val)}
                                                            </span>
                                                        ) : (
                                                            <span className="text-muted-foreground/70">
                                                                Belum diisi
                                                            </span>
                                                        )
                                                    ) : val ? (
                                                        <p className="whitespace-pre-line font-medium">
                                                            {String(val)}
                                                        </p>
                                                    ) : (
                                                        <span className="text-muted-foreground/70">
                                                            Belum diisi
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Edit Info Modal */}
            {editInfoOpen && (
                <div
                    onClick={() => setEditInfoOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md overflow-hidden rounded-2xl border bg-card shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b px-5 py-3.5">
                            <h3 className="text-sm font-bold">Edit Info Calon Klien &amp; Survey</h3>
                            <button
                                type="button"
                                onClick={() => setEditInfoOpen(false)}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSaveInfo} className="space-y-3 px-5 py-4 text-xs">
                            <div>
                                <label className="mb-1 block font-semibold">Nama Calon Klien *</label>
                                <input
                                    type="text"
                                    required
                                    value={infoForm.data.client_name}
                                    onChange={(e) => infoForm.setData('client_name', e.target.value)}
                                    className="h-9 w-full rounded-lg border bg-background px-3 outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block font-semibold">No. WhatsApp</label>
                                <input
                                    type="text"
                                    value={infoForm.data.client_phone}
                                    onChange={(e) => infoForm.setData('client_phone', e.target.value)}
                                    className="h-9 w-full rounded-lg border bg-background px-3 outline-none"
                                />
                            </div>
                            <div>
                                <label className="mb-1 block font-semibold">Nama / Rencana Proyek *</label>
                                <input
                                    type="text"
                                    required
                                    value={infoForm.data.project_title}
                                    onChange={(e) => infoForm.setData('project_title', e.target.value)}
                                    className="h-9 w-full rounded-lg border bg-background px-3 outline-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="mb-1 block font-semibold">Lokasi</label>
                                    <input
                                        type="text"
                                        value={infoForm.data.location}
                                        onChange={(e) => infoForm.setData('location', e.target.value)}
                                        className="h-9 w-full rounded-lg border bg-background px-3 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-semibold">Tanggal Survey</label>
                                    <input
                                        type="date"
                                        value={infoForm.data.survey_date}
                                        onChange={(e) => infoForm.setData('survey_date', e.target.value)}
                                        className="h-9 w-full rounded-lg border bg-background px-3 outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="mb-1 block font-semibold">Catatan</label>
                                <textarea
                                    rows={2}
                                    value={infoForm.data.notes}
                                    onChange={(e) => infoForm.setData('notes', e.target.value)}
                                    className="w-full rounded-lg border bg-background p-2.5 outline-none"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t pt-3">
                                <button
                                    type="button"
                                    onClick={() => setEditInfoOpen(false)}
                                    className="h-9 rounded-lg border px-4 font-semibold hover:bg-muted"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={infoForm.processing}
                                    className="h-9 rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90"
                                >
                                    Simpan Perubahan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {lightbox && (
                <ImageLightbox
                    images={lightbox.images}
                    initialIndex={lightbox.index}
                    onClose={() => setLightbox(null)}
                />
            )}
        </AppShell>
    );
}
