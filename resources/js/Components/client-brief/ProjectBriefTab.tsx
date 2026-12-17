import * as React from 'react';
import { useState } from 'react';
import axios from 'axios';
import { router } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    CheckCircle2,
    Compass,
    Copy,
    Edit3,
    ExternalLink,
    FileText,
    ImagePlus,
    MapPin,
    MessageCircle,
    Plus,
    Printer,
    RefreshCw,
    Save,
    Settings2,
    Trash2,
    Unlock,
    X,
    ZoomIn,
} from 'lucide-react';
import { ImageLightbox, type LightboxImage } from '@/Components/ImageLightbox';
import {
    type BriefField,
    type BriefFieldType,
    type BriefFile,
    type BriefMapsValue,
    type BriefResponses,
    briefFieldTypeLabels,
    getDesignStylePreview,
    groupBriefFields,
    isDesignStyleField,
    isImageUrl,
    isStudioRefFile,
    mapsEmbedUrl,
    mapsOpenUrl,
} from '@/Components/client-brief/types';
import { cn } from '@/lib/utils';
import { prepareWebImage } from '@/lib/image-upload';

export interface ProjectBriefData {
    stage_key?: 'survey' | 'development' | string;
    stage_label?: string;
    stage_short_label?: string;
    stage_description?: string;
    status: 'draft' | 'sent' | 'submitted' | string;
    building_type?: 'rumah_hunian' | 'komersial' | 'interior';
    template_title?: string;
    public_url: string;
    print_url?: string;
    print_all_url?: string;
    compass_options?: string[];
    fields: BriefField[];
    responses: BriefResponses;
    sent_at?: string | null;
    submitted_at?: string | null;
    field_types: BriefFieldType[];
}

interface Props {
    projectId: number;
    projectName: string;
    clientName: string;
    clientPhone?: string | null;
    isOwnerOrLead: boolean;
    brief: ProjectBriefData;
    briefs?: ProjectBriefData[];
}

function formatWaPhone(raw?: string | null): string {
    if (!raw) return '';
    const digits = raw.replace(/\D/g, '');
    if (digits.startsWith('0')) return '62' + digits.slice(1);
    return digits;
}

function slugifyKey(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48);
}

