import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    Calendar,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardEdit,
    Database,
    Download,
    Edit3,
    Eye,
    FileCheck,
    FileText,
    FolderOpen,
    Handshake,
    ImagePlus,
    Info,
    MoreHorizontal,
    Paperclip,
    Plus,
    Receipt,
    Scale,
    Search,
    Trash2,
    TrendingUp,
    UploadCloud,
    Wallet,
    Wand2,
    X,
} from 'lucide-react';
import { ImageLightbox } from '@/Components/ImageLightbox';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import {
    formatRp,
    SUBCONTRACT_TYPE_LABELS,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import {
    SimpleAccountOption,
    SubcontractAttachment,
    SubcontractRow,
    SubcontractTermRow,
} from './types';

interface ProjectSubcontractorsTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    subcontracts: SubcontractRow[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts: SimpleAccountOption[];
    onBackToHub: () => void;
}

interface DraftTermRow {
    id?: number;
    name: string;
    percentage: number;
    amount: number;
    required_progress_percent: number;
    target_date: string;
    notes: string;
    paid_amount?: number;
}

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

function formatFileSize(bytes: number): string {
    if (!bytes || bytes <= 0) {
        return '0 KB';
    }
    if (bytes >= 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function isImageUrl(url: string, mime?: string): boolean {
    if (mime && mime.startsWith('image/')) {
        return true;
    }
    return /\.(png|jpe?g|webp|gif)$/i.test(url.split('?')[0] || '');
}

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const SELECT_CLASS =
    'h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 disabled:cursor-not-allowed disabled:opacity-70';

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';

export function ProjectSubcontractorsTab({
    projectId,
    projectName,
    todayIso,
    subcontracts,
    suppliers,
    accounts,
    onBackToHub,
}: ProjectSubcontractorsTabProps) {
    const [listTab, setListTab] = useState<'active' | 'history'>('active');
    const [typeFilter, setTypeFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);

    // Store IDs (never stale snapshots) so Inertia reloads reflect live data
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [detailTab, setDetailTab] = useState<'terms' | 'payments'>('terms');

    const [createOpen, setCreateOpen] = useState(false);
    const [manualVendor, setManualVendor] = useState(false);
    const [editSubcontractId, setEditSubcontractId] = useState<number | null>(null);
    const [progressSubcontractId, setProgressSubcontractId] = useState<number | null>(null);
    const [paySubcontractId, setPaySubcontractId] = useState<number | null>(null);
    const [attachmentSubcontractId, setAttachmentSubcontractId] = useState<number | null>(null);

    const [termsModalMode, setTermsModalMode] = useState<'create' | 'edit' | null>(null);
    const [termsModalContractId, setTermsModalContractId] = useState<number | null>(null);
    const [draftTerms, setDraftTerms] = useState<DraftTermRow[]>([]);
    const [savingTerms, setSavingTerms] = useState(false);

    const [openMenu, setOpenMenu] = useState<{
        id: number;
        top: number;
        left: number;
    } | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);

    const [proofFiles, setProofFiles] = useState<File[]>([]);
    const [proofPreviews, setProofPreviews] = useState<string[]>([]);
    const [proofDragActive, setProofDragActive] = useState(false);
    const proofInputRef = useRef<HTMLInputElement | null>(null);

    const [attachDragActive, setAttachDragActive] = useState(false);
    const [uploadingAttachments, setUploadingAttachments] = useState(false);
    const attachInputRef = useRef<HTMLInputElement | null>(null);

    const [previewProof, setPreviewProof] = useState<string | null>(null);

    const selected = useMemo(
        () => subcontracts.find((s) => s.id === selectedId) ?? null,
        [subcontracts, selectedId],
    );
    const editTarget = useMemo(
        () => subcontracts.find((s) => s.id === editSubcontractId) ?? null,
        [subcontracts, editSubcontractId],
    );
    const progressTarget = useMemo(
        () => subcontracts.find((s) => s.id === progressSubcontractId) ?? null,
        [subcontracts, progressSubcontractId],
    );
    const payTarget = useMemo(
        () => subcontracts.find((s) => s.id === paySubcontractId) ?? null,
        [subcontracts, paySubcontractId],
    );
    const attachmentTarget = useMemo(
        () => subcontracts.find((s) => s.id === attachmentSubcontractId) ?? null,
        [subcontracts, attachmentSubcontractId],
    );
    const termsTarget = useMemo(
        () => subcontracts.find((s) => s.id === termsModalContractId) ?? null,
        [subcontracts, termsModalContractId],
    );

    const createForm = useForm({
        supplier_id: '',
        vendor_name: '',
        contract_type: 'borongan',
        payment_type: 'termin' as 'termin' | 'direct',
        scope_title: '',
        scope_notes: '',
        contract_value: 0,
        retention_percent: 5,
        start_date: todayIso,
        end_date: '',
        payment_schedule_date: '',
        terms: [] as DraftTermRow[],
    });

    const editForm = useForm({
        supplier_id: '',
        vendor_name: '',
        contract_type: 'borongan',
        payment_type: 'termin' as 'termin' | 'direct',
        scope_title: '',
        scope_notes: '',
        contract_value: 0,
        retention_percent: 0,
        progress_percent: '' as string | number,
        start_date: todayIso,
        end_date: '',
        status: 'active' as 'active' | 'completed' | 'cancelled',
    });

    const progressForm = useForm({
        progress_date: todayIso,
        progress_percent: 0,
        notes: '',
    });

    const payForm = useForm({
        term_id: '',
        account_id: '',
        payment_date: todayIso,
        amount: 0,
        reference_number: '',
        notes: '',
    });

    // Close row action menu on outside click, Escape, or scroll
    useEffect(() => {
        if (!openMenu) {
            return;
        }
        const handleDown = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpenMenu(null);
            }
        };
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpenMenu(null);
            }
        };
        const handleScroll = () => setOpenMenu(null);
        document.addEventListener('mousedown', handleDown);
        document.addEventListener('keydown', handleKey);
        window.addEventListener('scroll', handleScroll, true);
        return () => {
            document.removeEventListener('mousedown', handleDown);
            document.removeEventListener('keydown', handleKey);
            window.removeEventListener('scroll', handleScroll, true);
        };
    }, [openMenu]);

    // Generate preview object URLs for selected payment proof files
    useEffect(() => {
        const urls = proofFiles.map((f) => URL.createObjectURL(f));
        setProofPreviews(urls);
        return () => {
            urls.forEach((u) => URL.revokeObjectURL(u));
        };
    }, [proofFiles]);

    const activeContracts = useMemo(() => subcontracts.filter((s) => s.status === 'active'), [subcontracts]);
    const totalActiveValue = useMemo(() => activeContracts.reduce((s, c) => s + c.contract_value, 0), [activeContracts]);
    const totalDebtTerms = useMemo(
        () => subcontracts.filter((s) => s.status !== 'cancelled').reduce((s, c) => s + c.remaining_amount, 0),
        [subcontracts],
    );

    const filteredList = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return subcontracts.filter((s) => {
            if (listTab === 'active' && s.status !== 'active') {
                return false;
            }
            if (listTab === 'history' && s.status === 'active') {
                return false;
            }
            if (typeFilter !== 'all' && s.contract_type !== typeFilter) {
                return false;
            }
            if (statusFilter !== 'all' && s.status !== statusFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                s.ref_no.toLowerCase().includes(q) ||
                s.vendor_name.toLowerCase().includes(q) ||
                s.scope_title.toLowerCase().includes(q)
            );
        });
    }, [subcontracts, listTab, typeFilter, statusFilter, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredList.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedList = filteredList.slice((currentPage - 1) * perPage, currentPage * perPage);

    const openRowMenu = (e: React.MouseEvent<HTMLButtonElement>, contractId: number) => {
        e.stopPropagation();
        if (openMenu?.id === contractId) {
            setOpenMenu(null);
            return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const menuWidth = 216;
        const estimatedHeight = 200;
        const spaceBelow = window.innerHeight - rect.bottom;
        const top = spaceBelow < estimatedHeight ? Math.max(8, rect.top - estimatedHeight - 4) : rect.bottom + 6;
        const left = Math.max(8, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth));
        setOpenMenu({ id: contractId, top, left });
    };

    const openCreateModal = () => {
        setManualVendor(suppliers.length === 0);
        createForm.reset();
        createForm.clearErrors();
        createForm.setData({
            supplier_id: '',
            vendor_name: '',
            contract_type: 'borongan',
            payment_type: 'termin',
            scope_title: '',
            scope_notes: '',
            contract_value: 0,
            retention_percent: 5,
            start_date: todayIso,
            end_date: '',
            payment_schedule_date: '',
            terms: [],
        });
        setCreateOpen(true);
    };

    const openEdit = (s: SubcontractRow) => {
        editForm.clearErrors();
        editForm.setData({
            supplier_id: s.supplier_id ? String(s.supplier_id) : '',
            vendor_name: s.vendor_name,
            contract_type: s.contract_type,
            payment_type: s.payment_type ?? 'termin',
            scope_title: s.scope_title,
            scope_notes: s.scope_notes ?? '',
            contract_value: s.contract_value,
            retention_percent: s.retention_percent,
            progress_percent: s.progress_percent,
            start_date: s.start_date,
            end_date: s.end_date ?? '',
            status: s.status,
        });
        setEditSubcontractId(s.id);
    };

    const openProgress = (s: SubcontractRow) => {
        progressForm.clearErrors();
        progressForm.setData({
            progress_date: todayIso,
            progress_percent: s.progress_percent,
            notes: '',
        });
        setProgressSubcontractId(s.id);
    };

    const openTermsModalForCreate = () => {
        setTermsModalMode('create');
        setTermsModalContractId(null);
        setDraftTerms(createForm.data.terms.map((t) => ({ ...t })));
    };

    const openTermsModalForEdit = (s: SubcontractRow) => {
        setTermsModalMode('edit');
        setTermsModalContractId(s.id);
        setDraftTerms(
            s.terms.map((t) => ({
                id: t.id,
                name: t.name,
                percentage: t.percentage,
                amount: t.amount,
                required_progress_percent: t.required_progress_percent,
                target_date: t.target_date ?? '',
                notes: t.notes ?? '',
                paid_amount: t.paid_amount,
            })),
        );
    };

    const closeTermsModal = () => {
        setTermsModalMode(null);
        setTermsModalContractId(null);
    };

    const activeTermsContractValue =
        termsModalMode === 'create'
            ? Number(createForm.data.contract_value || 0)
            : Number(termsTarget?.contract_value || 0);

    const handleAutoGenTerms = () => {
        const lockedRows = draftTerms.filter((t) => (t.paid_amount ?? 0) > 0);
        const lockedSum = lockedRows.reduce((sum, t) => sum + Number(t.amount || 0), 0);
        const remainingVal = Math.max(0, activeTermsContractValue - lockedSum);

        if (lockedRows.length > 0) {
            const pct = activeTermsContractValue > 0 ? Number(((remainingVal / activeTermsContractValue) * 100).toFixed(2)) : 0;
            setDraftTerms([
                ...lockedRows,
                {
                    name: 'Pelunasan Kontrak',
                    percentage: pct,
                    amount: remainingVal,
                    required_progress_percent: 100,
                    target_date: '',
                    notes: '',
                    paid_amount: 0,
                },
            ]);
            return;
        }

        const dp = Math.round(activeTermsContractValue * 0.3);
        const t1 = Math.round(activeTermsContractValue * 0.4);
        const pelunasan = Math.max(0, activeTermsContractValue - dp - t1);
        setDraftTerms([
            { name: 'DP / Uang Muka', percentage: 30, amount: dp, required_progress_percent: 0, target_date: todayIso, notes: '' },
            { name: 'Termin I', percentage: 40, amount: t1, required_progress_percent: 50, target_date: '', notes: '' },
            { name: 'Pelunasan', percentage: 30, amount: pelunasan, required_progress_percent: 100, target_date: '', notes: '' },
        ]);
    };

    const addDraftTerm = () => {
        const currentTotal = draftTerms.reduce((sum, t) => sum + Number(t.amount || 0), 0);
        const remainder = Math.max(0, activeTermsContractValue - currentTotal);
        const pct = activeTermsContractValue > 0 ? Number(((remainder / activeTermsContractValue) * 100).toFixed(2)) : 0;
        setDraftTerms((prev) => [
            ...prev,
            {
                name: `Termin ${prev.length + 1}`,
                percentage: pct,
                amount: remainder,
                required_progress_percent: prev.length === 0 ? 0 : 100,
                target_date: todayIso,
                notes: '',
            },
        ]);
    };

    const updateDraftTermAmount = (idx: number, val: number) => {
        const amt = Math.max(0, Math.round(val));
        const pct = activeTermsContractValue > 0 ? Number(((amt / activeTermsContractValue) * 100).toFixed(2)) : 0;
        setDraftTerms((prev) =>
            prev.map((row, i) => (i === idx ? { ...row, amount: amt, percentage: pct } : row)),
        );
    };

    const updateDraftTermPercent = (idx: number, rawPct: number) => {
        const pct = Math.max(0, Math.min(100, rawPct));
        const amt = Math.round((activeTermsContractValue * pct) / 100);
        setDraftTerms((prev) =>
            prev.map((row, i) => (i === idx ? { ...row, percentage: pct, amount: amt } : row)),
        );
    };

    const handleSaveTermsConfig = () => {
        if (termsModalMode === 'create') {
            createForm.setData('terms', draftTerms);
            closeTermsModal();
            return;
        }
        if (termsModalMode === 'edit' && termsTarget) {
            if (draftTerms.length === 0) {
                return;
            }
            setSavingTerms(true);
            router.put(
                route('construction.projects.subcontracts.terms.sync', [projectId, termsTarget.id]),
                {
                    terms: draftTerms.map((t) => ({
                        id: t.id,
                        name: t.name.trim() || 'Termin',
                        percentage: Number(t.percentage || 0),
                        amount: Math.max(1, Math.round(Number(t.amount || 0))),
                        required_progress_percent: Number(t.required_progress_percent || 0),
                        target_date: t.target_date || null,
                        notes: t.notes || null,
                    })),
                },
                {
                    preserveScroll: true,
                    onSuccess: () => closeTermsModal(),
                    onFinish: () => setSavingTerms(false),
                },
            );
        }
    };

    const openPayModal = (s: SubcontractRow, preferredTerm?: SubcontractTermRow) => {
        const payableTerms = s.terms.filter((t) => t.remaining_amount > 0);
        const chosen = preferredTerm ?? payableTerms[0] ?? s.terms[0] ?? null;
        payForm.clearErrors();
        payForm.setData({
            term_id: chosen ? String(chosen.id) : '',
            account_id: '',
            payment_date: todayIso,
            amount: chosen ? chosen.remaining_amount : 0,
            reference_number: '',
            notes: '',
        });
        setProofFiles([]);
        setPaySubcontractId(s.id);
    };

    const handleAddProofFiles = (fileList: FileList | null) => {
        if (!fileList) {
            return;
        }
        const incoming = Array.from(fileList).filter((f) =>
            ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf'].includes(f.type) ||
            /\.(png|jpe?g|webp|pdf)$/i.test(f.name),
        );
        setProofFiles((prev) => [...prev, ...incoming].slice(0, 5));
    };

    const handleSubmitPayment = (e: React.FormEvent) => {
        e.preventDefault();
        if (!payTarget) {
            return;
        }
        router.post(
            route('construction.projects.subcontracts.payments.store', [projectId, payTarget.id]),
            {
                term_id: payForm.data.term_id,
                account_id: payForm.data.account_id,
                payment_date: payForm.data.payment_date,
                amount: payForm.data.amount,
                reference_number: payForm.data.reference_number,
                notes: payForm.data.notes,
                proofs: proofFiles,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => {
                    setPaySubcontractId(null);
                    setProofFiles([]);
                    payForm.reset();
                },
                onError: (errors) => {
                    payForm.clearErrors();
                    Object.entries(errors).forEach(([k, v]) => {
                        payForm.setError(k as keyof typeof payForm.data, String(v));
                    });
                },
            },
        );
    };

    const handleUploadAttachments = (fileList: FileList | null) => {
        if (!attachmentTarget || !fileList || fileList.length === 0) {
            return;
        }
        const files = Array.from(fileList).slice(0, 10);
        setUploadingAttachments(true);
        router.post(
            route('construction.projects.subcontracts.attachments.store', [projectId, attachmentTarget.id]),
            { files },
            {
                forceFormData: true,
                preserveScroll: true,
                onFinish: () => {
                    setUploadingAttachments(false);
                    if (attachInputRef.current) {
                        attachInputRef.current.value = '';
                    }
                },
            },
        );
    };

    const handleDeleteAttachment = (index: number, att: SubcontractAttachment) => {
        if (!attachmentTarget) {
            return;
        }
        if (!confirm(`Hapus lampiran "${att.name}"?`)) {
            return;
        }
        router.delete(
            route('construction.projects.subcontracts.attachments.destroy', [projectId, attachmentTarget.id, index]),
            { preserveScroll: true },
        );
    };

    const handleMarkCompleted = (s: SubcontractRow) => {
        setOpenMenu(null);
        if (!confirm(`Tandai kontrak SPK ${s.ref_no} (${s.vendor_name}) sebagai Selesai?`)) {
            return;
        }
        router.patch(
            route('construction.projects.subcontracts.complete', [projectId, s.id]),
            {},
            { preserveScroll: true },
        );
    };

    const getStatusBadge = (status: string) => {
        if (status === 'completed') {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                    Selesai
                </span>
            );
        }
        if (status === 'cancelled') {
            return (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    Dibatalkan
                </span>
            );
        }
        return (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Aktif
            </span>
        );
    };

    const getTermStatusPill = (status: string) => {
        if (status === 'paid') {
            return (
                <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    Lunas
                </span>
            );
        }
        if (status === 'partial') {
            return (
                <span className="inline-flex items-center rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                    Partial
                </span>
            );
        }
        return (
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                Pending
            </span>
        );
    };

    // Required field counters for progress rings
    const createVendorFilled = manualVendor ? Boolean(createForm.data.vendor_name.trim()) : Boolean(createForm.data.supplier_id || createForm.data.vendor_name.trim());
    const createScopeFilled = Boolean(createForm.data.scope_title.trim());
    const createValueFilled = Number(createForm.data.contract_value || 0) > 0;
    const createStartFilled = Boolean(createForm.data.start_date);
    const createEndFilled = Boolean(createForm.data.end_date);
    const createPayTypeFilled = Boolean(createForm.data.payment_type);
    const createCard1Missing = (createVendorFilled ? 0 : 1) + (createScopeFilled ? 0 : 1);
    const createCard2Missing = (createValueFilled ? 0 : 1) + (createEndFilled ? 0 : 1);
    const createFilledCount = [
        createVendorFilled,
        createScopeFilled,
        createValueFilled,
        createStartFilled,
        createEndFilled,
        createPayTypeFilled,
    ].filter(Boolean).length;

    const editScopeFilled = Boolean(editForm.data.scope_title.trim());
    const editValueFilled = Number(editForm.data.contract_value || 0) > 0;
    const editStartFilled = Boolean(editForm.data.start_date);
    const editEndFilled = Boolean(editForm.data.end_date);
    const editVendorFilled = Boolean(editForm.data.vendor_name.trim());
    const editFilledCount = [editVendorFilled, editScopeFilled, editValueFilled, editStartFilled, editEndFilled].filter(Boolean).length;
    const editCard1Missing = (editVendorFilled ? 0 : 1) + (editScopeFilled ? 0 : 1);
    const editCard2Missing = (editValueFilled ? 0 : 1) + (editStartFilled ? 0 : 1) + (editEndFilled ? 0 : 1);

    const selectedPayTerm = useMemo(
        () => payTarget?.terms.find((t) => String(t.id) === payForm.data.term_id) ?? null,
        [payTarget, payForm.data.term_id],
    );
    const payFilledCount = [
        Boolean(payForm.data.term_id),
        Boolean(payForm.data.payment_date),
        Boolean(payForm.data.account_id),
        Number(payForm.data.amount || 0) > 0,
    ].filter(Boolean).length;
    const payCard2Missing =
        (payForm.data.payment_date ? 0 : 1) +
        (payForm.data.account_id ? 0 : 1) +
        (Number(payForm.data.amount || 0) > 0 ? 0 : 1);

    const draftTermsTotal = useMemo(() => draftTerms.reduce((sum, t) => sum + Number(t.amount || 0), 0), [draftTerms]);
    const draftTermsDiff = draftTermsTotal - activeTermsContractValue;
    const draftTermsBalanced = draftTerms.length > 0 && draftTermsDiff === 0;

    const activeRowMenuContract = useMemo(
        () => (openMenu ? subcontracts.find((s) => s.id === openMenu.id) ?? null : null),
        [openMenu, subcontracts],
    );

    return (
        <div className="space-y-5">
            {selected ? (
                /* DETAIL VIEW (Ref 9 — Holsite Detail Kontrak Sub-Kontraktor) */
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <button
                                type="button"
                                onClick={() => setSelectedId(null)}
                                aria-label="Kembali ke Daftar SPK"
                                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </button>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                        Detail Kontrak Sub-Kontraktor
                                    </h1>
                                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                        {selected.ref_no}
                                    </span>
                                    {getStatusBadge(selected.status)}
                                </div>
                                <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                    Lingkup kerja, jadwal termin, riwayat pembayaran, dan progres vendor.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setAttachmentSubcontractId(selected.id)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                            >
                                <Paperclip className="h-3.5 w-3.5 text-slate-500" />
                                Lampiran SPK
                                {(selected.attachments?.length ?? 0) > 0 && (
                                    <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                        {selected.attachments?.length}
                                    </span>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* 4 Gradient KPI Cards (Exact Full Rupiah) */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-100 text-sky-600">
                                    <Briefcase className="h-3.5 w-3.5" />
                                </span>
                                Sub-Kontraktor
                            </div>
                            <p className="mt-3 truncate text-[20px] font-bold tracking-tight text-slate-900">
                                {selected.vendor_name}
                            </p>
                            <p className="mt-0.5 truncate text-[11.5px] text-slate-400">{projectName}</p>
                        </div>

                        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-100 text-sky-600">
                                    <Wallet className="h-3.5 w-3.5" />
                                </span>
                                Nilai Kontrak
                            </div>
                            <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                                {formatRp(selected.contract_value)}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-slate-400">
                                {selected.terms.length} termin · {SUBCONTRACT_TYPE_LABELS[selected.contract_type] ?? selected.contract_type}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-emerald-100 text-emerald-600">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                </span>
                                Sudah Dibayar
                            </div>
                            <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                                {formatRp(selected.paid_amount)}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-slate-400">
                                {selected.terms.filter((t) => t.status === 'paid').length} dari {selected.terms.length} termin lunas
                            </p>
                        </div>

                        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-amber-100 text-amber-600">
                                    <Scale className="h-3.5 w-3.5" />
                                </span>
                                Sisa Hutang
                            </div>
                            <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                                {formatRp(selected.remaining_amount)}
                            </p>
                            <p className="mt-0.5 text-[11.5px] text-slate-400">Belum dibayar ke vendor</p>
                        </div>
                    </div>

                    {/* 2-Column Middle Section */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                        {/* Left: Informasi Kontrak */}
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                            <div className="mb-4 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                                        <ClipboardEdit className="h-4 w-4" />
                                    </span>
                                    <h3 className="text-[14px] font-bold text-slate-900">Informasi Kontrak</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => openEdit(selected)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                                    Ubah Kontrak
                                </button>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Vendor / Sub-Kontraktor</p>
                                    <div className="rounded-[8px] bg-slate-100/85 px-3 py-2 text-[12.5px] font-semibold text-slate-800">
                                        {selected.vendor_name}
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Proyek</p>
                                    <div className="truncate rounded-[8px] bg-slate-100/85 px-3 py-2 text-[12.5px] font-semibold text-slate-800">
                                        {projectName}
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Tipe Kontrak</p>
                                    <div className="rounded-[8px] bg-slate-100/85 px-3 py-2 text-[12.5px] font-semibold text-slate-800">
                                        {SUBCONTRACT_TYPE_LABELS[selected.contract_type] ?? selected.contract_type}
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Retensi (%)</p>
                                    <div className="font-num rounded-[8px] bg-slate-100/85 px-3 py-2 text-[12.5px] font-semibold text-slate-800">
                                        {Number(selected.retention_percent || 0).toFixed(2)}%
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Tanggal Mulai</p>
                                    <div className="rounded-[8px] bg-slate-100/85 px-3 py-2 text-[12.5px] font-semibold text-slate-800">
                                        {selected.start_date_formatted}
                                    </div>
                                </div>
                                <div>
                                    <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Estimasi Selesai</p>
                                    <div className="rounded-[8px] bg-slate-100/85 px-3 py-2 text-[12.5px] font-semibold text-slate-800">
                                        {selected.end_date_formatted || '-'}
                                    </div>
                                </div>
                            </div>

                            <div className="mt-4 border-t border-slate-100 pt-3">
                                <p className="mb-1 text-[11.5px] font-semibold text-slate-600">Lingkup Pekerjaan</p>
                                <p className="text-[13px] font-medium text-slate-800">{selected.scope_title}</p>
                                {selected.scope_notes && (
                                    <p className="mt-1 whitespace-pre-line text-xs text-slate-500">{selected.scope_notes}</p>
                                )}
                            </div>
                        </div>

                        {/* Right: Riwayat Progress Pekerjaan */}
                        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                            <div className="mb-4 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                        <TrendingUp className="h-4 w-4" />
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-[14px] font-bold text-slate-900">Riwayat Progress Pekerjaan</h3>
                                        <span className="font-num rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                                            {selected.progress_percent}%
                                        </span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => openProgress(selected)}
                                    className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    <Plus className="h-3.5 w-3.5 text-slate-500" />
                                    Catat Progress
                                </button>
                            </div>

                            <div className="flex-1 overflow-x-auto rounded-xl border border-slate-100">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50/90 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-2.5">Tanggal</th>
                                            <th className="px-4 py-2.5">Progress</th>
                                            <th className="px-4 py-2.5">Catatan</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {selected.progress_logs.length === 0 ? (
                                            <tr>
                                                <td colSpan={3} className="px-4 py-14 text-center">
                                                    <TrendingUp className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                                    <p className="text-sm font-bold text-slate-800">Belum Ada Catatan Progress</p>
                                                    <p className="mx-auto mt-1 max-w-[260px] text-[11.5px] text-slate-400">
                                                        Progress pekerjaan vendor belum pernah dicatat untuk kontrak ini.
                                                    </p>
                                                </td>
                                            </tr>
                                        ) : (
                                            selected.progress_logs.map((pl) => (
                                                <tr key={pl.id} className="hover:bg-slate-50/60">
                                                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700">
                                                        {pl.progress_date_formatted}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="font-num inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                                                            {pl.progress_percent}%
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600">{pl.notes || '-'}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    {/* Tabs Outside Bottom Card */}
                    <div className="pt-1">
                        <div className="inline-flex items-center gap-1 rounded-full bg-slate-100/90 p-1">
                            <button
                                type="button"
                                onClick={() => setDetailTab('terms')}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    detailTab === 'terms'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Jadwal Termin
                            </button>
                            <button
                                type="button"
                                onClick={() => setDetailTab('payments')}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    detailTab === 'payments'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Riwayat Pembayaran
                            </button>
                        </div>
                    </div>

                    {/* Bottom Card */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        {detailTab === 'terms' ? (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                            <Calendar className="h-4 w-4" />
                                        </span>
                                        <h3 className="text-[14px] font-bold text-slate-900">Jadwal Pembayaran &amp; Termin</h3>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openTermsModalForEdit(selected)}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        <Edit3 className="h-3.5 w-3.5 text-slate-500" />
                                        Atur Termin
                                    </button>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-y border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Termin / Nama</th>
                                                <th className="px-4 py-3">Syarat Progress</th>
                                                <th className="px-4 py-3">Target Tanggal</th>
                                                <th className="px-4 py-3 text-right">Nominal</th>
                                                <th className="px-4 py-3 text-right">Dibayar</th>
                                                <th className="px-4 py-3 text-right">Sisa</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {selected.terms.length === 0 ? (
                                                <tr>
                                                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                                                        Belum ada jadwal termin. Klik <strong className="text-slate-600">Atur Termin</strong> untuk menambahkan tahapan pembayaran.
                                                    </td>
                                                </tr>
                                            ) : (
                                                selected.terms.map((t) => (
                                                    <tr key={t.id} className="transition hover:bg-slate-50/60">
                                                        <td className="px-5 py-3.5">
                                                            <p className="font-semibold text-slate-800">{t.name}</p>
                                                            {t.notes && <p className="text-[11px] text-slate-400">{t.notes}</p>}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 font-medium text-slate-600">
                                                            {Number(t.required_progress_percent || 0).toFixed(2)}%
                                                        </td>
                                                        <td className="px-4 py-3.5 text-slate-500">{t.target_date_formatted || '-'}</td>
                                                        <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                            {formatRp(t.amount)}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right font-semibold text-emerald-600">
                                                            {formatRp(t.paid_amount)}
                                                        </td>
                                                        <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-700">
                                                            {formatRp(t.remaining_amount)}
                                                        </td>
                                                        <td className="px-4 py-3.5">{getTermStatusPill(t.status)}</td>
                                                        <td className="px-5 py-3.5 text-right">
                                                            {t.remaining_amount > 0 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openPayModal(selected, t)}
                                                                    title={`Bayar ${t.name}`}
                                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600"
                                                                >
                                                                    <Wallet className="h-3.5 w-3.5" />
                                                                </button>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                                    Lunas
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                                            <Receipt className="h-4 w-4" />
                                        </span>
                                        <h3 className="text-[14px] font-bold text-slate-900">Riwayat Pembayaran</h3>
                                    </div>
                                    {selected.remaining_amount > 0 && selected.terms.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => openPayModal(selected)}
                                            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-3 text-xs font-semibold text-white shadow-xs transition hover:brightness-105"
                                        >
                                            <Wallet className="h-3.5 w-3.5" />
                                            Bayar Subkon
                                        </button>
                                    )}
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-y border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-3">Ref</th>
                                                <th className="px-4 py-3">Tgl Bayar</th>
                                                <th className="px-4 py-3">Termin</th>
                                                <th className="px-4 py-3">Rekening</th>
                                                <th className="px-4 py-3 text-right">Nominal</th>
                                                <th className="px-4 py-3">Bukti</th>
                                                <th className="px-5 py-3 text-right">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {selected.payments.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                                                        Belum ada riwayat pembayaran termin SPK ini.
                                                    </td>
                                                </tr>
                                            ) : (
                                                selected.payments.map((sp) => {
                                                    const proofs =
                                                        sp.proof_urls && sp.proof_urls.length > 0
                                                            ? sp.proof_urls
                                                            : sp.proof_url
                                                              ? [sp.proof_url]
                                                              : [];
                                                    return (
                                                        <tr key={sp.id} className="transition hover:bg-slate-50/60">
                                                            <td className="px-5 py-3 font-mono text-[11px] font-bold text-[#12203B]">
                                                                {sp.ref_no}
                                                            </td>
                                                            <td className="px-4 py-3 text-slate-600">{sp.payment_date_formatted}</td>
                                                            <td className="px-4 py-3">
                                                                <p className="font-medium text-slate-800">{sp.term_name}</p>
                                                                {sp.notes && <p className="text-[11px] text-slate-400">{sp.notes}</p>}
                                                            </td>
                                                            <td className="px-4 py-3 text-slate-600">{sp.account_name}</td>
                                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                                {formatRp(sp.amount)}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                {proofs.length === 0 ? (
                                                                    <span className="text-slate-300">-</span>
                                                                ) : (
                                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                                        {proofs.map((url, idx) =>
                                                                            isImageUrl(url) ? (
                                                                                <button
                                                                                    key={`${sp.id}-proof-${idx}`}
                                                                                    type="button"
                                                                                    onClick={() => setPreviewProof(url)}
                                                                                    className="h-8 w-8 overflow-hidden rounded-md border border-slate-200 bg-slate-50 transition hover:border-blue-400"
                                                                                    title={`Lihat bukti #${idx + 1}`}
                                                                                >
                                                                                    <img src={url} alt={`Bukti ${idx + 1}`} className="h-full w-full object-cover" />
                                                                                </button>
                                                                            ) : (
                                                                                <a
                                                                                    key={`${sp.id}-proof-${idx}`}
                                                                                    href={url}
                                                                                    target="_blank"
                                                                                    rel="noreferrer"
                                                                                    className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[10.5px] font-semibold text-blue-600 hover:bg-blue-50"
                                                                                >
                                                                                    <FileText className="h-3 w-3" />
                                                                                    PDF
                                                                                </a>
                                                                            ),
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </td>
                                                            <td className="px-5 py-3 text-right">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm(`Batalkan pembayaran ${sp.ref_no}?`)) {
                                                                            router.delete(
                                                                                route('construction.projects.subcontracts.payments.destroy', [
                                                                                    projectId,
                                                                                    selected.id,
                                                                                    sp.id,
                                                                                ]),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    title="Batalkan Pembayaran"
                                                                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            ) : (
                /* LIST VIEW */
                <>
                    {/* Holsite Clean Top Header */}
                    <div className="flex items-start gap-3">
                        <button
                            type="button"
                            onClick={onBackToHub}
                            aria-label="Kembali ke Menu Proyek"
                            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Subkon &amp; Borongan</h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Subkon, progress pekerjaan, dan pembayaran.
                            </p>
                        </div>
                    </div>

                    {/* 3 Gradient-Tinted KPI Cards */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                    <Handshake className="h-3.5 w-3.5" />
                                </span>
                                Nilai Kontrak Aktif
                            </div>
                            <p className="font-num mt-3 text-[24px] font-bold tracking-tight text-slate-900">
                                {formatRp(totalActiveValue)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Dari proyek ini</p>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                    <FileCheck className="h-3.5 w-3.5" />
                                </span>
                                Kontrak Aktif
                            </div>
                            <p className="font-num mt-3 text-[24px] font-bold tracking-tight text-slate-900">
                                {activeContracts.length}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Jumlah kontrak berjalan</p>
                        </div>

                        <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                    <Scale className="h-3.5 w-3.5" />
                                </span>
                                Hutang Termin
                            </div>
                            <p className="font-num mt-3 text-[24px] font-bold tracking-tight text-slate-900">
                                {formatRp(totalDebtTerms)}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">Belum dibayarkan ke mitra</p>
                        </div>
                    </div>

                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setListTab('active');
                                    setPage(1);
                                }}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    listTab === 'active'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Kontrak Aktif
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setListTab('history');
                                    setPage(1);
                                }}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    listTab === 'history'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Riwayat Kontrak
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Tambah Kontrak
                        </button>
                    </div>

                    {/* Main Card */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                    <Briefcase className="h-4 w-4" />
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">
                                    {listTab === 'active' ? 'Daftar Kontrak Aktif' : 'Riwayat Kontrak Subkon'}
                                </h2>
                                <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                    {projectName}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative">
                                    <select
                                        value={typeFilter}
                                        onChange={(e) => {
                                            setTypeFilter(e.target.value);
                                            setPage(1);
                                        }}
                                        aria-label="Filter jenis kontrak"
                                        className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        <option value="all">Semua Jenis</option>
                                        {Object.entries(SUBCONTRACT_TYPE_LABELS).map(([k, l]) => (
                                            <option key={k} value={k}>
                                                {l}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                                <div className="relative">
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => {
                                            setStatusFilter(e.target.value);
                                            setPage(1);
                                        }}
                                        aria-label="Filter status kontrak"
                                        className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        <option value="all">Semua Status</option>
                                        <option value="active">Aktif</option>
                                        <option value="completed">Selesai</option>
                                        <option value="cancelled">Dibatalkan</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setPage(1);
                                        }}
                                        placeholder="Cari nama vendor..."
                                        className="h-9 w-48 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">ID Kontrak</th>
                                        <th className="px-4 py-3">Mitra / Vendor</th>
                                        <th className="px-4 py-3">Jenis Kontrak</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Nilai Kontrak</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {pagedList.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center">
                                                <Handshake className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Kontrak</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Belum ada kontrak subkon / borongan yang tercatat.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        pagedList.map((s) => (
                                            <tr key={s.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {s.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{s.vendor_name}</p>
                                                    <p className="text-[11px] text-slate-400">{s.scope_title}</p>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span className="inline-flex rounded-md border border-violet-200/70 bg-violet-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-violet-700">
                                                        {SUBCONTRACT_TYPE_LABELS[s.contract_type] ?? s.contract_type}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">{getStatusBadge(s.status)}</td>
                                                <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                    {formatRp(s.contract_value)}
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedId(s.id)}
                                                            title="Lihat Detail SPK"
                                                            className="rounded-[8px] p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => openRowMenu(e, s.id)}
                                                            title="Aksi lainnya"
                                                            aria-label="Menu aksi kontrak"
                                                            className={cn(
                                                                'rounded-[8px] p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900',
                                                                openMenu?.id === s.id && 'bg-slate-100 text-slate-900',
                                                            )}
                                                        >
                                                            <MoreHorizontal className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Pagination Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                            <div className="flex items-center gap-2.5">
                                <div className="relative">
                                    <select
                                        value={perPage}
                                        onChange={(e) => {
                                            setPerPage(Number(e.target.value));
                                            setPage(1);
                                        }}
                                        aria-label="Baris per halaman"
                                        className="h-8 appearance-none rounded-[8px] border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-semibold text-slate-700"
                                    >
                                        <option value={10}>10</option>
                                        <option value={25}>25</option>
                                        <option value={50}>50</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                                </div>
                                <span>
                                    Menampilkan {filteredList.length === 0 ? 0 : (currentPage - 1) * perPage + 1} –{' '}
                                    {Math.min(currentPage * perPage, filteredList.length)} dari {filteredList.length} data
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={currentPage <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>
                                <span className="font-num px-2 font-semibold text-slate-700">
                                    {currentPage} / {totalPages}
                                </span>
                                <button
                                    type="button"
                                    disabled={currentPage >= totalPages}
                                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {/* Floating Fixed Row Action Dropdown (Ref 5 — zero table clipping) */}
            {openMenu && activeRowMenuContract && (
                <div
                    ref={menuRef}
                    style={{ top: openMenu.top, left: openMenu.left }}
                    className="fixed z-[90] w-[216px] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10"
                >
                    <button
                        type="button"
                        onClick={() => {
                            const c = activeRowMenuContract;
                            setOpenMenu(null);
                            openPayModal(c);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                    >
                        <Wallet className="h-4 w-4 text-slate-400" />
                        Bayar
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            const c = activeRowMenuContract;
                            setOpenMenu(null);
                            openEdit(c);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                    >
                        <Edit3 className="h-4 w-4 text-slate-400" />
                        Edit Data
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            const c = activeRowMenuContract;
                            setOpenMenu(null);
                            setAttachmentSubcontractId(c.id);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
                    >
                        <span className="flex items-center gap-2.5">
                            <Paperclip className="h-4 w-4 text-slate-400" />
                            Lampiran Kontrak (SPK)
                        </span>
                        {(activeRowMenuContract.attachments?.length ?? 0) > 0 && (
                            <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                {activeRowMenuContract.attachments?.length}
                            </span>
                        )}
                    </button>
                    {activeRowMenuContract.status !== 'completed' && (
                        <button
                            type="button"
                            onClick={() => handleMarkCompleted(activeRowMenuContract)}
                            className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[12.5px] font-medium text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700"
                        >
                            <CheckCircle2 className="h-4 w-4 text-slate-400" />
                            Tandai Selesai
                        </button>
                    )}
                    {activeRowMenuContract.paid_amount === 0 && (
                        <>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                                type="button"
                                onClick={() => {
                                    const c = activeRowMenuContract;
                                    setOpenMenu(null);
                                    if (confirm(`Hapus kontrak SPK ${c.ref_no}?`)) {
                                        router.delete(route('construction.projects.subcontracts.destroy', [projectId, c.id]), {
                                            preserveScroll: true,
                                        });
                                    }
                                }}
                                className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[12.5px] font-medium text-rose-600 transition hover:bg-rose-50"
                            >
                                <Trash2 className="h-4 w-4" />
                                Hapus
                            </button>
                        </>
                    )}
                </div>
            )}

            {/* MODAL 1: Tambah Kontrak Sub-Kontraktor (Ref 1 & 2) */}
            {createOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            createForm.post(route('construction.projects.subcontracts.store', projectId), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    setCreateOpen(false);
                                    createForm.reset();
                                },
                            });
                        }}
                        className="flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Edit3 className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Tambah Kontrak Sub-Kontraktor
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateOpen(false)}
                                aria-label="Tutup"
                                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body Cards */}
                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            {/* Card 1: Informasi Kontrak */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Info className="h-4 w-4 text-violet-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Informasi Kontrak</h4>
                                    </div>
                                    <SectionBadge remaining={createCard1Missing} />
                                </div>

                                <div className="space-y-3.5">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Vendor Sub-Kontraktor <span className="text-rose-500">*</span>
                                            </label>
                                            {suppliers.length > 0 && !manualVendor ? (
                                                <div className="relative">
                                                    <select
                                                        value={createForm.data.supplier_id}
                                                        onChange={(e) => {
                                                            if (e.target.value === '__manual__') {
                                                                setManualVendor(true);
                                                                createForm.setData((prev) => ({
                                                                    ...prev,
                                                                    supplier_id: '',
                                                                    vendor_name: '',
                                                                }));
                                                                return;
                                                            }
                                                            const sup = suppliers.find((s) => String(s.id) === e.target.value);
                                                            createForm.setData((prev) => ({
                                                                ...prev,
                                                                supplier_id: e.target.value,
                                                                vendor_name: sup?.name ?? '',
                                                            }));
                                                        }}
                                                        className={SELECT_CLASS}
                                                    >
                                                        <option value="">Pilih vendor...</option>
                                                        {suppliers.map((sup) => (
                                                            <option key={sup.id} value={sup.id}>
                                                                {sup.name}
                                                            </option>
                                                        ))}
                                                        <option value="__manual__">+ Ketik nama vendor baru...</option>
                                                    </select>
                                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            ) : (
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="text"
                                                        value={createForm.data.vendor_name}
                                                        onChange={(e) => createForm.setData('vendor_name', e.target.value)}
                                                        placeholder="Nama vendor / mandor borongan..."
                                                        className={INPUT_CLASS}
                                                    />
                                                    {suppliers.length > 0 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setManualVendor(false)}
                                                            className="h-10 shrink-0 rounded-[8px] border border-slate-200 px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                                                        >
                                                            Daftar
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                            {createForm.errors.vendor_name && (
                                                <p className="mt-1 text-[11px] text-rose-600">{createForm.errors.vendor_name}</p>
                                            )}
                                        </div>
                                    </div>

                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Lingkup Pekerjaan <span className="text-rose-500">*</span>
                                        </label>
                                        <textarea
                                            required
                                            rows={3}
                                            value={createForm.data.scope_title}
                                            onChange={(e) => createForm.setData('scope_title', e.target.value)}
                                            placeholder="Misal: Pekerjaan Instalasi Listrik Lantai 1–5..."
                                            className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2.5 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                        />
                                        {createForm.errors.scope_title && (
                                            <p className="mt-1 text-[11px] text-rose-600">{createForm.errors.scope_title}</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Detail Finansial & Jadwal */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Detail Finansial &amp; Jadwal</h4>
                                    </div>
                                    <SectionBadge remaining={createCard2Missing} />
                                </div>

                                <div className="space-y-3.5">
                                    <div
                                        className={cn(
                                            'grid grid-cols-1 gap-3',
                                            createForm.data.payment_type === 'termin' ? 'sm:grid-cols-3' : 'sm:grid-cols-2',
                                        )}
                                    >
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Nilai Kontrak <span className="text-rose-500">*</span>
                                            </label>
                                            <RupiahInput
                                                required
                                                value={createForm.data.contract_value}
                                                onValueChange={(val) => createForm.setData('contract_value', val)}
                                                className={INPUT_CLASS}
                                            />
                                            {createForm.errors.contract_value && (
                                                <p className="mt-1 text-[11px] text-rose-600">{createForm.errors.contract_value}</p>
                                            )}
                                        </div>

                                        <div>
                                            <label className={LABEL_CLASS}>Jenis Kontrak</label>
                                            <div className="relative">
                                                <select
                                                    value={createForm.data.contract_type}
                                                    onChange={(e) => createForm.setData('contract_type', e.target.value)}
                                                    className={SELECT_CLASS}
                                                >
                                                    {Object.entries(SUBCONTRACT_TYPE_LABELS).map(([k, l]) => (
                                                        <option key={k} value={k}>
                                                            {l}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>

                                        {createForm.data.payment_type === 'termin' && (
                                            <div>
                                                <label className={LABEL_CLASS}>Retensi (%)</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={50}
                                                    step="0.5"
                                                    value={createForm.data.retention_percent}
                                                    onChange={(e) => createForm.setData('retention_percent', Number(e.target.value))}
                                                    className={INPUT_CLASS}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Tanggal Mulai <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                value={createForm.data.start_date}
                                                onChange={(v) => createForm.setData('start_date', v)}
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Estimasi Selesai <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                value={createForm.data.end_date}
                                                onChange={(v) => createForm.setData('end_date', v)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Card 3: Metode & Jadwal Pembayaran */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Wallet className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Metode &amp; Jadwal Pembayaran</h4>
                                    </div>
                                    <SectionBadge remaining={0} />
                                </div>

                                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Tipe Pembayaran <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.payment_type}
                                                onChange={(e) => {
                                                    const mode = e.target.value === 'direct' ? 'direct' : 'termin';
                                                    createForm.setData((prev) => ({
                                                        ...prev,
                                                        payment_type: mode,
                                                        retention_percent: mode === 'direct' ? 0 : prev.retention_percent || 5,
                                                    }));
                                                }}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="termin">Bertahap (Termin)</option>
                                                <option value="direct">Bayar Lunas (Direct Payment)</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    {createForm.data.payment_type === 'termin' ? (
                                        <div>
                                            <button
                                                type="button"
                                                onClick={openTermsModalForCreate}
                                                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[8px] border border-slate-200 bg-white px-4 text-[12.5px] font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700 sm:w-auto"
                                            >
                                                <Calendar className="h-4 w-4 text-blue-600" />
                                                Atur Termin Pembayaran
                                                {createForm.data.terms.length > 0 && (
                                                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10.5px] font-bold text-blue-700">
                                                        {createForm.data.terms.length}
                                                    </span>
                                                )}
                                            </button>
                                        </div>
                                    ) : (
                                        <div>
                                            <label className={LABEL_CLASS}>Jadwal Pembayaran</label>
                                            <ConstructionDatePicker
                                                value={createForm.data.payment_schedule_date}
                                                onChange={(v) => createForm.setData('payment_schedule_date', v)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <FormProgressRing filled={createFilledCount} total={6} />
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCreateOpen(false)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={createForm.processing || !createVendorFilled || !createScopeFilled || !createValueFilled}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Kontrak'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL 2: Atur Termin Pembayaran (Ref 3 & 4) */}
            {termsModalMode && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
                    <div className="flex max-h-[90vh] w-full max-w-[820px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Calendar className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Atur Termin Pembayaran
                                    </h3>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Tentukan tahapan pembayaran subkontraktor. Nilai kontrak:{' '}
                                        <span className="font-num font-semibold text-slate-700">
                                            {formatRp(activeTermsContractValue)}.
                                        </span>
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={closeTermsModal}
                                aria-label="Tutup"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 overflow-y-auto px-6 pb-4">
                            <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-2xs">
                                <div className="flex items-center justify-between px-4 py-3.5">
                                    <div className="flex items-center gap-2">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Daftar Termin</h4>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleAutoGenTerms}
                                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700"
                                    >
                                        <Wand2 className="h-3.5 w-3.5 text-blue-600" />
                                        Auto-Gen
                                    </button>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[680px] text-left text-xs">
                                        <thead className="border-y border-slate-100 bg-slate-50/90 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="w-[155px] px-4 py-2.5">Nama Termin</th>
                                                <th className="w-[145px] px-2 py-2.5">Nominal</th>
                                                <th className="w-[82px] px-2 py-2.5">Persen</th>
                                                <th className="w-[155px] px-2 py-2.5">Target Tanggal</th>
                                                <th className="px-2 py-2.5">Keterangan</th>
                                                <th className="w-10 px-3 py-2.5" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {draftTerms.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="px-4 py-12 text-center">
                                                        <Database className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                                        <p className="text-[13.5px] font-bold text-slate-800">Belum ada termin</p>
                                                        <p className="mt-1 text-xs text-slate-400">
                                                            Pakai Auto-Gen atau Tambah Termin.
                                                        </p>
                                                    </td>
                                                </tr>
                                            ) : (
                                                draftTerms.map((t, idx) => {
                                                    const isLocked = (t.paid_amount ?? 0) > 0;
                                                    return (
                                                        <tr key={`term-draft-${t.id ?? idx}`}>
                                                            <td className="px-4 py-2.5">
                                                                <input
                                                                    type="text"
                                                                    value={t.name}
                                                                    onChange={(e) =>
                                                                        setDraftTerms((prev) =>
                                                                            prev.map((row, i) =>
                                                                                i === idx ? { ...row, name: e.target.value } : row,
                                                                            ),
                                                                        )
                                                                    }
                                                                    className="h-9 w-full rounded-[8px] border border-slate-200/80 bg-slate-50/70 px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2.5">
                                                                <RupiahInput
                                                                    value={t.amount}
                                                                    onValueChange={(val) => updateDraftTermAmount(idx, val)}
                                                                    className="h-9 w-full rounded-[8px] border border-slate-200/80 bg-slate-50/70 px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2.5">
                                                                <div className="relative flex items-center">
                                                                    <input
                                                                        type="number"
                                                                        min={0}
                                                                        max={100}
                                                                        step="0.5"
                                                                        value={t.percentage}
                                                                        onChange={(e) =>
                                                                            updateDraftTermPercent(idx, Number(e.target.value || 0))
                                                                        }
                                                                        className="font-num h-9 w-full rounded-[8px] border border-slate-200/80 bg-slate-50/70 pl-2.5 pr-6 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                    />
                                                                    <span className="pointer-events-none absolute right-2 text-[11px] font-semibold text-slate-400">
                                                                        %
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="px-2 py-2.5">
                                                                <ConstructionDatePicker
                                                                    value={t.target_date}
                                                                    onChange={(v) =>
                                                                        setDraftTerms((prev) =>
                                                                            prev.map((row, i) =>
                                                                                i === idx ? { ...row, target_date: v } : row,
                                                                            ),
                                                                        )
                                                                    }
                                                                    placeholder="Pilih tanggal..."
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2.5">
                                                                <input
                                                                    type="text"
                                                                    value={t.notes}
                                                                    onChange={(e) =>
                                                                        setDraftTerms((prev) =>
                                                                            prev.map((row, i) =>
                                                                                i === idx ? { ...row, notes: e.target.value } : row,
                                                                            ),
                                                                        )
                                                                    }
                                                                    placeholder="Keterangan..."
                                                                    className="h-9 w-full rounded-[8px] border border-slate-200/80 bg-slate-50/70 px-2.5 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:bg-white"
                                                                />
                                                            </td>
                                                            <td className="px-3 py-2.5 text-center">
                                                                <button
                                                                    type="button"
                                                                    disabled={isLocked}
                                                                    title={isLocked ? 'Termin sudah memiliki pembayaran' : 'Hapus termin'}
                                                                    onClick={() =>
                                                                        setDraftTerms((prev) => prev.filter((_, i) => i !== idx))
                                                                    }
                                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="border-t border-slate-100 py-3 text-center">
                                    <button
                                        type="button"
                                        onClick={addDraftTerm}
                                        className="inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Tambah Termin
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                {draftTerms.length === 0 ? (
                                    <span className="inline-flex items-center gap-2 text-slate-500">
                                        <span className="h-5 w-5 rounded-full border-2 border-slate-200" />
                                        Belum ada termin
                                    </span>
                                ) : draftTermsBalanced ? (
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                                            <Check className="h-3 w-3" />
                                        </span>
                                        Sesuai kontrak
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600">
                                        <Info className="h-4 w-4" />
                                        Selisih {formatRp(Math.abs(draftTermsDiff))}
                                    </span>
                                )}
                                {draftTerms.length > 0 && (
                                    <>
                                        <span className="text-slate-300">|</span>
                                        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                            <Calendar className="h-3 w-3 text-slate-400" />
                                            {draftTerms.length} termin
                                        </span>
                                        <span className="font-num inline-flex items-center gap-1 rounded-md border border-emerald-200/70 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                            Total {formatRp(draftTermsTotal)}
                                        </span>
                                    </>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={closeTermsModal}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={savingTerms || (termsModalMode === 'edit' && draftTerms.length === 0)}
                                    onClick={handleSaveTermsConfig}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                                >
                                    {savingTerms ? 'Menyimpan...' : 'Simpan Konfigurasi'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 3: Bayar Subkon (Ref 6) */}
            {payTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={handleSubmitPayment}
                        className="flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wallet className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">Bayar Subkon</h3>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Kontrak {payTarget.ref_no} — {payTarget.vendor_name}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPaySubcontractId(null)}
                                aria-label="Tutup"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            {/* Card 1: Pilih Termin / Tagihan */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Pilih Termin / Tagihan</h4>
                                    </div>
                                    <SectionBadge remaining={payForm.data.term_id ? 0 : 1} />
                                </div>

                                {payTarget.terms.length === 0 ? (
                                    <div className="rounded-[8px] border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                                        Kontrak ini belum memiliki jadwal termin. Silakan klik{' '}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const c = payTarget;
                                                setPaySubcontractId(null);
                                                openTermsModalForEdit(c);
                                            }}
                                            className="font-bold underline"
                                        >
                                            Atur Termin
                                        </button>{' '}
                                        terlebih dahulu.
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Termin <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={payForm.data.term_id}
                                                    onChange={(e) => {
                                                        const tid = e.target.value;
                                                        const found = payTarget.terms.find((t) => String(t.id) === tid);
                                                        payForm.setData((prev) => ({
                                                            ...prev,
                                                            term_id: tid,
                                                            amount: found ? found.remaining_amount : 0,
                                                        }));
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih termin...</option>
                                                    {payTarget.terms.map((t) => (
                                                        <option key={t.id} value={t.id}>
                                                            {t.name} · Sisa {formatRp(t.remaining_amount)}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>

                                        {selectedPayTerm && (
                                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-[11.5px] text-slate-500">
                                                <span className="font-num">
                                                    Nilai <strong className="text-slate-700">{formatRp(selectedPayTerm.amount)}</strong> · Dibayar{' '}
                                                    <strong className="text-slate-700">{formatRp(selectedPayTerm.paid_amount)}</strong> · Sisa{' '}
                                                    <strong className="text-slate-700">{formatRp(selectedPayTerm.remaining_amount)}</strong>
                                                </span>
                                                {getTermStatusPill(selectedPayTerm.status)}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Card 2: Rincian Pembayaran */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Rincian Pembayaran</h4>
                                    </div>
                                    <SectionBadge remaining={payCard2Missing} />
                                </div>

                                <div className="space-y-3">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Tanggal Pembayaran <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                value={payForm.data.payment_date}
                                                onChange={(v) => payForm.setData('payment_date', v)}
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Sumber Dana (Kas/Bank) <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={payForm.data.account_id}
                                                    onChange={(e) => payForm.setData('account_id', e.target.value)}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih rekening sumber dana...</option>
                                                    {accounts.map((a) => (
                                                        <option key={a.id} value={a.id}>
                                                            {a.name} ({formatRp(a.balance)})
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Nominal Pembayaran <span className="text-rose-500">*</span>
                                        </label>
                                        <RupiahInput
                                            required
                                            value={payForm.data.amount}
                                            onValueChange={(val) => payForm.setData('amount', val)}
                                            className={INPUT_CLASS}
                                        />
                                        {selectedPayTerm && (
                                            <p className="mt-1 text-[11px] text-slate-400">
                                                Sisa tagihan termin:{' '}
                                                <span className="font-num font-semibold text-slate-500">
                                                    {formatRp(selectedPayTerm.remaining_amount)}
                                                </span>
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card 3: Keterangan & Multi-Foto Bukti Transfer */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <ClipboardEdit className="h-4 w-4 text-blue-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Keterangan</h4>
                                    </div>
                                    <SectionBadge optional />
                                </div>

                                <div className="space-y-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Catatan Pembayaran (Opsional)</label>
                                        <textarea
                                            rows={2}
                                            value={payForm.data.notes}
                                            onChange={(e) => payForm.setData('notes', e.target.value)}
                                            placeholder="Mis. nomor bukti transfer, keterangan pembayaran..."
                                            className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                        />
                                    </div>

                                    <div>
                                        <label className={LABEL_CLASS}>Bukti Transfer (Opsional)</label>
                                        <div
                                            onDragOver={(e) => {
                                                e.preventDefault();
                                                setProofDragActive(true);
                                            }}
                                            onDragLeave={() => setProofDragActive(false)}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                setProofDragActive(false);
                                                handleAddProofFiles(e.dataTransfer.files);
                                            }}
                                            className={cn(
                                                'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition',
                                                proofDragActive
                                                    ? 'border-blue-400 bg-blue-50/60'
                                                    : 'border-slate-200 bg-slate-50/50',
                                            )}
                                        >
                                            <ImagePlus className="mb-2 h-7 w-7 text-blue-400" />
                                            <p className="text-[12.5px] font-bold text-slate-800">Tarik file ke sini</p>
                                            <p className="mt-0.5 text-[11px] text-slate-400">
                                                PNG, JPG max 5MB · hingga 5 foto
                                            </p>
                                            <input
                                                ref={proofInputRef}
                                                type="file"
                                                multiple
                                                accept="image/png,image/jpeg,image/webp,application/pdf"
                                                onChange={(e) => {
                                                    handleAddProofFiles(e.target.files);
                                                    e.target.value = '';
                                                }}
                                                className="hidden"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => proofInputRef.current?.click()}
                                                className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                            >
                                                <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                                                Pilih File
                                            </button>
                                        </div>

                                        {proofFiles.length > 0 && (
                                            <div className="mt-2.5 flex flex-wrap gap-2">
                                                {proofFiles.map((file, idx) => (
                                                    <div
                                                        key={`pay-proof-${idx}-${file.name}`}
                                                        className="group relative h-14 w-14 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                                                    >
                                                        {file.type.startsWith('image/') && proofPreviews[idx] ? (
                                                            <img
                                                                src={proofPreviews[idx]}
                                                                alt={file.name}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : (
                                                            <div className="flex h-full w-full flex-col items-center justify-center p-1 text-center">
                                                                <FileText className="h-4 w-4 text-slate-500" />
                                                                <span className="w-full truncate text-[9px] text-slate-500">
                                                                    {file.name}
                                                                </span>
                                                            </div>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setProofFiles((prev) => prev.filter((_, i) => i !== idx))
                                                            }
                                                            className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-rose-600"
                                                        >
                                                            <X className="h-2.5 w-2.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <FormProgressRing filled={payFilledCount} total={4} />
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPaySubcontractId(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={
                                        payForm.processing ||
                                        !payForm.data.term_id ||
                                        !payForm.data.account_id ||
                                        Number(payForm.data.amount || 0) <= 0
                                    }
                                    className="font-num inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-45"
                                >
                                    {payForm.processing ? 'Memproses...' : `Bayar ${formatRp(payForm.data.amount)}`}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL 4: Edit Kontrak Sub-Kontraktor (Ref 7) */}
            {editTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            editForm.put(
                                route('construction.projects.subcontracts.update', [projectId, editTarget.id]),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setEditSubcontractId(null),
                                },
                            );
                        }}
                        className="flex max-h-[92vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Edit3 className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Edit Kontrak Sub-Kontraktor
                                    </h3>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditSubcontractId(null)}
                                aria-label="Tutup"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            {/* Card 1: Informasi Kontrak */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Info className="h-4 w-4 text-violet-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Informasi Kontrak</h4>
                                    </div>
                                    <SectionBadge remaining={editCard1Missing} />
                                </div>

                                <div className="space-y-3.5">
                                    <div className="sm:w-1/2 sm:pr-1.5">
                                        <label className={LABEL_CLASS}>
                                            Vendor Sub-Kontraktor <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <select
                                                disabled
                                                value={editForm.data.vendor_name}
                                                onChange={() => {}}
                                                className={SELECT_CLASS}
                                            >
                                                <option value={editForm.data.vendor_name}>{editForm.data.vendor_name}</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Lingkup Pekerjaan <span className="text-rose-500">*</span>
                                        </label>
                                        <textarea
                                            required
                                            rows={3}
                                            value={editForm.data.scope_title}
                                            onChange={(e) => editForm.setData('scope_title', e.target.value)}
                                            className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2.5 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Detail Finansial & Jadwal */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Detail Finansial &amp; Jadwal</h4>
                                    </div>
                                    <SectionBadge remaining={editCard2Missing} />
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Nilai Kontrak <span className="text-rose-500">*</span>
                                        </label>
                                        <RupiahInput
                                            required
                                            value={editForm.data.contract_value}
                                            onValueChange={(val) => editForm.setData('contract_value', val)}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Jenis Kontrak</label>
                                        <div className="relative">
                                            <select
                                                value={editForm.data.contract_type}
                                                onChange={(e) => editForm.setData('contract_type', e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                {Object.entries(SUBCONTRACT_TYPE_LABELS).map(([k, l]) => (
                                                    <option key={k} value={k}>
                                                        {l}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Tanggal Mulai <span className="text-rose-500">*</span>
                                        </label>
                                        <ConstructionDatePicker
                                            value={editForm.data.start_date}
                                            onChange={(v) => editForm.setData('start_date', v)}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Estimasi Selesai <span className="text-rose-500">*</span>
                                        </label>
                                        <ConstructionDatePicker
                                            value={editForm.data.end_date}
                                            onChange={(v) => editForm.setData('end_date', v)}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Card 3: Status & Progress */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-blue-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Status &amp; Progress</h4>
                                    </div>
                                    <SectionBadge optional />
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Status Kontrak</label>
                                        <div className="relative">
                                            <select
                                                value={editForm.data.status}
                                                onChange={(e) =>
                                                    editForm.setData(
                                                        'status',
                                                        e.target.value as 'active' | 'completed' | 'cancelled',
                                                    )
                                                }
                                                className={SELECT_CLASS}
                                            >
                                                <option value="active">Aktif / Sedang Berjalan</option>
                                                <option value="completed">Selesai</option>
                                                <option value="cancelled">Dibatalkan</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Progress Aktual (%)</label>
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={editForm.data.progress_percent}
                                            onChange={(e) => editForm.setData('progress_percent', e.target.value)}
                                            placeholder="0–100"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <FormProgressRing filled={editFilledCount} total={5} />
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setEditSubcontractId(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing || !editScopeFilled || !editValueFilled}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    {editForm.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL 5: Lampiran Kontrak (SPK) (Ref 8) */}
            {attachmentTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <div className="flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Edit3 className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Lampiran Kontrak (SPK)
                                    </h3>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Dokumen untuk kontrak {attachmentTarget.ref_no}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAttachmentSubcontractId(null)}
                                aria-label="Tutup"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            {/* Card 1: Unggah Dokumen */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center gap-2">
                                    <ImagePlus className="h-4 w-4 text-blue-600" />
                                    <h4 className="text-[13.5px] font-bold text-slate-900">Unggah Dokumen</h4>
                                </div>

                                <div
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setAttachDragActive(true);
                                    }}
                                    onDragLeave={() => setAttachDragActive(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setAttachDragActive(false);
                                        handleUploadAttachments(e.dataTransfer.files);
                                    }}
                                    className={cn(
                                        'flex flex-col items-center justify-center rounded-xl border border-blue-200/90 bg-sky-50/45 px-5 py-8 text-center transition',
                                        attachDragActive && 'border-blue-500 bg-sky-50',
                                    )}
                                >
                                    <UploadCloud className="mb-2.5 h-8 w-8 text-blue-500" />
                                    <p className="text-[13px] font-bold text-slate-900">Tarik file ke sini</p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        PDF, JPG, atau PNG (maks 10MB). Bisa lebih dari satu file.
                                    </p>
                                    <input
                                        ref={attachInputRef}
                                        type="file"
                                        multiple
                                        accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                                        onChange={(e) => handleUploadAttachments(e.target.files)}
                                        className="hidden"
                                    />
                                    <button
                                        type="button"
                                        disabled={uploadingAttachments}
                                        onClick={() => attachInputRef.current?.click()}
                                        className="mt-4 inline-flex h-9 items-center gap-2 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
                                    >
                                        <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                                        {uploadingAttachments ? 'Mengunggah...' : 'Pilih File'}
                                    </button>
                                </div>
                            </div>

                            {/* Card 2: Daftar Lampiran */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <ImagePlus className="h-4 w-4 text-blue-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Daftar Lampiran</h4>
                                    </div>
                                    {(attachmentTarget.attachments?.length ?? 0) > 0 && (
                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                            {attachmentTarget.attachments?.length} file
                                        </span>
                                    )}
                                </div>

                                {!attachmentTarget.attachments || attachmentTarget.attachments.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-8 text-center">
                                        <FileText className="mb-2 h-8 w-8 text-slate-300" />
                                        <p className="text-xs text-slate-400">Belum ada lampiran untuk kontrak ini.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        {attachmentTarget.attachments.map((att, idx) => {
                                            const img = isImageUrl(att.url, att.mime);
                                            return (
                                                <div
                                                    key={`${att.url}-${idx}`}
                                                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5"
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        {img ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewProof(att.url)}
                                                                className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white"
                                                            >
                                                                <img
                                                                    src={att.url}
                                                                    alt={att.name}
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            </button>
                                                        ) : (
                                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-500">
                                                                <FileText className="h-5 w-5" />
                                                            </span>
                                                        )}
                                                        <div className="min-w-0">
                                                            <p className="truncate text-[12.5px] font-semibold text-slate-800">
                                                                {att.name}
                                                            </p>
                                                            <p className="text-[11px] text-slate-400">
                                                                {formatFileSize(att.size)} · {att.uploaded_at}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex shrink-0 items-center gap-1">
                                                        {img ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewProof(att.url)}
                                                                title="Pratinjau"
                                                                className="rounded-[8px] p-1.5 text-slate-500 transition hover:bg-white hover:text-blue-600"
                                                            >
                                                                <Eye className="h-4 w-4" />
                                                            </button>
                                                        ) : (
                                                            <a
                                                                href={att.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                title="Buka PDF"
                                                                className="rounded-[8px] p-1.5 text-slate-500 transition hover:bg-white hover:text-blue-600"
                                                            >
                                                                <Eye className="h-4 w-4" />
                                                            </a>
                                                        )}
                                                        <a
                                                            href={att.url}
                                                            download={att.name}
                                                            title="Unduh"
                                                            className="rounded-[8px] p-1.5 text-slate-500 transition hover:bg-white hover:text-slate-900"
                                                        >
                                                            <Download className="h-4 w-4" />
                                                        </a>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteAttachment(idx, att)}
                                                            title="Hapus Lampiran"
                                                            className="rounded-[8px] p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-end border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setAttachmentSubcontractId(null)}
                                className="inline-flex h-9 items-center rounded-[8px] border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 6: Catat Progress */}
            {progressTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            progressForm.post(
                                route('construction.projects.subcontracts.progress.store', [projectId, progressTarget.id]),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setProgressSubcontractId(null),
                                },
                            );
                        }}
                        className="w-full max-w-[460px] overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-violet-600 shadow-2xs">
                                    <TrendingUp className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[16px] font-bold text-slate-900">Update Progress Pekerjaan</h3>
                                    <p className="text-xs text-slate-500">
                                        {progressTarget.ref_no} — {progressTarget.vendor_name}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setProgressSubcontractId(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="px-6 pb-4">
                            <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Tanggal</label>
                                        <ConstructionDatePicker
                                            value={progressForm.data.progress_date}
                                            onChange={(v) => progressForm.setData('progress_date', v)}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Progress Fisik (%)</label>
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            required
                                            value={progressForm.data.progress_percent}
                                            onChange={(e) =>
                                                progressForm.setData('progress_percent', Number(e.target.value))
                                            }
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Catatan Lapangan</label>
                                    <textarea
                                        rows={3}
                                        value={progressForm.data.notes}
                                        onChange={(e) => progressForm.setData('notes', e.target.value)}
                                        placeholder="Rincian pekerjaan yang telah selesai..."
                                        className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setProgressSubcontractId(null)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5 text-rose-500" />
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={progressForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                {progressForm.processing ? 'Menyimpan...' : 'Simpan Progress'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {previewProof && (
                <ImageLightbox
                    images={[{ url: previewProof }]}
                    onClose={() => setPreviewProof(null)}
                />
            )}
        </div>
    );
}