export function ProjectBriefTab({
    projectId,
    projectName,
    clientName,
    clientPhone,
    isOwnerOrLead,
    brief: defaultBrief,
    briefs,
}: Props) {
    const stageList = briefs && briefs.length > 0 ? briefs : [defaultBrief];
    const [activeStageKey, setActiveStageKey] = useState<string>(
        defaultBrief.stage_key || 'survey'
    );
    const brief =
        stageList.find((b) => (b.stage_key || 'survey') === activeStageKey) ||
        defaultBrief;
    const currentStageKey = brief.stage_key || 'survey';

    const [copied, setCopied] = useState(false);
    const [lightbox, setLightbox] = useState<{
        images: LightboxImage[];
        index: number;
    } | null>(null);

    const openLightbox = (images: LightboxImage[], index = 0) => {
        if (images.length === 0) return;
        setLightbox({ images, index });
    };
    const [isBuilderOpen, setIsBuilderOpen] = useState(false);
    const [draftFields, setDraftFields] = useState<BriefField[]>(brief.fields);
    const [applyReferencesGlobally, setApplyReferencesGlobally] = useState(true);
    const [savingFields, setSavingFields] = useState(false);
    const [uploadingRefIdx, setUploadingRefIdx] = useState<number | null>(null);
    const [replacingRefKey, setReplacingRefKey] = useState<string | null>(null);
    const [uploadingOptionKey, setUploadingOptionKey] = useState<string | null>(null);

    // Manual response editor state (for Admin / Survey team interview entry)
    const [isEditingResponses, setIsEditingResponses] = useState(false);
    const [manualAnswers, setManualAnswers] = useState<BriefResponses>(() => ({
        ...(brief.responses || {}),
    }));
    const [manualNewFiles, setManualNewFiles] = useState<Record<string, File[]>>({});
    const [savingResponses, setSavingResponses] = useState(false);
    const [unlockingForm, setUnlockingForm] = useState(false);

    const isFormLocked = brief.status === 'submitted' || Boolean(brief.submitted_at);
    const hasAnyResponses = Object.values(brief.responses || {}).some((val) => {
        if (Array.isArray(val)) return val.length > 0;
        if (val && typeof val === 'object') {
            return Object.values(val as Record<string, unknown>).some(
                (v) => v !== null && v !== undefined && String(v).trim() !== ''
            );
        }
        return val !== null && val !== undefined && String(val).trim() !== '';
    });

    const handleSwitchStage = (stageKey: string) => {
        setActiveStageKey(stageKey);
        setIsBuilderOpen(false);
        setIsEditingResponses(false);
        setCopied(false);
    };

    const compassOptions = brief.compass_options || [
        'Utara',
        'Timur Laut',
        'Timur',
        'Tenggara',
        'Selatan',
        'Barat Daya',
        'Barat',
        'Barat Laut',
    ];

    const openManualEditor = () => {
        setManualAnswers({ ...(brief.responses || {}) });
        setManualNewFiles({});
        setIsEditingResponses(true);
    };

    const setManualAnswer = (key: string, value: unknown) => {
        setManualAnswers((prev) => ({ ...prev, [key]: value }));
    };

    const toggleManualMultiOption = (key: string, option: string) => {
        const current = Array.isArray(manualAnswers[key]) ? (manualAnswers[key] as string[]) : [];
        const next = current.includes(option)
            ? current.filter((o) => o !== option)
            : [...current, option];
        setManualAnswer(key, next);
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

    const toggleManualStudioRef = (field: BriefField, refImg: BriefFile) => {
        const current = Array.isArray(manualAnswers[field.key])
            ? (manualAnswers[field.key] as BriefFile[])
            : [];
        const exists = current.some((f) => f.url === refImg.url);
        setManualAnswer(
            field.key,
            exists
                ? current.filter((f) => f.url !== refImg.url)
                : [
                      ...current,
                      {
                          url: refImg.url,
                          name: refImg.name || 'Referensi Studio',
                          source: 'studio_ref',
                      },
                  ]
        );
    };

    const handleSaveManualResponses = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingResponses(true);

        const formData = new FormData();
        formData.append('stage_key', currentStageKey);
        brief.fields.forEach((field) => {
            const val = manualAnswers[field.key];

            if (field.type === 'files') {
                const existing = Array.isArray(val) ? (val as BriefFile[]) : [];
                existing.forEach((file) => {
                    if (isStudioRefFile(file, field)) {
                        formData.append(`selected_refs[${field.key}][]`, file.url);
                    } else {
                        formData.append(`existing[${field.key}][]`, file.url);
                    }
                });
                const added = manualNewFiles[field.key] || [];
                added.forEach((file) => {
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

        router.post(route('projects.brief.responses', projectId), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setIsEditingResponses(false);
                setManualNewFiles({});
            },
            onFinish: () => setSavingResponses(false),
        });
    };

    const sections = groupBriefFields(brief.fields);

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(brief.public_url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // fallback ignored
        }
    };

    const handleSendWhatsApp = () => {
        router.post(
            route('projects.brief.send', projectId),
            { stage_key: currentStageKey },
            { preserveScroll: true }
        );

        const waNumber = formatWaPhone(clientPhone);
        const stageTitle = brief.stage_label || 'Form Data Eksisting & Brief Desain';
        const messageText =
            !isFormLocked && hasAnyResponses
                ? `Halo Bapak/Ibu ${clientName},\n\nKunci *${stageTitle}* untuk proyek *${projectName}* di RIM Projects sudah kami buka kembali.\n\nJawaban sebelumnya tetap tersimpan — Bapak/Ibu bisa langsung membuka link yang sama untuk melengkapi atau mengubah data:\n${brief.public_url}\n\nTerima kasih!`
                : `Halo Bapak/Ibu ${clientName},\n\nBerikut link *${stageTitle}* untuk proyek *${projectName}* di RIM Projects:\n${brief.public_url}\n\nMohon dapat dilengkapi agar tim arsitek kami bisa segera melanjutkan proses perancangan. Terima kasih!`;
        const text = encodeURIComponent(messageText);
        const url = waNumber
            ? `https://wa.me/${waNumber}?text=${text}`
            : `https://wa.me/?text=${text}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleUnlockForm = () => {
        if (
            !confirm(
                'Buka kunci form ini agar klien bisa mengubah atau melengkapi jawabannya kembali?\n\nSemua jawaban & foto yang sudah diisi klien TIDAK akan hilang, dan klien tetap memakai link yang sama.'
            )
        ) {
            return;
        }
        setUnlockingForm(true);
        router.post(
            route('projects.brief.unlock', projectId),
            { stage_key: currentStageKey },
            {
                preserveScroll: true,
                onFinish: () => setUnlockingForm(false),
            }
        );
    };

    const handleRegenerateToken = () => {
        if (
            !confirm(
                'Buat link form baru? Link lama tidak akan bisa diakses lagi oleh klien.'
            )
        ) {
            return;
        }
        router.post(
            route('projects.brief.regenerate', projectId),
            { stage_key: currentStageKey },
            { preserveScroll: true }
        );
    };

    const openBuilder = () => {
        setDraftFields(
            brief.fields.map((f) => ({
                ...f,
                options: f.options ? [...f.options] : [],
                reference_images: f.reference_images ? f.reference_images.map((img) => ({ ...img })) : [],
                option_images: f.option_images ? { ...f.option_images } : {},
            }))
        );
        setIsBuilderOpen(true);
    };

    const uploadSingleStudioImage = async (rawFile: File): Promise<BriefFile | null> => {
        const { file: optimizedFile } = await prepareWebImage(rawFile, {
            maxWidth: 1400,
            maxHeight: 1400,
            maxBytes: 5 * 1024 * 1024,
            quality: 0.8,
        });
        const fd = new FormData();
        fd.append('image', optimizedFile);
        fd.append('stage_key', currentStageKey);
        const res = await axios.post<BriefFile>(
            route('projects.brief.reference-image', projectId),
            fd,
            { headers: { 'Content-Type': 'multipart/form-data' } }
        );
        return res.data?.url ? res.data : null;
    };

    const handleUploadReferenceImages = async (idx: number, fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        setUploadingRefIdx(idx);
        try {
            const uploaded: BriefFile[] = [];
            for (const rawFile of Array.from(fileList)) {
                const item = await uploadSingleStudioImage(rawFile);
                if (item) uploaded.push(item);
            }
            if (uploaded.length > 0) {
                setDraftFields((prev) =>
                    prev.map((item, i) =>
                        i === idx
                            ? {
                                  ...item,
                                  reference_images: [
                                      ...(item.reference_images || []),
                                      ...uploaded,
                                  ].slice(0, 12),
                              }
                            : item
                    )
                );
            }
        } catch {
            window.alert('Gagal mengunggah gambar referensi. Pastikan format JPG/PNG/WebP maksimal 5MB.');
        } finally {
            setUploadingRefIdx(null);
        }
    };

    const handleReplaceReferenceImage = async (
        fieldIdx: number,
        imgIdx: number,
        fileList: FileList | null
    ) => {
        const rawFile = fileList?.[0];
        if (!rawFile) return;
        const key = `${fieldIdx}:${imgIdx}`;
        setReplacingRefKey(key);
        try {
            const uploaded = await uploadSingleStudioImage(rawFile);
            if (uploaded) {
                setDraftFields((prev) =>
                    prev.map((item, i) => {
                        if (i !== fieldIdx) return item;
                        const nextRefs = [...(item.reference_images || [])];
                        const existingName = nextRefs[imgIdx]?.name;
                        nextRefs[imgIdx] = {
                            url: uploaded.url,
                            name: existingName || uploaded.name,
                        };
                        return { ...item, reference_images: nextRefs };
                    })
                );
            }
        } catch {
            window.alert('Gagal mengganti gambar referensi. Pastikan format JPG/PNG/WebP maksimal 5MB.');
        } finally {
            setReplacingRefKey(null);
        }
    };

    const updateReferenceImageName = (fieldIdx: number, imgIdx: number, name: string) => {
        setDraftFields((prev) =>
            prev.map((item, i) => {
                if (i !== fieldIdx) return item;
                const nextRefs = [...(item.reference_images || [])];
                if (nextRefs[imgIdx]) {
                    nextRefs[imgIdx] = { ...nextRefs[imgIdx], name };
                }
                return { ...item, reference_images: nextRefs };
            })
        );
    };

    const handleUploadOptionImage = async (
        fieldIdx: number,
        optionLabel: string,
        fileList: FileList | null
    ) => {
        const rawFile = fileList?.[0];
        if (!rawFile) return;
        const key = `${fieldIdx}:${optionLabel}`;
        setUploadingOptionKey(key);
        try {
            const uploaded = await uploadSingleStudioImage(rawFile);
            if (uploaded) {
                setDraftFields((prev) =>
                    prev.map((item, i) =>
                        i === fieldIdx
                            ? {
                                  ...item,
                                  option_images: {
                                      ...(item.option_images || {}),
                                      [optionLabel]: uploaded.url,
                                  },
                              }
                            : item
                    )
                );
            }
        } catch {
            window.alert('Gagal mengunggah foto gaya. Pastikan format JPG/PNG/WebP maksimal 5MB.');
        } finally {
            setUploadingOptionKey(null);
        }
    };

    const resetOptionImage = (fieldIdx: number, optionLabel: string) => {
        setDraftFields((prev) =>
            prev.map((item, i) => {
                if (i !== fieldIdx) return item;
                const nextMap = { ...(item.option_images || {}) };
                delete nextMap[optionLabel];
                return { ...item, option_images: nextMap };
            })
        );
    };

    const removeReferenceImage = (fieldIdx: number, imgIdx: number) => {
        setDraftFields((prev) =>
            prev.map((item, i) =>
                i === fieldIdx
                    ? {
                          ...item,
                          reference_images: (item.reference_images || []).filter(
                              (_, rIdx) => rIdx !== imgIdx
                          ),
                      }
                    : item
            )
        );
    };

    const updateDraftField = (index: number, patch: Partial<BriefField>) => {
        setDraftFields((prev) =>
            prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
        );
    };

    const moveDraftField = (index: number, dir: 'up' | 'down') => {
        const target = dir === 'up' ? index - 1 : index + 1;
        if (target < 0 || target >= draftFields.length) return;
        const copy = [...draftFields];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        setDraftFields(copy);
    };

    const removeDraftField = (index: number) => {
        setDraftFields((prev) => prev.filter((_, i) => i !== index));
    };

    const addCustomField = () => {
        const uniqueSuffix = Math.floor(100 + Math.random() * 900);
        setDraftFields((prev) => [
            ...prev,
            {
                key: `custom_${uniqueSuffix}`,
                section: 'Pertanyaan Tambahan',
                label: 'Pertanyaan Baru',
                type: 'text',
                required: false,
                options: [],
                help: '',
            },
        ]);
    };

    const handleSaveFields = (e: React.FormEvent) => {
        e.preventDefault();
        setSavingFields(true);

        const usedKeys = new Set<string>();
        const normalized = draftFields.map((f, idx) => {
            let k = slugifyKey(f.key || f.label) || `field_${idx + 1}`;
            while (usedKeys.has(k)) {
                k = `${k}_${idx + 1}`;
            }
            usedKeys.add(k);

            return {
                key: k,
                section: f.section.trim() || 'Umum',
                label: f.label.trim() || 'Pertanyaan',
                type: f.type,
                required: Boolean(f.required),
                options:
                    f.type === 'select' || f.type === 'multiselect'
                        ? (f.options || []).map((o) => o.trim()).filter(Boolean)
                        : [],
                help: f.help?.trim() || '',
                reference_images: (f.reference_images || []).map((img) => ({
                    url: img.url,
                    name: img.name,
                })),
                option_images: f.option_images || {},
            };
        });

        router.put(
            route('projects.brief.update', projectId),
            {
                stage_key: currentStageKey,
                fields: normalized,
                apply_references_globally: applyReferencesGlobally,
            },
            {
                preserveScroll: true,
                onSuccess: () => setIsBuilderOpen(false),
                onFinish: () => setSavingFields(false),
            }
        );
    };

    const handleApplyTemplate = (templateType: 'rumah_hunian' | 'komersial' | 'interior') => {
        const labels = {
            rumah_hunian: 'Rumah Hunian',
            komersial: 'Komersial',
            interior: 'Interior',
        };
        if (
            !confirm(
                `Ganti seluruh daftar pertanyaan form tahap ini ke template resmi "${labels[templateType]}"?`
            )
        ) {
            return;
        }
        router.post(
            route('projects.brief.apply-template', projectId),
            { stage_key: currentStageKey, building_type: templateType },
            { preserveScroll: true }
        );
    };

    const statusBadge =
        brief.status === 'submitted'
            ? {
                  label: 'Sudah Diisi Klien',
                  classes: 'bg-emerald-100 text-emerald-800 border-emerald-300',
              }
            : brief.status === 'sent'
            ? {
                  label: 'Menunggu Pengisian Klien',
                  classes: 'bg-amber-100 text-amber-800 border-amber-300',
              }
            : {
                  label: 'Draft (Belum Dikirim)',
                  classes: 'bg-slate-100 text-slate-700 border-slate-300',
              };

    return (
        <div className="flex flex-col gap-5">
            {/* Multi-Stage Stepper Bar (Survey & Brief Awal -> Pengembangan; DED & RAB use compiled summary) */}
            {stageList.length > 1 && (
                <div className="rounded-2xl border bg-card p-4 shadow-2xs">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <p className="text-xs font-bold text-foreground">
                                Formulir Klien per Tahapan Perencanaan
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                                Data <strong>Tahap 1 (Survey)</strong> dipakai langsung untuk tahap Konseptual, sedangkan <strong>DED &amp; RAB</strong> memakai rangkuman Form 1–2.
                            </p>
                        </div>
                        {brief.print_all_url && (
                            <a
                                href={`${brief.print_all_url}&download=1`}
                                className="inline-flex items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-[11px] font-semibold text-foreground hover:bg-muted"
                            >
                                <Printer className="size-3.5 text-primary" />
                                Download Rangkuman Lengkap (Tahap 1–2)
                            </a>
                        )}
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {stageList.map((st) => {
                            const sKey = st.stage_key || 'survey';
                            const isActive = sKey === currentStageKey;
                            const badgeCls =
                                st.status === 'submitted'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : st.status === 'sent'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-600';
                            const badgeText =
                                st.status === 'submitted'
                                    ? 'Sudah Diisi ✓'
                                    : st.status === 'sent'
                                      ? 'Terkirim'
                                      : 'Draft';

                            return (
                                <button
                                    key={sKey}
                                    type="button"
                                    onClick={() => handleSwitchStage(sKey)}
                                    className={cn(
                                        'flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition',
                                        isActive
                                            ? 'border-primary bg-primary/5 ring-1 ring-primary/30'
                                            : 'bg-background hover:bg-muted/40'
                                    )}
                                >
                                    <div className="flex w-full items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-foreground">
                                            {st.stage_short_label || st.stage_label || sKey}
                                        </span>
                                        <span
                                            className={cn(
                                                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                                badgeCls
                                            )}
                                        >
                                            {badgeText}
                                        </span>
                                    </div>
                                    {st.stage_description && (
                                        <p className="line-clamp-2 text-[11px] text-muted-foreground">
                                            {st.stage_description}
                                        </p>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Share & Custom Form Header Card — Clean 2-Row Layout */}
            <div className="rounded-2xl border bg-card p-5 shadow-2xs">
                {/* Row 1: Title, Status Badges, and Primary Actions */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-foreground">
                                {brief.stage_label || 'Data Eksisting & Brief Desain'}
                            </h3>
                            <span
                                className={cn(
                                    'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                                    statusBadge.classes
                                )}
                            >
                                {statusBadge.label}
                            </span>
                            {brief.template_title && (
                                <span className="rounded-full border border-[#46797b]/30 bg-[#46797b]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#46797b]">
                                    {brief.template_title.replace('Formulir Informasi Klien — ', '')}
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Kirim link form ke <strong>{clientName}</strong>, cetak blanko untuk survey lapangan, atau input hasil wawancara langsung di sini.
                        </p>
                        {(brief.sent_at || brief.submitted_at) && (
                            <div className="mt-1.5 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                                {brief.sent_at && <span>Dikirim: {brief.sent_at}</span>}
                                {brief.submitted_at && (
                                    <span className="font-semibold text-emerald-700">
                                        Terakhir diperbarui: {brief.submitted_at}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    {isOwnerOrLead && (
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                            {isFormLocked && (
                                <button
                                    type="button"
                                    disabled={unlockingForm}
                                    onClick={handleUnlockForm}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-50"
                                    title="Buka kunci agar klien bisa mengisi / melengkapi form ini kembali menggunakan link yang sama"
                                >
                                    <Unlock className="size-3.5" />
                                    <span>{unlockingForm ? 'Membuka...' : 'Buka Kunci Form'}</span>
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() =>
                                    isEditingResponses
                                        ? setIsEditingResponses(false)
                                        : openManualEditor()
                                }
                                className={cn(
                                    'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors',
                                    isEditingResponses
                                        ? 'border-foreground bg-foreground text-background'
                                        : 'border-[#46797b]/40 bg-[#46797b]/10 text-[#46797b] hover:bg-[#46797b]/15'
                                )}
                            >
                                <Edit3 className="size-3.5" />
                                <span>
                                    {isEditingResponses ? 'Tutup Input Manual' : 'Isi / Edit Manual'}
                                </span>
                            </button>
                            <button
                                type="button"
                                onClick={handleSendWhatsApp}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#46797b] px-3.5 text-xs font-semibold text-white hover:bg-[#3a6668]"
                            >
                                <MessageCircle className="size-3.5" />
                                <span>Kirim WhatsApp</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Row 2: Organized 3-Column Utility Bar */}
                <div className="mt-4 grid grid-cols-1 gap-3 border-t pt-4 lg:grid-cols-12">
                    {/* Col 1: Template Switcher & Customizer */}
                    {isOwnerOrLead && (
                        <div className="flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3 lg:col-span-5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    Template Formulir Resmi
                                </span>
                                <button
                                    type="button"
                                    onClick={openBuilder}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#46797b] hover:underline"
                                >
                                    <Settings2 className="size-3" />
                                    <span>Custom Pertanyaan</span>
                                </button>
                            </div>
                            <div className="grid grid-cols-3 gap-1 rounded-lg bg-background p-1 border">
                                {(
                                    [
                                        { key: 'rumah_hunian', label: 'Rumah Hunian' },
                                        { key: 'komersial', label: 'Komersial' },
                                        { key: 'interior', label: 'Interior' },
                                    ] as const
                                ).map((tpl) => {
                                    const active = (brief.building_type || 'rumah_hunian') === tpl.key;
                                    return (
                                        <button
                                            key={tpl.key}
                                            type="button"
                                            onClick={() => handleApplyTemplate(tpl.key)}
                                            className={cn(
                                                'rounded-md px-2 py-1 text-[11px] font-semibold transition-colors text-center truncate',
                                                active
                                                    ? 'bg-[#46797b] text-white shadow-2xs'
                                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                            )}
                                        >
                                            {tpl.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Col 2: PDF Survey Export */}
                    {brief.print_url && (
                        <div
                            className={cn(
                                'flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3',
                                isOwnerOrLead ? 'lg:col-span-3' : 'lg:col-span-5'
                            )}
                        >
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Download PDF Langsung
                            </span>
                            <div className="grid grid-cols-2 gap-1.5">
                                <a
                                    href={`${brief.print_url}${brief.print_url.includes('?') ? '&' : '?'}mode=blank&download=1`}
                                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border bg-background px-2 text-[11px] font-semibold text-foreground hover:bg-muted"
                                    title="Langsung unduh file PDF blanko kosong untuk wawancara survey lapangan"
                                >
                                    <Printer className="size-3.5 text-[#46797b] shrink-0" />
                                    <span className="truncate">PDF Blanko</span>
                                </a>
                                <a
                                    href={`${brief.print_url}${brief.print_url.includes('?') ? '&' : '?'}mode=filled&download=1`}
                                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border bg-background px-2 text-[11px] font-semibold text-foreground hover:bg-muted"
                                    title="Langsung unduh file PDF berisi jawaban klien / hasil survey"
                                >
                                    <FileText className="size-3.5 text-[#46797b] shrink-0" />
                                    <span className="truncate">PDF Terisi</span>
                                </a>
                            </div>
                        </div>
                    )}

                    {/* Col 3: Public Client Form Link */}
                    <div
                        className={cn(
                            'flex flex-col gap-1.5 rounded-xl border bg-muted/20 p-3',
                            isOwnerOrLead ? 'lg:col-span-4' : 'lg:col-span-7'
                        )}
                    >
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Link Form Online Klien
                        </span>
                        <div className="flex items-center gap-1.5">
                            <input
                                type="text"
                                readOnly
                                value={brief.public_url}
                                onClick={(e) => e.currentTarget.select()}
                                className="h-8 min-w-0 flex-1 rounded-lg border bg-background px-2.5 text-[11px] text-foreground focus:outline-none"
                            />
                            <button
                                type="button"
                                onClick={handleCopyLink}
                                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border bg-background px-2.5 text-[11px] font-semibold hover:bg-muted"
                                title="Salin link form"
                            >
                                {copied ? (
                                    <Check className="size-3.5 text-emerald-600" />
                                ) : (
                                    <Copy className="size-3.5" />
                                )}
                                <span className="hidden sm:inline">{copied ? 'Tersalin' : 'Salin'}</span>
                            </button>
                            <a
                                href={brief.public_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                                title="Buka pratinjau form klien"
                            >
                                <ExternalLink className="size-3.5" />
                            </a>
                            {isOwnerOrLead && (
                                <button
                                    type="button"
                                    onClick={handleRegenerateToken}
                                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                                    title="Buat ulang link token baru"
                                >
                                    <RefreshCw className="size-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Manual Admin / Survey Interview Entry Form */}
            {isEditingResponses ? (
                <form onSubmit={handleSaveManualResponses} className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#46797b]/30 bg-[#46797b]/5 px-4 py-3">
                        <p className="text-xs text-foreground">
                            <strong>Mode Input Manual Admin / Tim Survey:</strong> Isi atau lengkapi hasil wawancara survey lapangan, lalu simpan ke data proyek.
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
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#46797b] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#3a6668] disabled:opacity-50"
                            >
                                <Save className="size-3.5" />
                                <span>{savingResponses ? 'Menyimpan...' : 'Simpan Jawaban'}</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {sections.map((group) => (
                            <section
                                key={group.section}
                                className="rounded-2xl border bg-card p-5 flex flex-col gap-3.5"
                            >
                                <div className="flex items-center justify-between border-b pb-2.5">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#46797b]">
                                        {group.section}
                                    </h4>
                                    <span className="text-[11px] text-muted-foreground">
                                        {group.fields.length} item
                                    </span>
                                </div>

                                {group.fields.map((field) => {
                                    const val = manualAnswers[field.key];
                                    return (
                                        <div key={field.key} className="flex flex-col gap-1">
                                            <label className="text-xs font-semibold text-foreground">
                                                {field.label}
                                            </label>
                                            {field.help && (
                                                <p className="text-[11px] text-muted-foreground">
                                                    {field.help}
                                                </p>
                                            )}

                                            {field.type === 'textarea' && (
                                                <textarea
                                                    rows={3}
                                                    value={typeof val === 'string' ? val : ''}
                                                    onChange={(e) =>
                                                        setManualAnswer(field.key, e.target.value)
                                                    }
                                                    className="w-full rounded-lg border bg-background p-2.5 text-xs focus:border-[#46797b] focus:outline-none"
                                                />
                                            )}

                                            {(field.type === 'text' ||
                                                field.type === 'url' ||
                                                field.type === 'number') && (
                                                <input
                                                    type={field.type === 'number' ? 'number' : 'text'}
                                                    value={
                                                        val !== undefined && val !== null
                                                            ? String(val)
                                                            : ''
                                                    }
                                                    onChange={(e) =>
                                                        setManualAnswer(field.key, e.target.value)
                                                    }
                                                    className="h-9 w-full rounded-lg border bg-background px-3 text-xs focus:border-[#46797b] focus:outline-none"
                                                />
                                            )}

                                            {field.type === 'select' && (
                                                <select
                                                    value={typeof val === 'string' ? val : ''}
                                                    onChange={(e) =>
                                                        setManualAnswer(field.key, e.target.value)
                                                    }
                                                    className="h-9 w-full rounded-lg border bg-background px-3 text-xs focus:border-[#46797b] focus:outline-none"
                                                >
                                                    <option value="">-- Pilih --</option>
                                                    {(field.options || []).map((opt) => (
                                                        <option key={opt} value={opt}>
                                                            {opt}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}

                                            {field.type === 'compass' && (
                                                <select
                                                    value={typeof val === 'string' ? val : ''}
                                                    onChange={(e) =>
                                                        setManualAnswer(field.key, e.target.value)
                                                    }
                                                    className="h-9 w-full rounded-lg border bg-background px-3 text-xs focus:border-[#46797b] focus:outline-none"
                                                >
                                                    <option value="">-- Pilih Arah Mata Angin --</option>
                                                    {compassOptions.map((dir) => (
                                                        <option key={dir} value={dir}>
                                                            {dir}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}

                                            {field.type === 'multiselect' &&
                                                (isDesignStyleField(field) ? (
                                                    <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-3">
                                                        {(field.options || []).map((opt) => {
                                                            const checked =
                                                                Array.isArray(val) &&
                                                                (val as string[]).includes(opt);
                                                            const preview = getDesignStylePreview(
                                                                opt,
                                                                field.key === 'gaya_interior'
                                                                    ? 'interior'
                                                                    : brief.building_type,
                                                                field.option_images
                                                            );
                                                            return (
                                                                <button
                                                                    key={opt}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleManualMultiOption(
                                                                            field.key,
                                                                            opt
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        'group relative flex flex-col overflow-hidden rounded-lg border text-left transition-all',
                                                                        checked
                                                                            ? 'border-[#46797b] bg-[#46797b]/5 ring-1 ring-[#46797b]'
                                                                            : 'bg-background hover:border-[#46797b]/50'
                                                                    )}
                                                                >
                                                                    {preview ? (
                                                                        <div className="relative h-20 w-full overflow-hidden bg-muted">
                                                                            <img
                                                                                src={preview.image}
                                                                                alt={opt}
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
                                                                                className="h-full w-full object-cover"
                                                                            />
                                                                            {checked && (
                                                                                <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-[#46797b] text-white">
                                                                                    <Check className="size-3" />
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <div className="flex h-20 w-full items-center justify-center bg-muted/40 text-[10px] font-medium text-muted-foreground">
                                                                            Lainnya
                                                                        </div>
                                                                    )}
                                                                    <div className="p-2">
                                                                        <p className="text-[11px] font-bold text-foreground truncate">
                                                                            {opt}
                                                                        </p>
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                        {(field.options || []).map((opt) => {
                                                            const checked =
                                                                Array.isArray(val) &&
                                                                (val as string[]).includes(opt);
                                                            return (
                                                                <button
                                                                    key={opt}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        toggleManualMultiOption(
                                                                            field.key,
                                                                            opt
                                                                        )
                                                                    }
                                                                    className={cn(
                                                                        'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                                                                        checked
                                                                            ? 'border-[#46797b] bg-[#46797b] text-white'
                                                                            : 'bg-background text-muted-foreground hover:bg-muted'
                                                                    )}
                                                                >
                                                                    {opt}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                ))}

                                            {field.type === 'maps' && (() => {
                                                const mapVal = (val as BriefMapsValue) || {};
                                                return (
                                                    <input
                                                        type="text"
                                                        placeholder="Tempel link Google Maps atau koordinat (lat, lng)"
                                                        value={mapVal.url || ''}
                                                        onChange={(e) =>
                                                            setManualAnswer(field.key, {
                                                                ...mapVal,
                                                                url: e.target.value,
                                                            })
                                                        }
                                                        className="h-9 w-full rounded-lg border bg-background px-3 text-xs focus:border-[#46797b] focus:outline-none"
                                                    />
                                                );
                                            })()}

                                            {field.type === 'files' && (() => {
                                                const allManualFiles = Array.isArray(val)
                                                    ? (val as BriefFile[])
                                                    : [];
                                                const selectedRefUrls = new Set(
                                                    allManualFiles
                                                        .filter((f) => isStudioRefFile(f, field))
                                                        .map((f) => f.url)
                                                );
                                                const existingFiles = allManualFiles.filter(
                                                    (f) => !isStudioRefFile(f, field)
                                                );
                                                const addedFiles = manualNewFiles[field.key] || [];
                                                const studioRefs = field.reference_images || [];
                                                return (
                                                    <div className="flex flex-col gap-2.5">
                                                        {studioRefs.length > 0 && (
                                                            <div className="rounded-xl border border-[#dce8e8] bg-[#f7fbfb] p-2.5">
                                                                <p className="mb-2 text-[11px] font-semibold text-[#2f5456]">
                                                                    Pilih dari Referensi Tim RIM ({selectedRefUrls.size} dipilih)
                                                                </p>
                                                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                                                    {studioRefs.map((refImg, rIdx) => {
                                                                        const picked = selectedRefUrls.has(refImg.url);
                                                                        return (
                                                                            <button
                                                                                key={`${refImg.url}-${rIdx}`}
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    toggleManualStudioRef(field, refImg)
                                                                                }
                                                                                className={cn(
                                                                                    'relative overflow-hidden rounded-lg border bg-white text-left transition',
                                                                                    picked
                                                                                        ? 'border-[#46797b] ring-2 ring-[#46797b]'
                                                                                        : 'border-slate-200 hover:border-[#46797b]/50'
                                                                                )}
                                                                            >
                                                                                <img
                                                                                    src={refImg.url}
                                                                                    alt={refImg.name || 'Referensi'}
                                                                                    className="h-20 w-full object-cover"
                                                                                />
                                                                                {picked && (
                                                                                    <span className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-[#46797b] text-white">
                                                                                        <Check className="size-3" />
                                                                                    </span>
                                                                                )}
                                                                                <p className="truncate px-2 py-1 text-[10.5px] font-medium text-foreground">
                                                                                    {refImg.name || 'Referensi Studio'}
                                                                                </p>
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <label className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted">
                                                            <ImagePlus className="size-3.5 text-[#46797b]" />
                                                            <span>
                                                                {studioRefs.length > 0
                                                                    ? 'Atau Unggah Foto / Dokumen Klien'
                                                                    : 'Unggah Foto / Dokumen'}
                                                            </span>
                                                            <input
                                                                type="file"
                                                                multiple
                                                                accept="image/*,.pdf"
                                                                onChange={(e) =>
                                                                    handleManualFileSelect(
                                                                        field.key,
                                                                        e.target.files
                                                                    )
                                                                }
                                                                className="hidden"
                                                            />
                                                        </label>
                                                        {(existingFiles.length > 0 ||
                                                            addedFiles.length > 0) && (
                                                            <div className="flex flex-wrap gap-1.5 text-[11px]">
                                                                {existingFiles.map((f, idx) => (
                                                                    <span
                                                                        key={idx}
                                                                        className="inline-flex items-center gap-1 rounded-md border bg-muted/40 px-2 py-0.5"
                                                                    >
                                                                        <span className="max-w-[140px] truncate">
                                                                            {f.name}
                                                                        </span>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setManualAnswer(
                                                                                    field.key,
                                                                                    allManualFiles.filter(
                                                                                        (ef) =>
                                                                                            ef.url !==
                                                                                            f.url
                                                                                    )
                                                                                )
                                                                            }
                                                                            className="text-rose-600 hover:text-rose-800"
                                                                        >
                                                                            <X className="size-3" />
                                                                        </button>
                                                                    </span>
                                                                ))}
                                                                {addedFiles.map((f, idx) => (
                                                                    <span
                                                                        key={`new-${idx}`}
                                                                        className="inline-flex items-center gap-1 rounded-md border border-[#46797b]/40 bg-[#46797b]/10 px-2 py-0.5 text-[#46797b]"
                                                                    >
                                                                        <span className="max-w-[140px] truncate">
                                                                            {f.name}
                                                                        </span>
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    );
                                })}
                            </section>
                        ))}
                    </div>

                    <div className="flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setIsEditingResponses(false)}
                            className="rounded-lg border bg-background px-4 py-2 text-xs font-semibold hover:bg-muted"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={savingResponses}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#46797b] px-5 py-2 text-xs font-semibold text-white hover:bg-[#3a6668] disabled:opacity-50"
                        >
                            <Save className="size-3.5" />
                            <span>{savingResponses ? 'Menyimpan...' : 'Simpan Semua Jawaban'}</span>
                        </button>
                    </div>
                </form>
            ) : (
            /* Client Responses Grouped by Section — Clear Question vs Client Answer vs Studio Reference */
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {sections.map((group, groupIdx) => (
                    <section
                        key={group.section}
                        className="flex flex-col overflow-hidden rounded-2xl border bg-card shadow-2xs"
                    >
                        <div className="flex items-center justify-between border-b bg-muted/30 px-5 py-3.5">
                            <div className="flex items-center gap-2.5">
                                <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#46797b] font-mono text-[11px] font-bold text-white">
                                    {String(groupIdx + 1).padStart(2, '0')}
                                </span>
                                <h4 className="text-xs font-bold uppercase tracking-wider text-foreground">
                                    {group.section}
                                </h4>
                            </div>
                            <span className="rounded-full bg-background px-2 py-0.5 text-[10.5px] font-semibold text-muted-foreground border">
                                {group.fields.length} pertanyaan
                            </span>
                        </div>

                        <div className="flex flex-col gap-3 p-4">
                            {group.fields.map((field, fieldIdx) => {
                                const val = brief.responses?.[field.key];
                                const hasRefImages =
                                    Array.isArray(field.reference_images) &&
                                    field.reference_images.length > 0;
                                const isAnswered =
                                    field.type === 'files'
                                        ? Array.isArray(val) && val.length > 0
                                        : field.type === 'multiselect'
                                          ? Array.isArray(val) && val.length > 0
                                          : field.type === 'maps'
                                            ? Boolean(
                                                  val &&
                                                      ((val as BriefMapsValue).url ||
                                                          (val as BriefMapsValue).lat),
                                              )
                                            : val !== undefined &&
                                              val !== null &&
                                              String(val).trim() !== '';

                                return (
                                    <div
                                        key={field.key}
                                        className="rounded-xl border border-border/80 bg-background/60 p-3.5"
                                    >
                                        {/* 1. PERTANYAAN */}
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="text-xs font-semibold leading-snug text-muted-foreground">
                                                <span className="mr-1.5 font-mono text-[11px] font-bold text-[#46797b]">
                                                    {fieldIdx + 1}.
                                                </span>
                                                {field.label}
                                            </p>
                                            <span
                                                className={cn(
                                                    'shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide',
                                                    isAnswered
                                                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                        : 'bg-slate-100 text-slate-500',
                                                )}
                                            >
                                                {isAnswered ? 'Terjawab' : 'Kosong'}
                                            </span>
                                        </div>

                                        {/* 2. JAWABAN KLIEN / OWNER */}
                                        <div
                                            className={cn(
                                                'mt-2.5 rounded-lg border-l-[3px] px-3 py-2.5',
                                                isAnswered
                                                    ? 'border-l-[#46797b] bg-[#46797b]/[0.04]'
                                                    : 'border-l-slate-200 bg-muted/30',
                                            )}
                                        >
                                            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#2f5456]">
                                                {field.type === 'files'
                                                    ? (() => {
                                                          const list = Array.isArray(val) ? (val as BriefFile[]) : [];
                                                          const refCnt = list.filter((f) => isStudioRefFile(f, field)).length;
                                                          const upCnt = list.length - refCnt;
                                                          if (refCnt > 0 && upCnt > 0) {
                                                              return `Pilihan Klien (${refCnt} Referensi RIM · ${upCnt} Upload Klien)`;
                                                          }
                                                          if (refCnt > 0) {
                                                              return `Dipilih dari Referensi RIM (${refCnt} gambar)`;
                                                          }
                                                          return `Lampiran dari Klien / Owner${upCnt > 0 ? ` (${upCnt} file)` : ''}`;
                                                      })()
                                                    : 'Jawaban Klien'}
                                            </p>

                                            {field.type === 'maps' ? (() => {
                                                const mapVal = val as BriefMapsValue | undefined;
                                                const embed = mapsEmbedUrl(mapVal);
                                                const openHref = mapsOpenUrl(mapVal);

                                                if (!mapVal || (!mapVal.url && !mapVal.lat)) {
                                                    return (
                                                        <span className="text-xs italic text-muted-foreground">
                                                            Belum diisi klien
                                                        </span>
                                                    );
                                                }

                                                return (
                                                    <div className="flex flex-col gap-2">
                                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                                            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                                                                <MapPin className="size-3.5 text-[#46797b]" />
                                                                {mapVal.lat && mapVal.lng
                                                                    ? `${mapVal.lat}, ${mapVal.lng}`
                                                                    : 'Link Google Maps tersedia'}
                                                            </span>
                                                            {openHref && (
                                                                <a
                                                                    href={openHref}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="inline-flex items-center gap-1 font-semibold text-[#46797b] hover:underline"
                                                                >
                                                                    <span>Buka Maps</span>
                                                                    <ExternalLink className="size-3" />
                                                                </a>
                                                            )}
                                                        </div>
                                                        {embed && (
                                                            <iframe
                                                                title={`Peta ${field.label}`}
                                                                src={embed}
                                                                className="h-44 w-full rounded-lg border"
                                                                loading="lazy"
                                                            />
                                                        )}
                                                    </div>
                                                );
                                            })() : field.type === 'compass' ? (
                                                val ? (
                                                    <span className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-[#46797b]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#2f5456]">
                                                        <Compass className="size-3.5" />
                                                        <span>Menghadap {String(val)}</span>
                                                    </span>
                                                ) : (
                                                    <span className="text-xs italic text-muted-foreground">
                                                        Belum diisi klien
                                                    </span>
                                                )
                                            ) : field.type === 'multiselect' ? (
                                                Array.isArray(val) && val.length > 0 ? (
                                                    isDesignStyleField(field) ? (
                                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                                            {(val as string[]).map((item) => {
                                                                const preview =
                                                                    getDesignStylePreview(
                                                                        item,
                                                                        field.key === 'gaya_interior'
                                                                            ? 'interior'
                                                                            : brief.building_type,
                                                                        field.option_images
                                                                    );
                                                                const styleImages = (
                                                                    val as string[]
                                                                )
                                                                    .map((s) => {
                                                                        const p =
                                                                            getDesignStylePreview(
                                                                                s,
                                                                                field.key === 'gaya_interior'
                                                                                    ? 'interior'
                                                                                    : brief.building_type,
                                                                                field.option_images
                                                                            );
                                                                        return p
                                                                            ? {
                                                                                  url: p.image,
                                                                                  name: s,
                                                                                  badge: 'Pilihan Gaya Klien',
                                                                              }
                                                                            : null;
                                                                    })
                                                                    .filter(
                                                                        (
                                                                            x
                                                                        ): x is NonNullable<
                                                                            typeof x
                                                                        > => x !== null
                                                                    );
                                                                const styleIdx =
                                                                    styleImages.findIndex(
                                                                        (x) => x.name === item
                                                                    );

                                                                return preview ? (
                                                                    <button
                                                                        key={item}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            openLightbox(
                                                                                styleImages,
                                                                                Math.max(
                                                                                    0,
                                                                                    styleIdx
                                                                                )
                                                                            )
                                                                        }
                                                                        className="group flex items-center gap-2 overflow-hidden rounded-lg border border-[#46797b]/30 bg-white pr-2.5 text-left transition hover:border-[#46797b]"
                                                                    >
                                                                        <img
                                                                            src={preview.image}
                                                                            alt={item}
                                                                            loading="lazy"
                                                                            decoding="async"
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
                                                                            className="h-10 w-12 shrink-0 object-cover transition-transform group-hover:scale-105"
                                                                        />
                                                                        <span className="truncate py-1.5 pl-1 text-[11px] font-semibold text-foreground group-hover:text-[#46797b]">
                                                                            {item}
                                                                        </span>
                                                                    </button>
                                                                ) : (
                                                                    <div
                                                                        key={item}
                                                                        className="flex items-center gap-2 overflow-hidden rounded-lg border border-[#46797b]/30 bg-white px-2.5"
                                                                    >
                                                                        <span className="truncate py-1.5 text-[11px] font-semibold text-foreground">
                                                                            {item}
                                                                        </span>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    ) : (
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {(val as string[]).map((item) => (
                                                                <span
                                                                    key={item}
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-[#46797b]/25 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#1b3638]"
                                                                >
                                                                    <Check className="size-3 text-[#46797b]" />
                                                                    {item}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    )
                                                ) : (
                                                    <span className="text-xs italic text-muted-foreground">
                                                        Belum diisi klien
                                                    </span>
                                                )
                                            ) : field.type === 'files' ? (
                                                Array.isArray(val) && val.length > 0 ? (
                                                    (() => {
                                                        const files = val as BriefFile[];
                                                        const selectedStudioRefs = files.filter((f) =>
                                                            isStudioRefFile(f, field)
                                                        );
                                                        const clientUploads = files.filter(
                                                            (f) => !isStudioRefFile(f, field)
                                                        );
                                                        const orderedFiles = [
                                                            ...selectedStudioRefs,
                                                            ...clientUploads,
                                                        ];
                                                        const imageFiles = orderedFiles.filter((item) =>
                                                            isImageUrl(item.url)
                                                        );

                                                        const renderFileCard = (
                                                            f: BriefFile,
                                                            sourceKind: 'studio_ref' | 'client_upload'
                                                        ) => {
                                                            const isImg = isImageUrl(f.url);
                                                            const imgIdx = imageFiles.findIndex(
                                                                (item) => item.url === f.url
                                                            );
                                                            const isStudio = sourceKind === 'studio_ref';

                                                            if (isImg) {
                                                                return (
                                                                    <button
                                                                        key={`${sourceKind}-${f.url}`}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            openLightbox(
                                                                                imageFiles.map((item) => ({
                                                                                    url: item.url,
                                                                                    name: item.name,
                                                                                    badge: isStudioRefFile(
                                                                                        item,
                                                                                        field
                                                                                    )
                                                                                        ? 'Dipilih dari Referensi RIM'
                                                                                        : 'Di-upload Klien',
                                                                                })),
                                                                                Math.max(0, imgIdx)
                                                                            )
                                                                        }
                                                                        className={cn(
                                                                            'group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition',
                                                                            isStudio
                                                                                ? 'border-[#46797b]/40 hover:border-[#46797b]'
                                                                                : 'border-emerald-200 hover:border-emerald-500'
                                                                        )}
                                                                    >
                                                                        <div className="relative overflow-hidden">
                                                                            <img
                                                                                src={f.url}
                                                                                alt={f.name}
                                                                                loading="lazy"
                                                                                decoding="async"
                                                                                className="h-24 w-full object-cover transition-transform group-hover:scale-105"
                                                                            />
                                                                            <span
                                                                                className={cn(
                                                                                    'absolute top-1.5 left-1.5 rounded-full px-2 py-0.5 text-[9.5px] font-bold shadow-sm',
                                                                                    isStudio
                                                                                        ? 'bg-[#162328]/85 text-white'
                                                                                        : 'bg-emerald-600/90 text-white'
                                                                                )}
                                                                            >
                                                                                {isStudio
                                                                                    ? 'Referensi RIM'
                                                                                    : 'Upload Klien'}
                                                                            </span>
                                                                            <span className="absolute right-1.5 bottom-1.5 inline-flex size-6 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
                                                                                <ZoomIn className="size-3.5" />
                                                                            </span>
                                                                        </div>
                                                                        <span className="truncate px-2 py-1.5 text-[10.5px] font-medium text-foreground group-hover:underline">
                                                                            {f.name}
                                                                        </span>
                                                                    </button>
                                                                );
                                                            }

                                                            return (
                                                                <a
                                                                    key={`${sourceKind}-${f.url}`}
                                                                    href={f.url}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    className="group flex flex-col overflow-hidden rounded-xl border border-emerald-200 bg-white transition hover:border-emerald-500"
                                                                >
                                                                    <div className="flex h-24 w-full items-center justify-center bg-slate-50">
                                                                        <FileText className="size-7 text-slate-400" />
                                                                    </div>
                                                                    <span className="truncate px-2 py-1.5 text-[10.5px] font-medium text-foreground group-hover:underline">
                                                                        {f.name}
                                                                    </span>
                                                                </a>
                                                            );
                                                        };

                                                        return (
                                                            <div className="flex flex-col gap-3">
                                                                {selectedStudioRefs.length > 0 && (
                                                                    <div>
                                                                        <p className="mb-1.5 text-[10.5px] font-semibold text-[#24494B]">
                                                                            Dipilih dari Referensi Tim RIM ({selectedStudioRefs.length})
                                                                        </p>
                                                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                                                            {selectedStudioRefs.map((f) =>
                                                                                renderFileCard(f, 'studio_ref')
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                                {clientUploads.length > 0 && (
                                                                    <div>
                                                                        {selectedStudioRefs.length > 0 && (
                                                                            <p className="mb-1.5 text-[10.5px] font-semibold text-emerald-700">
                                                                                Di-upload oleh Klien ({clientUploads.length})
                                                                            </p>
                                                                        )}
                                                                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                                                                            {clientUploads.map((f) =>
                                                                                renderFileCard(f, 'client_upload')
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })()
                                                ) : (
                                                    <span className="text-xs italic text-muted-foreground">
                                                        Belum ada pilihan referensi atau lampiran dari klien
                                                    </span>
                                                )
                                            ) : val !== undefined &&
                                              val !== null &&
                                              String(val).trim() !== '' ? (
                                                <p className="whitespace-pre-line text-[13px] font-semibold leading-relaxed text-foreground">
                                                    {String(val)}
                                                </p>
                                            ) : (
                                                <span className="text-xs italic text-muted-foreground">
                                                    Belum diisi klien
                                                </span>
                                            )}
                                        </div>

                                        {/* 3. REFERENSI GAMBAR DARI TIM RIM (Untuk files yg sudah dijawab, dilipat agar fokus ke pilihan klien) */}
                                        {hasRefImages &&
                                            (field.type === 'files' && isAnswered ? (
                                                <details className="mt-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px]">
                                                    <summary className="cursor-pointer font-semibold text-slate-500 hover:text-[#24494B]">
                                                        Lihat semua opsi referensi yang disediakan Tim RIM ({field.reference_images!.length} gambar)
                                                    </summary>
                                                    <div className="mt-2 flex flex-wrap gap-2">
                                                        {field.reference_images!.map((refImg, rIdx) => (
                                                            <button
                                                                key={`${refImg.url}-${rIdx}`}
                                                                type="button"
                                                                onClick={() =>
                                                                    openLightbox(
                                                                        field.reference_images!.map(
                                                                            (img) => ({
                                                                                url: img.url,
                                                                                name: img.name,
                                                                                badge: 'Referensi Tim RIM',
                                                                            })
                                                                        ),
                                                                        rIdx
                                                                    )
                                                                }
                                                                className="group relative overflow-hidden rounded-lg border border-slate-200 bg-white transition hover:border-[#46797b]"
                                                                title={`Referensi Tim RIM: ${refImg.name}`}
                                                            >
                                                                <img
                                                                    src={refImg.url}
                                                                    alt={refImg.name || 'Referensi'}
                                                                    loading="lazy"
                                                                    decoding="async"
                                                                    className="h-14 w-20 object-cover transition-transform group-hover:scale-105"
                                                                />
                                                            </button>
                                                        ))}
                                                    </div>
                                                </details>
                                            ) : (
                                                <div className="mt-2.5 rounded-lg border border-dashed border-amber-200 bg-amber-50/40 px-3 py-2">
                                                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                                                        Contoh / Referensi dari Tim RIM (
                                                        {field.reference_images!.length} gambar)
                                                    </p>
                                                    <div className="flex flex-wrap gap-2">
                                                        {field.reference_images!.map((refImg, rIdx) => (
                                                            <button
                                                                key={`${refImg.url}-${rIdx}`}
                                                                type="button"
                                                                onClick={() =>
                                                                    openLightbox(
                                                                        field.reference_images!.map(
                                                                            (img) => ({
                                                                                url: img.url,
                                                                                name: img.name,
                                                                                badge: 'Referensi Tim RIM',
                                                                            })
                                                                        ),
                                                                        rIdx
                                                                    )
                                                                }
                                                                className="group relative overflow-hidden rounded-lg border border-amber-200 bg-white transition hover:border-amber-500"
                                                                title={`Referensi Tim RIM: ${refImg.name}`}
                                                            >
                                                                <img
                                                                    src={refImg.url}
                                                                    alt={refImg.name || 'Referensi'}
                                                                    loading="lazy"
                                                                    decoding="async"
                                                                    className="h-14 w-20 object-cover transition-transform group-hover:scale-105"
                                                                />
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                ))}
            </div>
            )}

            {/* MODAL CUSTOM FORM BUILDER */}
            {isBuilderOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                    <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border bg-card shadow-2xl">
                        <div className="flex items-start justify-between border-b p-5">
                            <div>
                                <h3 className="text-base font-bold text-foreground">
                                    Atur Pertanyaan Form Data Eksisting Klien
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    Tambahkan, ubah, atau susun pertanyaan sesuai kebutuhan proyek ini sebelum dikirim ke klien.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsBuilderOpen(false)}
                                className="rounded-lg p-1 text-muted-foreground hover:bg-muted"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        <form
                            onSubmit={handleSaveFields}
                            className="flex flex-1 flex-col overflow-hidden"
                        >
                            <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
                                {draftFields.map((field, idx) => (
                                    <div
                                        key={`${field.key}-${idx}`}
                                        className="rounded-xl border bg-background p-3.5 flex flex-col gap-2.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                Pertanyaan #{idx + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    disabled={idx === 0}
                                                    onClick={() => moveDraftField(idx, 'up')}
                                                    className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                                                    title="Naik"
                                                >
                                                    <ArrowUp className="size-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={idx === draftFields.length - 1}
                                                    onClick={() => moveDraftField(idx, 'down')}
                                                    className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30"
                                                    title="Turun"
                                                >
                                                    <ArrowDown className="size-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => removeDraftField(idx)}
                                                    className="rounded p-1 text-muted-foreground hover:bg-rose-50 hover:text-rose-600"
                                                    title="Hapus pertanyaan"
                                                >
                                                    <Trash2 className="size-3.5" />
                                                </button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                                            <div className="sm:col-span-2">
                                                <label className="text-[11px] font-semibold text-foreground">
                                                    Label Pertanyaan
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={field.label}
                                                    onChange={(e) =>
                                                        updateDraftField(idx, { label: e.target.value })
                                                    }
                                                    className="mt-1 h-8 w-full rounded-lg border bg-background px-2.5 text-xs focus:border-foreground focus:outline-none"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-[11px] font-semibold text-foreground">
                                                    Bagian / Section
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={field.section}
                                                    onChange={(e) =>
                                                        updateDraftField(idx, { section: e.target.value })
                                                    }
                                                    className="mt-1 h-8 w-full rounded-lg border bg-background px-2.5 text-xs focus:border-foreground focus:outline-none"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 items-end">
                                            <div>
                                                <label className="text-[11px] font-semibold text-foreground">
                                                    Tipe Input
                                                </label>
                                                <select
                                                    value={field.type}
                                                    onChange={(e) =>
                                                        updateDraftField(idx, {
                                                            type: e.target.value as BriefFieldType,
                                                        })
                                                    }
                                                    className="mt-1 h-8 w-full rounded-lg border bg-background px-2 text-xs focus:border-foreground focus:outline-none"
                                                >
                                                    {brief.field_types.map((t) => (
                                                        <option key={t} value={t}>
                                                            {briefFieldTypeLabels[t] || t}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="text-[11px] font-semibold text-foreground">
                                                    Catatan Bantuan (Opsional)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={field.help || ''}
                                                    onChange={(e) =>
                                                        updateDraftField(idx, { help: e.target.value })
                                                    }
                                                    placeholder="Contoh: Isi dalam m²"
                                                    className="mt-1 h-8 w-full rounded-lg border bg-background px-2.5 text-xs focus:border-foreground focus:outline-none"
                                                />
                                            </div>

                                            <label className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-muted/20 px-3 text-xs font-medium">
                                                <input
                                                    type="checkbox"
                                                    checked={field.required}
                                                    onChange={(e) =>
                                                        updateDraftField(idx, {
                                                            required: e.target.checked,
                                                        })
                                                    }
                                                    className="rounded border-gray-300 text-[#46797b] focus:ring-[#46797b]"
                                                />
                                                <span>Wajib diisi klien</span>
                                            </label>
                                        </div>

                                        {(field.type === 'select' || field.type === 'multiselect') && (
                                            <div className="flex flex-col gap-2.5">
                                                <div>
                                                    <label className="text-[11px] font-semibold text-foreground">
                                                        Pilihan Jawaban (pisahkan dengan koma)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={(field.options || []).join(', ')}
                                                        onChange={(e) =>
                                                            updateDraftField(idx, {
                                                                options: e.target.value
                                                                    .split(',')
                                                                    .map((s) => s.trim()),
                                                            })
                                                        }
                                                        placeholder="Pilihan 1, Pilihan 2, Pilihan 3"
                                                        className="mt-1 h-8 w-full rounded-lg border bg-background px-2.5 text-xs focus:border-foreground focus:outline-none"
                                                    />
                                                </div>

                                                {/* Visual Style Cards Photo Manager (View, Replace, or Upload photo per option) */}
                                                {isDesignStyleField(field) &&
                                                    (field.options || []).filter(Boolean).length > 0 && (
                                                        <div className="rounded-xl border border-[#46797b]/25 bg-[#f5fafa] p-3">
                                                            <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                                                                <span className="text-[11px] font-semibold text-[#24494B]">
                                                                    Foto Kartu Pilihan Gaya (tampil otomatis ke klien — bisa diganti per gaya)
                                                                </span>
                                                                <span className="text-[10px] text-slate-400">
                                                                    Tambah opsi baru di kolom atas untuk menambah kartu
                                                                </span>
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                                                                {(field.options || [])
                                                                    .map((o) => o.trim())
                                                                    .filter(Boolean)
                                                                    .map((opt) => {
                                                                        const preview = getDesignStylePreview(
                                                                            opt,
                                                                            field.key === 'gaya_interior'
                                                                                ? 'interior'
                                                                                : brief.building_type,
                                                                            field.option_images
                                                                        );
                                                                        const hasCustom = Boolean(
                                                                            field.option_images?.[opt]
                                                                        );
                                                                        const optKey = `${idx}:${opt}`;
                                                                        return (
                                                                            <div
                                                                                key={opt}
                                                                                className="flex flex-col overflow-hidden rounded-lg border border-slate-200/80 bg-white"
                                                                            >
                                                                                <div className="relative h-20 w-full bg-slate-100">
                                                                                    {preview ? (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                openLightbox(
                                                                                                    [
                                                                                                        {
                                                                                                            url: preview.image,
                                                                                                            name: opt,
                                                                                                            badge: hasCustom
                                                                                                                ? 'Foto Custom Studio'
                                                                                                                : 'Foto Default Gaya',
                                                                                                        },
                                                                                                    ],
                                                                                                    0
                                                                                                )
                                                                                            }
                                                                                            className="block h-full w-full"
                                                                                            title="Klik untuk perbesar"
                                                                                        >
                                                                                            <img
                                                                                                src={preview.image}
                                                                                                alt={opt}
                                                                                                className="h-full w-full object-cover"
                                                                                            />
                                                                                        </button>
                                                                                    ) : (
                                                                                        <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                                                                                            Belum ada foto
                                                                                        </div>
                                                                                    )}
                                                                                    {hasCustom && (
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                resetOptionImage(idx, opt)
                                                                                            }
                                                                                            title="Kembalikan ke foto default"
                                                                                            className="absolute top-1 right-1 rounded-full bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold text-white hover:bg-rose-600"
                                                                                        >
                                                                                            Reset
                                                                                        </button>
                                                                                    )}
                                                                                </div>
                                                                                <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                                                                                    <span className="truncate text-[10.5px] font-semibold text-[#151A1C]">
                                                                                        {opt}
                                                                                    </span>
                                                                                    <label className="shrink-0 cursor-pointer rounded-md border border-slate-200 bg-[#F6F8F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#24494B] hover:bg-[#EAF2F3]">
                                                                                        {uploadingOptionKey === optKey
                                                                                            ? '...'
                                                                                            : preview
                                                                                              ? 'Ganti'
                                                                                              : '+ Foto'}
                                                                                        <input
                                                                                            type="file"
                                                                                            accept="image/jpeg,image/png,image/webp"
                                                                                            disabled={
                                                                                                uploadingOptionKey ===
                                                                                                optKey
                                                                                            }
                                                                                            onChange={(e) => {
                                                                                                handleUploadOptionImage(
                                                                                                    idx,
                                                                                                    opt,
                                                                                                    e.target.files
                                                                                                );
                                                                                                e.target.value = '';
                                                                                            }}
                                                                                            className="hidden"
                                                                                        />
                                                                                    </label>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                            </div>
                                                        </div>
                                                    )}
                                            </div>
                                        )}

                                        {/* Upload Gambar Referensi Pertanyaan (tampil ke klien & owner — bisa diganti, rename, atau tambah) */}
                                        <div className="rounded-xl border border-dashed border-slate-300/80 bg-[#F8FAFB] p-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <span className="text-[11px] font-semibold text-[#151A1C]">
                                                        Gambar Referensi Pertanyaan{' '}
                                                        {field.reference_images &&
                                                        field.reference_images.length > 0
                                                            ? `(${field.reference_images.length}/12)`
                                                            : ''}
                                                    </span>
                                                    <p className="text-[10px] text-slate-400">
                                                        {field.type === 'files'
                                                            ? 'Klien bisa langsung memilih dari gambar di sini, upload sendiri, atau keduanya'
                                                            : 'Tampil sebagai panduan visual bagi klien saat mengisi form'}
                                                    </p>
                                                </div>
                                                <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-[#24494B] shadow-sm transition hover:bg-[#EAF2F3]">
                                                    <ImagePlus className="size-3.5 text-[#46797b]" />
                                                    <span>
                                                        {uploadingRefIdx === idx
                                                            ? 'Mengunggah...'
                                                            : '+ Tambah Gambar'}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/jpeg,image/png,image/webp"
                                                        multiple
                                                        disabled={uploadingRefIdx === idx}
                                                        onChange={(e) => {
                                                            handleUploadReferenceImages(
                                                                idx,
                                                                e.target.files
                                                            );
                                                            e.target.value = '';
                                                        }}
                                                        className="hidden"
                                                    />
                                                </label>
                                            </div>
                                            {field.reference_images &&
                                                field.reference_images.length > 0 && (
                                                    <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                                        {field.reference_images.map((img, rIdx) => {
                                                            const repKey = `${idx}:${rIdx}`;
                                                            return (
                                                                <div
                                                                    key={`${img.url}-${rIdx}`}
                                                                    className="flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white"
                                                                >
                                                                    <div className="relative h-20 w-full bg-slate-100">
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                openLightbox(
                                                                                    field.reference_images!.map(
                                                                                        (item) => ({
                                                                                            url: item.url,
                                                                                            name: item.name,
                                                                                            badge: 'Referensi Tim RIM',
                                                                                        })
                                                                                    ),
                                                                                    rIdx
                                                                                )
                                                                            }
                                                                            className="block h-full w-full"
                                                                            title="Klik untuk perbesar"
                                                                        >
                                                                            <img
                                                                                src={img.url}
                                                                                alt={img.name || 'Referensi'}
                                                                                className="h-full w-full object-cover transition hover:opacity-90"
                                                                            />
                                                                        </button>
                                                                        <div className="absolute top-1 right-1 flex items-center gap-1">
                                                                            <label
                                                                                className="cursor-pointer rounded-full bg-black/70 px-2 py-0.5 text-[9.5px] font-semibold text-white hover:bg-[#46797b]"
                                                                                title="Ganti foto ini"
                                                                            >
                                                                                {replacingRefKey === repKey
                                                                                    ? '...'
                                                                                    : 'Ganti'}
                                                                                <input
                                                                                    type="file"
                                                                                    accept="image/jpeg,image/png,image/webp"
                                                                                    disabled={
                                                                                        replacingRefKey === repKey
                                                                                    }
                                                                                    onChange={(e) => {
                                                                                        handleReplaceReferenceImage(
                                                                                            idx,
                                                                                            rIdx,
                                                                                            e.target.files
                                                                                        );
                                                                                        e.target.value = '';
                                                                                    }}
                                                                                    className="hidden"
                                                                                />
                                                                            </label>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    removeReferenceImage(idx, rIdx)
                                                                                }
                                                                                className="rounded-full bg-black/70 p-0.5 text-white hover:bg-rose-600"
                                                                                title="Hapus gambar referensi"
                                                                            >
                                                                                <X className="size-3" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                    <input
                                                                        type="text"
                                                                        value={img.name || ''}
                                                                        onChange={(e) =>
                                                                            updateReferenceImageName(
                                                                                idx,
                                                                                rIdx,
                                                                                e.target.value
                                                                            )
                                                                        }
                                                                        placeholder="Label / nama referensi..."
                                                                        className="h-7 w-full border-t border-slate-100 bg-white px-2 text-[10.5px] text-slate-700 outline-none focus:bg-[#F8FAFB]"
                                                                    />
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                        </div>
                                    </div>
                                ))}

                                <button
                                    type="button"
                                    onClick={addCustomField}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed py-2.5 text-xs font-semibold text-foreground hover:bg-muted"
                                >
                                    <Plus className="size-4" />
                                    <span>Tambah Pertanyaan Custom</span>
                                </button>
                            </div>

                            <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
                                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                                    <input
                                        type="checkbox"
                                        checked={applyReferencesGlobally}
                                        onChange={(e) =>
                                            setApplyReferencesGlobally(e.target.checked)
                                        }
                                        className="rounded border-slate-300 text-[#46797b] focus:ring-[#46797b]"
                                    />
                                    <span>
                                        Terapkan gambar referensi ke{' '}
                                        <strong className="font-semibold text-[#151A1C]">
                                            semua proyek
                                        </strong>{' '}
                                        (otomatis ikut di proyek baru)
                                    </span>
                                </label>
                                <div className="flex items-center justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsBuilderOpen(false)}
                                        className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={savingFields}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#131C20] via-[#1B353C] to-[#46797B] px-5 py-1.5 text-xs font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-50"
                                    >
                                        <CheckCircle2 className="size-3.5" />
                                        <span>{savingFields ? 'Menyimpan...' : 'Simpan Form'}</span>
                                    </button>
                                </div>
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
        </div>
    );
}
