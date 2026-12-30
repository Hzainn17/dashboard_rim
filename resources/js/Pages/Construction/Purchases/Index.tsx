import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ArrowLeft,
    Camera,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Edit3,
    Eye,
    FileText,
    FolderOpen,
    Image as ImageIcon,
    ImagePlus,
    Layers,
    MoreHorizontal,
    Package,
    Pencil,
    Plus,
    Receipt,
    Search,
    ShoppingBag,
    ShoppingCart,
    Store,
    Trash2,
    UploadCloud,
    Wallet,
    X,
} from 'lucide-react';
import { ImageLightbox } from '@/Components/ImageLightbox';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp, PAYMENT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface OptionProject {
    id: number;
    code: string;
    name: string;
}

interface OptionSupplier {
    id: number;
    code: string;
    name: string;
    category: string;
}

interface OptionMaterial {
    id: number;
    code: string;
    name: string;
    category: string;
    unit: string;
    default_price: number;
}

interface OptionAccount {
    id: number;
    code: string;
    name: string;
    account_type: string;
    balance: number;
}

interface PurchaseItemRow {
    id: number;
    material_name: string;
    category: string;
    quantity: number;
    unit: string;
    unit_price: number;
    discount_amount: number;
    total_price: number;
}

interface PurchaseRecord {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    supplier_id: number | null;
    supplier_name: string;
    account_id: number | null;
    account_name: string | null;
    purchase_date: string;
    purchase_date_formatted: string;
    invoice_number: string | null;
    payment_type: 'cash' | 'credit';
    payment_status: string;
    due_date: string | null;
    subtotal: number;
    discount_amount: number;
    total_amount: number;
    paid_amount: number;
    remaining_amount: number;
    notes: string | null;
    receipt_url: string | null;
    receipt_urls: string[];
    payments: Array<{
        id: string;
        label: string;
        payment_date: string;
        amount: number;
        account_name: string;
        proof_url: string | null;
    }>;
    items_count: number;
    items: PurchaseItemRow[];
}

interface PosItem {
    material_id: string;
    material_name: string;
    category: string;
    quantity: number;
    unit: string;
    unit_price: number;
    discount_type: 'fixed' | 'percent';
    discount_value: number;
}

interface BulkItemDraft {
    material_name: string;
    category: string;
    quantity: number;
    unit: string;
    unit_price: number;
    discount_amount: number;
}

interface BulkRow {
    uid: string;
    project_id: string;
    purchase_date: string;
    supplier_id: string;
    supplier_name: string;
    invoice_number: string;
    payment_type: 'cash' | 'credit';
    account_id: string;
    due_date: string;
    notes: string;
    receipt: File | null;
    receiptPreview: string | null;
    items: BulkItemDraft[];
}

interface SavedDraft {
    id: string;
    kind: 'pos' | 'bulk';
    saved_at: string;
    project_label: string;
    supplier_label: string;
    items_count: number;
    total_value: number;
    payload: Record<string, unknown>;
}

interface Props extends PageProps {
    canViewFinancials: boolean;
    todayIso: string;
    projects: OptionProject[];
    suppliers: OptionSupplier[];
    materials: OptionMaterial[];
    accounts: OptionAccount[];
    purchases: PurchaseRecord[];
}

const DRAFT_STORAGE_KEY = 'rim_construction_purchase_drafts_v1';

const UNIT_OPTIONS = [
    'Sak',
    'Batang',
    'Lembar',
    'Kg',
    'M3',
    'M2',
    'M',
    'Unit',
    'Pcs',
    'Roll',
    'Kaleng',
    'Dus',
    'Set',
    'Rit',
    'Ls',
];

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const SELECT_CLASS =
    'h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';

function calcPosItemDiscount(item: PosItem): number {
    const gross = Math.round(Number(item.quantity || 0) * Number(item.unit_price || 0));
    if (item.discount_type === 'percent') {
        return Math.min(gross, Math.round((gross * Math.min(100, Math.max(0, Number(item.discount_value || 0)))) / 100));
    }
    return Math.min(gross, Math.max(0, Math.round(Number(item.discount_value || 0))));
}

function calcPosItemTotal(item: PosItem): number {
    const gross = Math.round(Number(item.quantity || 0) * Number(item.unit_price || 0));
    return Math.max(0, gross - calcPosItemDiscount(item));
}

function calcBulkRowTotal(row: BulkRow): number {
    return row.items.reduce(
        (sum, it) =>
            sum +
            Math.max(
                0,
                Math.round(Number(it.quantity || 0) * Number(it.unit_price || 0)) - Number(it.discount_amount || 0),
            ),
        0,
    );
}

function isBulkRowReady(row: BulkRow): boolean {
    const hasItems = row.items.some((it) => it.material_name.trim() !== '' && Number(it.quantity || 0) > 0 && Number(it.unit_price || 0) > 0);
    const hasAccountIfCash = row.payment_type === 'credit' || Boolean(row.account_id);
    return Boolean(row.project_id) && Boolean(row.purchase_date) && hasItems && hasAccountIfCash;
}

function formatDateSlash(iso: string): string {
    const parts = iso.split('-');
    if (parts.length !== 3) {
        return iso;
    }
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function isImageUrl(url: string): boolean {
    return /\.(png|jpe?g|webp|gif)$/i.test(url.split('?')[0] || '');
}

function EditFileThumb({ file, onRemove }: { file: File; onRemove: () => void }) {
    const [preview, setPreview] = useState<string | null>(null);
    const isImg = file.type.startsWith('image/');

    useEffect(() => {
        if (!isImg) {
            setPreview(null);
            return;
        }
        const url = URL.createObjectURL(file);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [file, isImg]);

    return (
        <div
            title={file.name}
            className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-blue-200 bg-blue-50/40"
        >
            {isImg && preview ? (
                <img src={preview} alt={file.name} className="h-full w-full object-cover" />
            ) : (
                <div className="flex flex-col items-center px-1 text-center">
                    <FileText className="h-6 w-6 text-rose-500" />
                    <span className="mt-1 line-clamp-1 max-w-[68px] text-[9px] font-medium text-slate-600">
                        {file.name}
                    </span>
                </div>
            )}
            <button
                type="button"
                onClick={onRemove}
                aria-label={`Hapus ${file.name}`}
                className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs transition hover:bg-rose-700"
            >
                <X className="h-3 w-3" />
            </button>
        </div>
    );
}

function makeUid(): string {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadDrafts(): SavedDraft[] {
    try {
        const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
        if (!raw) {
            return [];
        }
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveDrafts(drafts: SavedDraft[]) {
    try {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(drafts.slice(0, 20)));
    } catch {
        // Ignore storage quota errors
    }
}

export default function ConstructionPurchasesIndex({
    todayIso,
    projects,
    suppliers,
    materials,
    accounts,
    purchases,
}: Props) {
    const [mode, setMode] = useState<'main' | 'bulk'>('main');
    const [tab, setTab] = useState<'pos' | 'history'>('pos');

    // Drafts state (localStorage)
    const [drafts, setDrafts] = useState<SavedDraft[]>([]);
    const [draftModalOpen, setDraftModalOpen] = useState(false);

    useEffect(() => {
        setDrafts(loadDrafts());
    }, []);

    // ===== TAB 1: POS FORM STATE =====
    const [posProjectId, setPosProjectId] = useState('');
    const [posPaymentType, setPosPaymentType] = useState<'cash' | 'credit'>('cash');
    const [posSupplierId, setPosSupplierId] = useState('');
    const [posSupplierName, setPosSupplierName] = useState('');
    const [posManualSupplier, setPosManualSupplier] = useState(suppliers.length === 0);
    const [posDate, setPosDate] = useState(todayIso);
    const [posInvoice, setPosInvoice] = useState('');
    const [posNotes, setPosNotes] = useState('');
    const [posDiscountType, setPosDiscountType] = useState<'fixed' | 'percent'>('fixed');
    const [posDiscountValue, setPosDiscountValue] = useState(0);
    const [posItems, setPosItems] = useState<PosItem[]>([]);

    // Quick-add row state
    const [qaMaterialId, setQaMaterialId] = useState('');
    const [qaMaterialName, setQaMaterialName] = useState('');
    const [qaManualMaterial, setQaManualMaterial] = useState(materials.length === 0);
    const [qaCategory, setQaCategory] = useState('Material');
    const [qaQty, setQaQty] = useState(1);
    const [qaUnit, setQaUnit] = useState('');
    const [qaPrice, setQaPrice] = useState(0);
    const [qaDiscType, setQaDiscType] = useState<'fixed' | 'percent'>('fixed');
    const [qaDiscVal, setQaDiscVal] = useState(0);

    // Confirmation & Multi-photo popup state
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [confirmAccountId, setConfirmAccountId] = useState(accounts[0]?.id ? String(accounts[0].id) : '');
    const [confirmPaidAmount, setConfirmPaidAmount] = useState(0);
    const [confirmDueDate, setConfirmDueDate] = useState('');
    const [confirmReceipts, setConfirmReceipts] = useState<File[]>([]);
    const [confirmPreviews, setConfirmPreviews] = useState<string[]>([]);
    const [confirmDragActive, setConfirmDragActive] = useState(false);
    const [posSubmitting, setPosSubmitting] = useState(false);
    const confirmFileRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        const urls = confirmReceipts.map((f) => URL.createObjectURL(f));
        setConfirmPreviews(urls);
        return () => urls.forEach((u) => URL.revokeObjectURL(u));
    }, [confirmReceipts]);

    const posSubtotal = useMemo(
        () => posItems.reduce((sum, it) => sum + calcPosItemTotal(it), 0),
        [posItems],
    );
    const posDiscountAmt = useMemo(() => {
        if (posDiscountType === 'percent') {
            return Math.min(posSubtotal, Math.round((posSubtotal * Math.min(100, Math.max(0, posDiscountValue))) / 100));
        }
        return Math.min(posSubtotal, Math.max(0, Math.round(posDiscountValue)));
    }, [posSubtotal, posDiscountType, posDiscountValue]);
    const posTotal = Math.max(0, posSubtotal - posDiscountAmt);

    // Auto-save POS draft in localStorage (debounced)
    useEffect(() => {
        const hasMeaningfulData = posItems.length > 0 || Boolean(posSupplierName.trim());
        if (!hasMeaningfulData) {
            return;
        }
        const timer = window.setTimeout(() => {
            const proj = projects.find((p) => String(p.id) === posProjectId);
            const autoDraft: SavedDraft = {
                id: 'pos-auto',
                kind: 'pos',
                saved_at: new Date().toLocaleString('id-ID', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                }),
                project_label: proj ? `${proj.code} · ${proj.name}` : 'Belum pilih proyek',
                supplier_label: posSupplierName.trim() || 'Belum pilih supplier',
                items_count: posItems.length,
                total_value: posTotal,
                payload: {
                    posProjectId,
                    posPaymentType,
                    posSupplierId,
                    posSupplierName,
                    posManualSupplier,
                    posDate,
                    posInvoice,
                    posNotes,
                    posDiscountType,
                    posDiscountValue,
                    posItems,
                },
            };
            setDrafts((prev) => {
                const next = [autoDraft, ...prev.filter((d) => d.id !== 'pos-auto')];
                saveDrafts(next);
                return next;
            });
        }, 700);
        return () => window.clearTimeout(timer);
    }, [
        posProjectId,
        posPaymentType,
        posSupplierId,
        posSupplierName,
        posManualSupplier,
        posDate,
        posInvoice,
        posNotes,
        posDiscountType,
        posDiscountValue,
        posItems,
        posTotal,
        projects,
    ]);

    const handleAddPosItem = () => {
        const name = qaMaterialName.trim();
        if (!name || qaQty <= 0) {
            return;
        }
        setPosItems((prev) => [
            ...prev,
            {
                material_id: qaMaterialId,
                material_name: name,
                category: qaCategory || 'Material',
                quantity: qaQty,
                unit: qaUnit || 'Pcs',
                unit_price: Math.max(0, Math.round(qaPrice)),
                discount_type: qaDiscType,
                discount_value: Math.max(0, qaDiscVal),
            },
        ]);
        setQaMaterialId('');
        setQaMaterialName('');
        setQaQty(1);
        setQaUnit('');
        setQaPrice(0);
        setQaDiscVal(0);
    };

    const resetPosForm = () => {
        setPosProjectId('');
        setPosPaymentType('cash');
        setPosSupplierId('');
        setPosSupplierName('');
        setPosManualSupplier(suppliers.length === 0);
        setPosDate(todayIso);
        setPosInvoice('');
        setPosNotes('');
        setPosDiscountType('fixed');
        setPosDiscountValue(0);
        setPosItems([]);
        setQaMaterialId('');
        setQaMaterialName('');
        setQaQty(1);
        setQaUnit('');
        setQaPrice(0);
        setQaDiscVal(0);
        setDrafts((prev) => {
            const next = prev.filter((d) => d.id !== 'pos-auto');
            saveDrafts(next);
            return next;
        });
    };

    const openPaymentConfirm = () => {
        if (!posProjectId || !posSupplierName.trim() || posItems.length === 0 || posTotal <= 0) {
            return;
        }
        setConfirmAccountId(accounts[0]?.id ? String(accounts[0].id) : '');
        setConfirmPaidAmount(posPaymentType === 'cash' ? posTotal : 0);
        setConfirmDueDate('');
        setConfirmReceipts([]);
        setConfirmOpen(true);
    };

    const submitPosConfirmed = (e: React.FormEvent) => {
        e.preventDefault();
        setPosSubmitting(true);
        const fd = new FormData();
        fd.append('project_id', posProjectId);
        if (posSupplierId) {
            fd.append('supplier_id', posSupplierId);
        }
        fd.append('supplier_name', posSupplierName.trim());
        fd.append('purchase_date', posDate);
        if (posInvoice.trim()) {
            fd.append('invoice_number', posInvoice.trim());
        }
        fd.append('payment_type', posPaymentType);
        fd.append('paid_amount', String(Math.max(0, Math.round(confirmPaidAmount))));
        if (confirmAccountId && (posPaymentType === 'cash' || confirmPaidAmount > 0)) {
            fd.append('account_id', confirmAccountId);
        }
        if (confirmDueDate) {
            fd.append('due_date', confirmDueDate);
        }
        fd.append('discount_type', posDiscountType);
        fd.append('discount_value', String(posDiscountValue || 0));
        if (posNotes.trim()) {
            fd.append('notes', posNotes.trim());
        }
        confirmReceipts.slice(0, 5).forEach((file) => {
            fd.append('receipts[]', file);
        });
        posItems.forEach((it, idx) => {
            if (it.material_id) {
                fd.append(`items[${idx}][material_id]`, it.material_id);
            }
            fd.append(`items[${idx}][material_name]`, it.material_name);
            fd.append(`items[${idx}][category]`, it.category || 'Material');
            fd.append(`items[${idx}][quantity]`, String(it.quantity));
            fd.append(`items[${idx}][unit]`, it.unit || 'Pcs');
            fd.append(`items[${idx}][unit_price]`, String(Math.round(it.unit_price)));
            fd.append(`items[${idx}][discount_amount]`, String(calcPosItemDiscount(it)));
        });

        router.post(route('construction.purchases.store'), fd, {
            preserveScroll: true,
            onSuccess: () => {
                setConfirmOpen(false);
                resetPosForm();
                setTab('history');
            },
            onFinish: () => setPosSubmitting(false),
        });
    };

    // ===== TAB 2: RIWAYAT PEMBELIAN STATE =====
    const [supplierFilter, setSupplierFilter] = useState('all');
    const [dateFilter, setDateFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);

    const [detailPurchaseId, setDetailPurchaseId] = useState<number | null>(null);
    const [detailModalTab, setDetailModalTab] = useState<'items' | 'payments' | 'photos'>('items');
    const [editPurchaseId, setEditPurchaseId] = useState<number | null>(null);
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    const [rowMenu, setRowMenu] = useState<{ id: number; top: number; left: number } | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!rowMenu) {
            return;
        }
        const close = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setRowMenu(null);
            }
        };
        const closeOnKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setRowMenu(null);
            }
        };
        const closeOnScroll = () => setRowMenu(null);
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', closeOnKey);
        window.addEventListener('scroll', closeOnScroll, true);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', closeOnKey);
            window.removeEventListener('scroll', closeOnScroll, true);
        };
    }, [rowMenu]);

    const detailPurchase = useMemo(
        () => purchases.find((p) => p.id === detailPurchaseId) ?? null,
        [purchases, detailPurchaseId],
    );
    const editPurchase = useMemo(
        () => purchases.find((p) => p.id === editPurchaseId) ?? null,
        [purchases, editPurchaseId],
    );

    // Edit Modal state
    const [editSupplierId, setEditSupplierId] = useState('');
    const [editSupplierName, setEditSupplierName] = useState('');
    const [editDate, setEditDate] = useState(todayIso);
    const [editInvoice, setEditInvoice] = useState('');
    const [editAccountId, setEditAccountId] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [editDiscountType, setEditDiscountType] = useState<'fixed' | 'percent'>('fixed');
    const [editDiscountValue, setEditDiscountValue] = useState(0);
    const [editNotes, setEditNotes] = useState('');
    const [editExistingReceipts, setEditExistingReceipts] = useState<string[]>([]);
    const [editNewReceipts, setEditNewReceipts] = useState<File[]>([]);
    const [editError, setEditError] = useState<string | null>(null);
    const [editDragOver, setEditDragOver] = useState(false);
    const editFileInputRef = useRef<HTMLInputElement | null>(null);
    const [editItems, setEditItems] = useState<Array<{
        material_name: string;
        category: string;
        quantity: number;
        unit: string;
        unit_price: number;
        discount_amount: number;
    }>>([]);
    const [editSubmitting, setEditSubmitting] = useState(false);

    const editSubtotal = useMemo(
        () =>
            editItems.reduce(
                (sum, it) =>
                    sum +
                    Math.max(
                        0,
                        Math.round(Number(it.quantity || 0) * Number(it.unit_price || 0)) -
                            Number(it.discount_amount || 0),
                    ),
                0,
            ),
        [editItems],
    );

    const editDiscountAmount = useMemo(() => {
        if (editDiscountType === 'percent') {
            return Math.min(
                editSubtotal,
                Math.round((editSubtotal * Math.min(100, Math.max(0, Number(editDiscountValue || 0)))) / 100),
            );
        }
        return Math.min(editSubtotal, Math.max(0, Math.round(Number(editDiscountValue || 0))));
    }, [editSubtotal, editDiscountType, editDiscountValue]);

    const editGrandTotal = Math.max(0, editSubtotal - editDiscountAmount);

    const appendEditFiles = (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) {
            return;
        }
        const incoming = Array.from(fileList);
        const remainingSlots = Math.max(0, 5 - (editExistingReceipts.length + editNewReceipts.length));
        if (remainingSlots <= 0) {
            setEditError('Maksimal 5 lampiran foto/PDF per transaksi pembelian.');
            return;
        }
        const valid: File[] = [];
        let rejectedSize = false;
        let rejectedType = false;
        for (const f of incoming) {
            const okType = /^(image\/(jpeg|png|webp)|application\/pdf)$/i.test(f.type) || /\.(jpe?g|png|webp|pdf)$/i.test(f.name);
            if (!okType) {
                rejectedType = true;
                continue;
            }
            if (f.size > 5 * 1024 * 1024) {
                rejectedSize = true;
                continue;
            }
            valid.push(f);
        }
        if (rejectedType) {
            setEditError('Format file harus JPG, PNG, WEBP, atau PDF.');
        } else if (rejectedSize) {
            setEditError('Ukuran tiap file maksimal 5 MB.');
        } else if (valid.length > remainingSlots) {
            setEditError(`Hanya ${remainingSlots} file lagi yang dapat ditambahkan (maks. 5 file).`);
        } else {
            setEditError(null);
        }
        if (valid.length > 0) {
            setEditNewReceipts((prev) => [...prev, ...valid.slice(0, remainingSlots)]);
        }
    };

    const openEditPurchase = (p: PurchaseRecord) => {
        setEditSupplierId(p.supplier_id ? String(p.supplier_id) : '');
        setEditSupplierName(p.supplier_name);
        setEditDate(p.purchase_date);
        setEditInvoice(p.invoice_number ?? '');
        setEditAccountId(p.account_id ? String(p.account_id) : (accounts[0]?.id ? String(accounts[0].id) : ''));
        setEditDueDate(p.due_date ?? '');
        setEditDiscountType('fixed');
        setEditDiscountValue(p.discount_amount || 0);
        setEditNotes(p.notes ?? '');
        setEditExistingReceipts(p.receipt_urls?.length ? p.receipt_urls : p.receipt_url ? [p.receipt_url] : []);
        setEditNewReceipts([]);
        setEditError(null);
        setEditDragOver(false);
        setEditItems(
            p.items.map((it) => ({
                material_name: it.material_name,
                category: it.category || 'Material',
                quantity: it.quantity,
                unit: it.unit,
                unit_price: it.unit_price,
                discount_amount: it.discount_amount,
            })),
        );
        setEditPurchaseId(p.id);
    };

    const submitEditPurchase = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editPurchase || editItems.length === 0) {
            return;
        }
        setEditError(null);
        setEditSubmitting(true);
        const fd = new FormData();
        fd.append('_method', 'put');
        if (editSupplierId) {
            fd.append('supplier_id', editSupplierId);
        }
        fd.append('supplier_name', editSupplierName.trim());
        fd.append('purchase_date', editDate);
        fd.append('invoice_number', editInvoice.trim());
        if (editPurchase.payment_type === 'cash' && editAccountId) {
            fd.append('account_id', editAccountId);
        }
        if (editPurchase.payment_type === 'credit' && editDueDate) {
            fd.append('due_date', editDueDate);
        }
        fd.append('discount_type', editDiscountType);
        fd.append('discount_value', String(editDiscountValue || 0));
        fd.append('notes', editNotes.trim());
        editExistingReceipts.forEach((url) => fd.append('existing_receipt_urls[]', url));
        editNewReceipts.forEach((file) => fd.append('receipts[]', file));
        editItems.forEach((it, idx) => {
            fd.append(`items[${idx}][material_name]`, it.material_name);
            fd.append(`items[${idx}][category]`, it.category || 'Material');
            fd.append(`items[${idx}][quantity]`, String(it.quantity));
            fd.append(`items[${idx}][unit]`, it.unit || 'Pcs');
            fd.append(`items[${idx}][unit_price]`, String(Math.round(it.unit_price)));
            fd.append(`items[${idx}][discount_amount]`, String(Math.round(it.discount_amount || 0)));
        });
        router.post(route('construction.purchases.update', editPurchase.id), fd, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => setEditPurchaseId(null),
            onError: (errors) => {
                const firstErr = Object.values(errors)[0];
                setEditError(typeof firstErr === 'string' ? firstErr : 'Gagal menyimpan perubahan. Periksa kembali isian Anda.');
            },
            onFinish: () => setEditSubmitting(false),
        });
    };

    const supplierNamesInHistory = useMemo(
        () => Array.from(new Set(purchases.map((p) => p.supplier_name))).sort(),
        [purchases],
    );

    const filteredPurchases = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return purchases.filter((p) => {
            if (supplierFilter !== 'all' && p.supplier_name !== supplierFilter) {
                return false;
            }
            if (dateFilter && p.purchase_date !== dateFilter) {
                return false;
            }
            if (statusFilter !== 'all' && p.payment_status !== statusFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                p.ref_no.toLowerCase().includes(q) ||
                (p.invoice_number ?? '').toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                p.project_name.toLowerCase().includes(q) ||
                p.supplier_name.toLowerCase().includes(q)
            );
        });
    }, [purchases, supplierFilter, dateFilter, statusFilter, searchQuery]);

    const totalPages = Math.max(1, Math.ceil(filteredPurchases.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedPurchases = filteredPurchases.slice((currentPage - 1) * perPage, currentPage * perPage);

    const openRowMenu = (e: React.MouseEvent<HTMLButtonElement>, purchaseId: number) => {
        e.stopPropagation();
        if (rowMenu?.id === purchaseId) {
            setRowMenu(null);
            return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const menuW = 190;
        const menuH = 140;
        const top = window.innerHeight - rect.bottom < menuH ? Math.max(8, rect.top - menuH - 4) : rect.bottom + 6;
        const left = Math.max(8, Math.min(window.innerWidth - menuW - 12, rect.right - menuW));
        setRowMenu({ id: purchaseId, top, left });
    };

    const rowMenuPurchase = useMemo(
        () => (rowMenu ? purchases.find((p) => p.id === rowMenu.id) ?? null : null),
        [rowMenu, purchases],
    );

    const getStatusPill = (status: string) => {
        if (status === 'paid') {
            return (
                <span className="inline-flex items-center rounded-md bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    Paid
                </span>
            );
        }
        if (status === 'partial') {
            return (
                <span className="inline-flex items-center rounded-md bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    Partial
                </span>
            );
        }
        return (
            <span className="inline-flex items-center rounded-md bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                Unpaid
            </span>
        );
    };

    // ===== BULK INPUT STATE =====
    const makeEmptyBulkRow = (overrides?: Partial<BulkRow>): BulkRow => ({
        uid: makeUid(),
        project_id: '',
        purchase_date: todayIso,
        supplier_id: '',
        supplier_name: '',
        invoice_number: '',
        payment_type: 'cash',
        account_id: '',
        due_date: '',
        notes: '',
        receipt: null,
        receiptPreview: null,
        items: [{ material_name: '', category: 'Material', quantity: 1, unit: 'Pcs', unit_price: 0, discount_amount: 0 }],
        ...overrides,
    });

    const [bulkRows, setBulkRows] = useState<BulkRow[]>([makeEmptyBulkRow()]);
    const [expandedBulkUid, setExpandedBulkUid] = useState<string | null>(null);
    const [bulkSubmitting, setBulkSubmitting] = useState(false);

    // Upload Banyak Foto Nota modal
    const [multiPhotoOpen, setMultiPhotoOpen] = useState(false);
    const [multiFiles, setMultiFiles] = useState<File[]>([]);
    const [multiPreviews, setMultiPreviews] = useState<string[]>([]);
    const [multiDragActive, setMultiDragActive] = useState(false);
    const multiInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        const urls = multiFiles.map((f) => URL.createObjectURL(f));
        setMultiPreviews(urls);
        return () => urls.forEach((u) => URL.revokeObjectURL(u));
    }, [multiFiles]);

    const readyBulkRows = useMemo(() => bulkRows.filter(isBulkRowReady), [bulkRows]);
    const bulkTotalItems = useMemo(
        () => readyBulkRows.reduce((sum, r) => sum + r.items.filter((i) => i.material_name.trim() !== '').length, 0),
        [readyBulkRows],
    );
    const bulkGrandTotal = useMemo(
        () => readyBulkRows.reduce((sum, r) => sum + calcBulkRowTotal(r), 0),
        [readyBulkRows],
    );

    const updateBulkRow = (uid: string, patch: Partial<BulkRow>) => {
        setBulkRows((prev) => prev.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
    };

    const handleAttachSingleBulkPhoto = (uid: string, fileList: FileList | null) => {
        const file = fileList?.[0];
        if (!file) {
            return;
        }
        const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
        updateBulkRow(uid, { receipt: file, receiptPreview: preview });
    };

    const handleAddMultiPhotosToRows = () => {
        if (multiFiles.length === 0) {
            return;
        }
        const newRows = multiFiles.map((file) =>
            makeEmptyBulkRow({
                receipt: file,
                receiptPreview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
            }),
        );
        setBulkRows((prev) => {
            const isSingleEmpty =
                prev.length === 1 &&
                !prev[0].receipt &&
                !prev[0].supplier_name &&
                prev[0].items.every((i) => !i.material_name.trim() && i.unit_price === 0);
            return isSingleEmpty ? newRows : [...prev, ...newRows];
        });
        setExpandedBulkUid(newRows[0]?.uid ?? null);
        setMultiFiles([]);
        setMultiPhotoOpen(false);
    };

    const handleSaveBulkDraft = () => {
        const draft: SavedDraft = {
            id: `bulk-${makeUid()}`,
            kind: 'bulk',
            saved_at: new Date().toLocaleString('id-ID', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
            }),
            project_label: `${bulkRows.length} baris nota`,
            supplier_label: bulkRows.map((r) => r.supplier_name).filter(Boolean).join(', ') || 'Draft Bulk Input',
            items_count: bulkRows.reduce((s, r) => s + r.items.length, 0),
            total_value: bulkRows.reduce((s, r) => s + calcBulkRowTotal(r), 0),
            payload: {
                rows: bulkRows.map(({ receipt: _r, receiptPreview: _p, ...rest }) => rest),
            },
        };
        setDrafts((prev) => {
            const next = [draft, ...prev];
            saveDrafts(next);
            return next;
        });
        setDraftModalOpen(true);
    };

    const handleLoadDraft = (d: SavedDraft) => {
        if (d.kind === 'pos') {
            const p = d.payload as Record<string, any>;
            setPosProjectId(p.posProjectId ?? '');
            setPosPaymentType(p.posPaymentType ?? 'cash');
            setPosSupplierId(p.posSupplierId ?? '');
            setPosSupplierName(p.posSupplierName ?? '');
            setPosManualSupplier(Boolean(p.posManualSupplier));
            setPosDate(p.posDate ?? todayIso);
            setPosInvoice(p.posInvoice ?? '');
            setPosNotes(p.posNotes ?? '');
            setPosDiscountType(p.posDiscountType ?? 'fixed');
            setPosDiscountValue(Number(p.posDiscountValue ?? 0));
            setPosItems(Array.isArray(p.posItems) ? p.posItems : []);
            setMode('main');
            setTab('pos');
        } else {
            const p = d.payload as { rows?: Array<Omit<BulkRow, 'receipt' | 'receiptPreview'>> };
            const loaded = (p.rows ?? []).map((r) => ({ ...r, receipt: null, receiptPreview: null }));
            if (loaded.length > 0) {
                setBulkRows(loaded);
                setExpandedBulkUid(loaded[0].uid);
            }
            setMode('bulk');
        }
        setDraftModalOpen(false);
    };

    const handleDeleteDraft = (id: string) => {
        setDrafts((prev) => {
            const next = prev.filter((d) => d.id !== id);
            saveDrafts(next);
            return next;
        });
    };

    const handleSubmitBulk = () => {
        if (readyBulkRows.length === 0) {
            return;
        }
        setBulkSubmitting(true);
        const fd = new FormData();
        readyBulkRows.forEach((row, idx) => {
            fd.append(`rows[${idx}][project_id]`, row.project_id);
            fd.append(`rows[${idx}][purchase_date]`, row.purchase_date);
            if (row.supplier_id) {
                fd.append(`rows[${idx}][supplier_id]`, row.supplier_id);
            }
            fd.append(`rows[${idx}][supplier_name]`, row.supplier_name.trim() || 'Supplier');
            if (row.invoice_number.trim()) {
                fd.append(`rows[${idx}][invoice_number]`, row.invoice_number.trim());
            }
            fd.append(`rows[${idx}][payment_type]`, row.payment_type);
            if (row.account_id && row.payment_type === 'cash') {
                fd.append(`rows[${idx}][account_id]`, row.account_id);
            }
            if (row.due_date && row.payment_type === 'credit') {
                fd.append(`rows[${idx}][due_date]`, row.due_date);
            }
            if (row.notes.trim()) {
                fd.append(`rows[${idx}][notes]`, row.notes.trim());
            }
            if (row.receipt) {
                fd.append(`rows[${idx}][receipt]`, row.receipt);
            }
            const validItems = row.items.filter((it) => it.material_name.trim() !== '' && Number(it.quantity || 0) > 0);
            validItems.forEach((it, itemIdx) => {
                fd.append(`rows[${idx}][items][${itemIdx}][material_name]`, it.material_name.trim());
                fd.append(`rows[${idx}][items][${itemIdx}][category]`, it.category || 'Material');
                fd.append(`rows[${idx}][items][${itemIdx}][quantity]`, String(it.quantity));
                fd.append(`rows[${idx}][items][${itemIdx}][unit]`, it.unit || 'Pcs');
                fd.append(`rows[${idx}][items][${itemIdx}][unit_price]`, String(Math.round(it.unit_price)));
                fd.append(`rows[${idx}][items][${itemIdx}][discount_amount]`, String(Math.round(it.discount_amount || 0)));
            });
        });

        router.post(route('construction.purchases.bulk'), fd, {
            preserveScroll: true,
            onSuccess: () => {
                setBulkRows([makeEmptyBulkRow()]);
                setExpandedBulkUid(null);
                setMode('main');
                setTab('history');
            },
            onFinish: () => setBulkSubmitting(false),
        });
    };

    const selectedPosProject = projects.find((p) => String(p.id) === posProjectId);

    return (
        <ConstructionShell
            activeNav="purchases"
            searchQuery={searchQuery}
            onSearchChange={(val) => {
                setSearchQuery(val);
                setPage(1);
            }}
            searchPlaceholder="Cari kode, no. nota, proyek, atau supplier..."
        >
            <Head title="Pembelian — RIM Konstruksi" />

            {mode === 'bulk' ? (
                /* ===== BULK INPUT PEMBELIAN (Ref Gambar 7) ===== */
                <div className="space-y-5">
                    <div className="flex items-start gap-3">
                        <button
                            type="button"
                            onClick={() => setMode('main')}
                            aria-label="Kembali ke Pembelian"
                            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Bulk Input Pembelian
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Catat banyak nota pembelian sekaligus, lalu simpan dalam satu kali proses.
                            </p>
                        </div>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                    <Layers className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-[14.5px] font-bold text-slate-900">Daftar Nota</h2>
                                    <p className="text-[11.5px] text-slate-400">Satu baris = satu nota</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setMultiPhotoOpen(true)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/40 hover:text-blue-700"
                            >
                                <ImagePlus className="h-3.5 w-3.5 text-slate-500" />
                                Upload Banyak Foto
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[960px] text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="w-16 px-4 py-3 text-center">Foto</th>
                                        <th className="w-40 px-2 py-3">Tanggal</th>
                                        <th className="w-44 px-2 py-3">Proyek</th>
                                        <th className="px-3 py-3">Suplier · No. Nota</th>
                                        <th className="w-28 px-2 py-3">Bayar</th>
                                        <th className="w-44 px-2 py-3">Rekening / Jatuh Tempo</th>
                                        <th className="w-28 px-3 py-3 text-right">Total</th>
                                        <th className="w-20 px-2 py-3">Status</th>
                                        <th className="w-16 px-3 py-3" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {bulkRows.map((row) => {
                                        const isExpanded = expandedBulkUid === row.uid;
                                        const rowTotal = calcBulkRowTotal(row);
                                        const ready = isBulkRowReady(row);
                                        return (
                                            <React.Fragment key={row.uid}>
                                                <tr
                                                    className={cn(
                                                        'transition hover:bg-slate-50/60',
                                                        isExpanded && 'bg-sky-50/35',
                                                    )}
                                                >
                                                    <td className="px-4 py-3 text-center">
                                                        {row.receiptPreview ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => setLightboxUrl(row.receiptPreview)}
                                                                className="mx-auto block h-9 w-9 overflow-hidden rounded-[8px] border border-slate-200"
                                                                title="Lihat foto nota"
                                                            >
                                                                <img
                                                                    src={row.receiptPreview}
                                                                    alt="Nota"
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            </button>
                                                        ) : (
                                                            <label className="mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-[8px] border border-dashed border-slate-300 bg-slate-50 text-slate-400 transition hover:border-blue-400 hover:text-blue-600">
                                                                <Camera className="h-4 w-4" />
                                                                <input
                                                                    type="file"
                                                                    accept="image/jpeg,image/png,image/webp,application/pdf"
                                                                    onChange={(e) => {
                                                                        handleAttachSingleBulkPhoto(row.uid, e.target.files);
                                                                        e.target.value = '';
                                                                    }}
                                                                    className="hidden"
                                                                />
                                                            </label>
                                                        )}
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <ConstructionDatePicker
                                                            value={row.purchase_date}
                                                            onChange={(v) => updateBulkRow(row.uid, { purchase_date: v })}
                                                        />
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <div className="relative">
                                                            <select
                                                                value={row.project_id}
                                                                onChange={(e) => updateBulkRow(row.uid, { project_id: e.target.value })}
                                                                className="h-9 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-2.5 pr-7 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                            >
                                                                <option value="">Pilih proyek</option>
                                                                {projects.map((p) => (
                                                                    <option key={p.id} value={p.id}>
                                                                        {p.code} · {p.name}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                                        </div>
                                                    </td>
                                                    <td className="px-3 py-3">
                                                        <button
                                                            type="button"
                                                            onClick={() => setExpandedBulkUid(isExpanded ? null : row.uid)}
                                                            className="w-full text-left"
                                                        >
                                                            {row.supplier_name || row.invoice_number ? (
                                                                <div>
                                                                    <p className="font-semibold text-slate-800">
                                                                        {row.supplier_name || 'Tanpa nama supplier'}
                                                                    </p>
                                                                    <p className="text-[11px] text-slate-400">
                                                                        {row.invoice_number || 'Tanpa no. nota'} ·{' '}
                                                                        {row.items.filter((i) => i.material_name.trim()).length} item
                                                                    </p>
                                                                </div>
                                                            ) : (
                                                                <span className="text-slate-400 hover:text-blue-600">
                                                                    Klik baris untuk isi manual
                                                                </span>
                                                            )}
                                                        </button>
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <div className="relative">
                                                            <select
                                                                value={row.payment_type}
                                                                onChange={(e) =>
                                                                    updateBulkRow(row.uid, {
                                                                        payment_type: e.target.value as 'cash' | 'credit',
                                                                    })
                                                                }
                                                                className="h-9 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-2.5 pr-7 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                            >
                                                                <option value="cash">Lunas</option>
                                                                <option value="credit">Kredit</option>
                                                            </select>
                                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                                        </div>
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        {row.payment_type === 'cash' ? (
                                                            <div className="relative">
                                                                <select
                                                                    value={row.account_id}
                                                                    onChange={(e) => updateBulkRow(row.uid, { account_id: e.target.value })}
                                                                    className="h-9 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-2.5 pr-7 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                >
                                                                    <option value="">Pilih rekening</option>
                                                                    {accounts.map((a) => (
                                                                        <option key={a.id} value={a.id}>
                                                                            {a.name}
                                                                        </option>
                                                                    ))}
                                                                </select>
                                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                                            </div>
                                                        ) : (
                                                            <ConstructionDatePicker
                                                                value={row.due_date}
                                                                onChange={(v) => updateBulkRow(row.uid, { due_date: v })}
                                                                placeholder="Jatuh tempo..."
                                                            />
                                                        )}
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(rowTotal)}
                                                    </td>
                                                    <td className="px-2 py-3">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-md px-2 py-0.5 text-[10.5px] font-semibold',
                                                                ready
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-sky-50 text-sky-700',
                                                            )}
                                                        >
                                                            {ready ? 'Siap' : 'Baru'}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-3 text-right">
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => setExpandedBulkUid(isExpanded ? null : row.uid)}
                                                                className="rounded-[6px] p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                                                title="Buka detail nota"
                                                            >
                                                                <ChevronDown
                                                                    className={cn(
                                                                        'h-4 w-4 transition-transform',
                                                                        isExpanded && 'rotate-180',
                                                                    )}
                                                                />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setBulkRows((prev) =>
                                                                        prev.length === 1
                                                                            ? [makeEmptyBulkRow()]
                                                                            : prev.filter((r) => r.uid !== row.uid),
                                                                    )
                                                                }
                                                                className="rounded-[6px] p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                                title="Hapus baris"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>

                                                {isExpanded && (
                                                    <tr className="bg-slate-50/70">
                                                        <td colSpan={9} className="px-5 py-4">
                                                            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-4">
                                                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                                    <div>
                                                                        <label className={LABEL_CLASS}>Nama Supplier *</label>
                                                                        <input
                                                                            type="text"
                                                                            list={`bulk-sup-${row.uid}`}
                                                                            value={row.supplier_name}
                                                                            onChange={(e) => {
                                                                                const name = e.target.value;
                                                                                const sup = suppliers.find((s) => s.name === name);
                                                                                updateBulkRow(row.uid, {
                                                                                    supplier_name: name,
                                                                                    supplier_id: sup ? String(sup.id) : '',
                                                                                });
                                                                            }}
                                                                            placeholder="Nama toko / supplier..."
                                                                            className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                        />
                                                                        <datalist id={`bulk-sup-${row.uid}`}>
                                                                            {suppliers.map((s) => (
                                                                                <option key={s.id} value={s.name} />
                                                                            ))}
                                                                        </datalist>
                                                                    </div>
                                                                    <div>
                                                                        <label className={LABEL_CLASS}>No. Nota / Invoice</label>
                                                                        <input
                                                                            type="text"
                                                                            value={row.invoice_number}
                                                                            onChange={(e) =>
                                                                                updateBulkRow(row.uid, { invoice_number: e.target.value })
                                                                            }
                                                                            placeholder="INV-..."
                                                                            className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                        />
                                                                    </div>
                                                                    <div>
                                                                        <label className={LABEL_CLASS}>Catatan</label>
                                                                        <input
                                                                            type="text"
                                                                            value={row.notes}
                                                                            onChange={(e) =>
                                                                                updateBulkRow(row.uid, { notes: e.target.value })
                                                                            }
                                                                            placeholder="Catatan pengiriman..."
                                                                            className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                <div className="space-y-2 border-t border-slate-100 pt-3">
                                                                    <div className="flex items-center justify-between">
                                                                        <p className="text-xs font-bold text-slate-700">
                                                                            Daftar Item Nota
                                                                        </p>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                updateBulkRow(row.uid, {
                                                                                    items: [
                                                                                        ...row.items,
                                                                                        {
                                                                                            material_name: '',
                                                                                            category: 'Material',
                                                                                            quantity: 1,
                                                                                            unit: 'Pcs',
                                                                                            unit_price: 0,
                                                                                            discount_amount: 0,
                                                                                        },
                                                                                    ],
                                                                                })
                                                                            }
                                                                            className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                                                        >
                                                                            <Plus className="h-3 w-3" />
                                                                            Tambah Item
                                                                        </button>
                                                                    </div>
                                                                    {row.items.map((it, iIdx) => (
                                                                        <div
                                                                            key={`bulk-item-${row.uid}-${iIdx}`}
                                                                            className="grid grid-cols-12 items-center gap-2"
                                                                        >
                                                                            <input
                                                                                type="text"
                                                                                value={it.material_name}
                                                                                onChange={(e) =>
                                                                                    updateBulkRow(row.uid, {
                                                                                        items: row.items.map((x, k) =>
                                                                                            k === iIdx
                                                                                                ? { ...x, material_name: e.target.value }
                                                                                                : x,
                                                                                        ),
                                                                                    })
                                                                                }
                                                                                placeholder="Nama material..."
                                                                                className="col-span-5 h-9 rounded-[8px] border border-slate-200 bg-slate-50/70 px-2.5 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                                                            />
                                                                            <input
                                                                                type="number"
                                                                                min={0.01}
                                                                                step="0.01"
                                                                                value={it.quantity}
                                                                                onChange={(e) =>
                                                                                    updateBulkRow(row.uid, {
                                                                                        items: row.items.map((x, k) =>
                                                                                            k === iIdx
                                                                                                ? { ...x, quantity: Number(e.target.value || 0) }
                                                                                                : x,
                                                                                        ),
                                                                                    })
                                                                                }
                                                                                className="font-num col-span-2 h-9 rounded-[8px] border border-slate-200 bg-slate-50/70 px-2 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                                                            />
                                                                            <input
                                                                                type="text"
                                                                                value={it.unit}
                                                                                onChange={(e) =>
                                                                                    updateBulkRow(row.uid, {
                                                                                        items: row.items.map((x, k) =>
                                                                                            k === iIdx ? { ...x, unit: e.target.value } : x,
                                                                                        ),
                                                                                    })
                                                                                }
                                                                                placeholder="Satuan"
                                                                                className="col-span-1 h-9 rounded-[8px] border border-slate-200 bg-slate-50/70 px-2 text-xs outline-none focus:border-blue-500 focus:bg-white"
                                                                            />
                                                                            <div className="col-span-3">
                                                                                <RupiahInput
                                                                                    value={it.unit_price}
                                                                                    onValueChange={(val) =>
                                                                                        updateBulkRow(row.uid, {
                                                                                            items: row.items.map((x, k) =>
                                                                                                k === iIdx ? { ...x, unit_price: val } : x,
                                                                                            ),
                                                                                        })
                                                                                    }
                                                                                    className="h-9 w-full rounded-[8px] border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-semibold outline-none focus:border-blue-500 focus:bg-white"
                                                                                />
                                                                            </div>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    updateBulkRow(row.uid, {
                                                                                        items:
                                                                                            row.items.length === 1
                                                                                                ? row.items
                                                                                                : row.items.filter((_, k) => k !== iIdx),
                                                                                    })
                                                                                }
                                                                                className="col-span-1 flex h-8 w-full items-center justify-center rounded-[6px] text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                                            >
                                                                                <Trash2 className="h-3.5 w-3.5" />
                                                                            </button>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <div className="p-4">
                            <button
                                type="button"
                                onClick={() => {
                                    const next = makeEmptyBulkRow();
                                    setBulkRows((prev) => [...prev, next]);
                                    setExpandedBulkUid(next.uid);
                                }}
                                className="flex h-11 w-full items-center justify-center gap-1.5 rounded-[8px] border border-dashed border-slate-300 bg-slate-50/40 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:bg-blue-50/30 hover:text-blue-700"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Tambah Baris Nota
                            </button>
                        </div>
                    </div>

                    {/* Sticky Bottom Summary Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-xs">
                        <div className="flex items-center gap-4">
                            <div>
                                <p className="text-[11.5px] text-slate-500">
                                    {readyBulkRows.length} nota siap · {bulkTotalItems} barang
                                </p>
                                <p className="font-num text-xl font-bold text-[#0F3D91]">
                                    {formatRp(bulkGrandTotal)}
                                </p>
                            </div>
                            <span className="hidden text-xs text-slate-400 sm:inline">
                                {readyBulkRows.length === 0
                                    ? 'Belum ada nota siap disimpan'
                                    : `${readyBulkRows.length} nota siap diproses sekaligus`}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleSaveBulkDraft}
                                className="inline-flex h-9 items-center rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                Simpan ke Draft
                            </button>
                            <button
                                type="button"
                                disabled={bulkSubmitting || readyBulkRows.length === 0}
                                onClick={handleSubmitBulk}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-45"
                            >
                                {bulkSubmitting ? 'Menyimpan...' : `Simpan ${readyBulkRows.length} Nota`}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                /* ===== MAIN PEMBELIAN PAGE (Ref Gambar 3, 4 & 5) ===== */
                <div className="space-y-5">
                    {/* Header */}
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pembelian</h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            Pusat input transaksi pengadaan Proyek. Data otomatis tersinkron ke Master Data dan Hutang.
                        </p>
                    </div>

                    {/* Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                            <button
                                type="button"
                                onClick={() => setTab('pos')}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    tab === 'pos'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Input Transaksi
                            </button>
                            <button
                                type="button"
                                onClick={() => setTab('history')}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    tab === 'history'
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                Riwayat Pembelian
                            </button>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setDraftModalOpen(true)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                            >
                                <FileText className="h-3.5 w-3.5 text-slate-500" />
                                Draft
                                {drafts.length > 0 && (
                                    <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                                        {drafts.length}
                                    </span>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setMode('bulk')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                            >
                                <Layers className="h-3.5 w-3.5" />
                                Bulk Input
                            </button>
                        </div>
                    </div>

                    {tab === 'pos' ? (
                        <div className="space-y-4">
                            {/* Card 1: Informasi Transaksi */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <div className="mb-4 flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                                        <Receipt className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-[14.5px] font-bold text-slate-900">Informasi Transaksi</h2>
                                </div>

                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Proyek <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={posProjectId}
                                                onChange={(e) => setPosProjectId(e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Pilih Proyek</option>
                                                {projects.map((p) => (
                                                    <option key={p.id} value={p.id}>
                                                        {p.code} · {p.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Jenis Pembelian <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={posPaymentType}
                                                onChange={(e) =>
                                                    setPosPaymentType(e.target.value as 'cash' | 'credit')
                                                }
                                                className={SELECT_CLASS}
                                            >
                                                <option value="cash">Beli Langsung / Lunas</option>
                                                <option value="credit">Kredit / Tempo (Hutang)</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Supplier <span className="text-rose-500">*</span>
                                        </label>
                                        {suppliers.length > 0 && !posManualSupplier ? (
                                            <div className="relative">
                                                <select
                                                    value={posSupplierId}
                                                    onChange={(e) => {
                                                        if (e.target.value === '__manual__') {
                                                            setPosManualSupplier(true);
                                                            setPosSupplierId('');
                                                            setPosSupplierName('');
                                                            return;
                                                        }
                                                        const sup = suppliers.find((s) => String(s.id) === e.target.value);
                                                        setPosSupplierId(e.target.value);
                                                        setPosSupplierName(sup?.name ?? '');
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih Supplier</option>
                                                    {suppliers.map((s) => (
                                                        <option key={s.id} value={s.id}>
                                                            {s.name}
                                                        </option>
                                                    ))}
                                                    <option value="__manual__">+ Ketik nama supplier baru...</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={posSupplierName}
                                                    onChange={(e) => setPosSupplierName(e.target.value)}
                                                    placeholder="Nama toko / supplier..."
                                                    className={INPUT_CLASS}
                                                />
                                                {suppliers.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPosManualSupplier(false)}
                                                        className="h-10 shrink-0 rounded-[8px] border border-slate-200 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                    >
                                                        Daftar
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Tanggal Transaksi <span className="text-rose-500">*</span>
                                        </label>
                                        <ConstructionDatePicker
                                            value={posDate}
                                            onChange={setPosDate}
                                            placeholder="Pilih tanggal..."
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Nomor Invoice / POS</label>
                                        <input
                                            type="text"
                                            value={posInvoice}
                                            onChange={(e) => setPosInvoice(e.target.value)}
                                            placeholder="INV-XXX-XXXX"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Detail Item & Pembayaran */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                                <div className="mb-4 flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                                        <ShoppingBag className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-[14.5px] font-bold text-slate-900">Detail Item &amp; Pembayaran</h2>
                                </div>

                                {/* Quick-Add Bar */}
                                <div className="mb-4 grid grid-cols-12 items-end gap-3">
                                    <div className="col-span-12 lg:col-span-3">
                                        <label className={LABEL_CLASS}>
                                            Cari Material <span className="text-rose-500">*</span>
                                        </label>
                                        {materials.length > 0 && !qaManualMaterial ? (
                                            <div className="relative">
                                                <select
                                                    value={qaMaterialId}
                                                    onChange={(e) => {
                                                        if (e.target.value === '__manual__') {
                                                            setQaManualMaterial(true);
                                                            setQaMaterialId('');
                                                            setQaMaterialName('');
                                                            return;
                                                        }
                                                        const found = materials.find((m) => String(m.id) === e.target.value);
                                                        setQaMaterialId(e.target.value);
                                                        setQaMaterialName(found?.name ?? '');
                                                        setQaCategory(found?.category ?? 'Material');
                                                        if (found?.unit) {
                                                            setQaUnit(found.unit);
                                                        }
                                                        if (found?.default_price) {
                                                            setQaPrice(found.default_price);
                                                        }
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Cari Material...</option>
                                                    {materials.map((m) => (
                                                        <option key={m.id} value={m.id}>
                                                            {m.name}
                                                        </option>
                                                    ))}
                                                    <option value="__manual__">+ Ketik material manual...</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-1.5">
                                                <input
                                                    type="text"
                                                    value={qaMaterialName}
                                                    onChange={(e) => setQaMaterialName(e.target.value)}
                                                    placeholder="Nama material..."
                                                    className={INPUT_CLASS}
                                                />
                                                {materials.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setQaManualMaterial(false)}
                                                        className="h-10 shrink-0 rounded-[8px] border border-slate-200 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                                                    >
                                                        Katalog
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="col-span-4 lg:col-span-1">
                                        <label className={LABEL_CLASS}>
                                            Jumlah <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            min={0.01}
                                            step="0.01"
                                            value={qaQty}
                                            onChange={(e) => setQaQty(Number(e.target.value || 0))}
                                            className={cn(INPUT_CLASS, 'font-num')}
                                        />
                                    </div>

                                    <div className="col-span-8 lg:col-span-2">
                                        <label className={LABEL_CLASS}>
                                            Satuan <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={qaUnit}
                                                onChange={(e) => setQaUnit(e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Pilih Satuan...</option>
                                                {UNIT_OPTIONS.map((u) => (
                                                    <option key={u} value={u}>
                                                        {u}
                                                    </option>
                                                ))}
                                                {qaUnit && !UNIT_OPTIONS.includes(qaUnit) && (
                                                    <option value={qaUnit}>{qaUnit}</option>
                                                )}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    <div className="col-span-6 lg:col-span-2">
                                        <label className={LABEL_CLASS}>
                                            Harga Satuan <span className="text-rose-500">*</span>
                                        </label>
                                        <RupiahInput
                                            value={qaPrice}
                                            onValueChange={setQaPrice}
                                            className={INPUT_CLASS}
                                        />
                                    </div>

                                    <div className="col-span-6 lg:col-span-2">
                                        <label className={LABEL_CLASS}>Potongan (Diskon)</label>
                                        <div className="flex h-10 items-center overflow-hidden rounded-[8px] border border-slate-200/90 bg-slate-50/70 focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15">
                                            {qaDiscType === 'fixed' ? (
                                                <RupiahInput
                                                    value={qaDiscVal}
                                                    onValueChange={setQaDiscVal}
                                                    className="h-full w-full border-0 bg-transparent px-2.5 text-[12.5px] font-medium text-slate-800 outline-none"
                                                />
                                            ) : (
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    value={qaDiscVal}
                                                    onChange={(e) => setQaDiscVal(Number(e.target.value || 0))}
                                                    className="font-num h-full w-full border-0 bg-transparent px-2.5 text-[12.5px] font-medium text-slate-800 outline-none"
                                                />
                                            )}
                                            <div className="flex shrink-0 items-center border-l border-slate-200 bg-white p-0.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setQaDiscType('fixed')}
                                                    className={cn(
                                                        'rounded-[5px] px-1.5 py-1 text-[10.5px] font-bold transition',
                                                        qaDiscType === 'fixed'
                                                            ? 'bg-sky-50 text-blue-600'
                                                            : 'text-slate-400 hover:text-slate-700',
                                                    )}
                                                >
                                                    Rp
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setQaDiscType('percent')}
                                                    className={cn(
                                                        'rounded-[5px] px-1.5 py-1 text-[10.5px] font-bold transition',
                                                        qaDiscType === 'percent'
                                                            ? 'bg-sky-50 text-blue-600'
                                                            : 'text-slate-400 hover:text-slate-700',
                                                    )}
                                                >
                                                    %
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="col-span-12 lg:col-span-2">
                                        <button
                                            type="button"
                                            disabled={!qaMaterialName.trim() || qaQty <= 0}
                                            onClick={handleAddPosItem}
                                            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0B71D9] to-[#0F49A8] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-45"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                            Tambah
                                        </button>
                                    </div>
                                </div>

                                {/* Deep Royal-Blue Header Table */}
                                <div className="overflow-hidden rounded-xl border border-slate-200/80">
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[680px] text-left text-xs">
                                            <thead className="bg-gradient-to-r from-[#0A53A6] to-[#122666] text-[10.5px] font-bold tracking-wider text-white uppercase">
                                                <tr>
                                                    <th className="px-4 py-3">Material</th>
                                                    <th className="px-3 py-3 text-center">Qty</th>
                                                    <th className="px-3 py-3">Satuan</th>
                                                    <th className="px-3 py-3 text-right">Harga</th>
                                                    <th className="px-3 py-3 text-right">Diskon</th>
                                                    <th className="px-4 py-3 text-right">Total</th>
                                                    <th className="w-10 px-3 py-3" />
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {posItems.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={7} className="px-5 py-16 text-center">
                                                            <Package className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                                            <p className="text-[14px] font-bold text-slate-800">
                                                                Daftar Item Masih Kosong
                                                            </p>
                                                            <p className="mx-auto mt-1 max-w-xs text-xs text-slate-400">
                                                                Pilih material di baris atas dan klik &apos;Tambah&apos; untuk memasukkannya ke dalam daftar belanja ini.
                                                            </p>
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    posItems.map((it, idx) => (
                                                        <tr key={`pos-it-${idx}`} className="transition hover:bg-slate-50/60">
                                                            <td className="px-4 py-3 font-semibold text-slate-900">
                                                                {it.material_name}
                                                            </td>
                                                            <td className="font-num px-3 py-3 text-center font-medium text-slate-700">
                                                                {it.quantity}
                                                            </td>
                                                            <td className="px-3 py-3 text-slate-600">{it.unit}</td>
                                                            <td className="font-num px-3 py-3 text-right text-slate-700">
                                                                {formatRp(it.unit_price)}
                                                            </td>
                                                            <td className="font-num px-3 py-3 text-right text-rose-600">
                                                                {calcPosItemDiscount(it) > 0
                                                                    ? `- ${formatRp(calcPosItemDiscount(it))}`
                                                                    : '-'}
                                                            </td>
                                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                                {formatRp(calcPosItemTotal(it))}
                                                            </td>
                                                            <td className="px-3 py-3 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPosItems((prev) => prev.filter((_, i) => i !== idx))
                                                                    }
                                                                    className="rounded-[6px] p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Footer Summary (Ref Gambar 4) */}
                                <div className="mt-6 flex flex-col justify-between gap-6 border-t border-dashed border-slate-200 pt-5 lg:flex-row">
                                    <div className="w-full max-w-sm">
                                        <label className={LABEL_CLASS}>Catatan Pembelian (Opsional)</label>
                                        <textarea
                                            rows={3}
                                            value={posNotes}
                                            onChange={(e) => setPosNotes(e.target.value)}
                                            placeholder="Misal: Barang dikirim bertahap..."
                                            className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2.5 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                        />
                                    </div>

                                    <div className="w-full max-w-sm space-y-3">
                                        <div className="flex items-center justify-between text-[13px]">
                                            <span className="font-semibold text-slate-700">Subtotal Belanja</span>
                                            <span className="font-num font-bold text-slate-900">
                                                {formatRp(posSubtotal)}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between gap-3 text-[13px]">
                                            <span className="text-slate-500">Potongan / Diskon</span>
                                            <div className="flex h-9 w-44 items-center overflow-hidden rounded-[8px] border border-slate-200/90 bg-slate-50/70 focus-within:border-blue-500 focus-within:bg-white">
                                                {posDiscountType === 'fixed' ? (
                                                    <RupiahInput
                                                        value={posDiscountValue}
                                                        onValueChange={setPosDiscountValue}
                                                        className="h-full w-full border-0 bg-transparent px-2.5 text-xs font-medium text-slate-800 outline-none"
                                                    />
                                                ) : (
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100}
                                                        value={posDiscountValue}
                                                        onChange={(e) => setPosDiscountValue(Number(e.target.value || 0))}
                                                        className="font-num h-full w-full border-0 bg-transparent px-2.5 text-xs font-medium text-slate-800 outline-none"
                                                    />
                                                )}
                                                <div className="flex shrink-0 items-center border-l border-slate-200 bg-white p-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPosDiscountType('fixed')}
                                                        className={cn(
                                                            'rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold',
                                                            posDiscountType === 'fixed'
                                                                ? 'bg-sky-50 text-blue-600'
                                                                : 'text-slate-400',
                                                        )}
                                                    >
                                                        Rp
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPosDiscountType('percent')}
                                                        className={cn(
                                                            'rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold',
                                                            posDiscountType === 'percent'
                                                                ? 'bg-sky-50 text-blue-600'
                                                                : 'text-slate-400',
                                                        )}
                                                    >
                                                        %
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                                            <span className="text-[14px] font-bold text-slate-900">Total Transaksi</span>
                                            <span className="font-num text-2xl font-bold text-[#0F52BA]">
                                                {formatRp(posTotal)}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-end gap-2.5 pt-1">
                                            <button
                                                type="button"
                                                onClick={resetPosForm}
                                                className="inline-flex h-10 items-center justify-center rounded-[8px] border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                            >
                                                Reset Form
                                            </button>
                                            <button
                                                type="button"
                                                disabled={
                                                    !posProjectId ||
                                                    !posSupplierName.trim() ||
                                                    posItems.length === 0 ||
                                                    posTotal <= 0
                                                }
                                                onClick={openPaymentConfirm}
                                                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-6 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-45"
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                Simpan Transaksi
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* ===== TAB 2: RIWAYAT PEMBELIAN (Ref Gambar 5) ===== */
                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
                                <div className="flex items-center gap-2.5">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                                        <Clock className="h-4 w-4" />
                                    </span>
                                    <h2 className="text-[14.5px] font-bold text-slate-900">
                                        Riwayat Transaksi Terakhir
                                    </h2>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    <div className="relative">
                                        <select
                                            value={supplierFilter}
                                            onChange={(e) => {
                                                setSupplierFilter(e.target.value);
                                                setPage(1);
                                            }}
                                            className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                        >
                                            <option value="all">Semua Supplier</option>
                                            {supplierNamesInHistory.map((name) => (
                                                <option key={name} value={name}>
                                                    {name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>

                                    <div className="w-36">
                                        <ConstructionDatePicker
                                            value={dateFilter}
                                            onChange={(v) => {
                                                setDateFilter(v);
                                                setPage(1);
                                            }}
                                            placeholder="Pilih Tanggal"
                                        />
                                    </div>

                                    <div className="relative">
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => {
                                                setStatusFilter(e.target.value);
                                                setPage(1);
                                            }}
                                            className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                        >
                                            <option value="all">Semua Status</option>
                                            <option value="paid">Paid / Lunas</option>
                                            <option value="partial">Partial / Sebagian</option>
                                            <option value="unpaid">Unpaid / Belum Bayar</option>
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
                                            placeholder="Cari kode, no. nota, proyek..."
                                            className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Tanggal</th>
                                            <th className="px-4 py-3">No. Invoice / Ref</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Supplier</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3 text-right">Total Nominal</th>
                                            <th className="px-5 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {pagedPurchases.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="px-5 py-16 text-center">
                                                    <ShoppingCart className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
                                                    <p className="text-sm font-bold text-slate-700">
                                                        Belum Ada Transaksi Pembelian
                                                    </p>
                                                    <p className="mt-1 text-xs text-slate-400">
                                                        Transaksi pembelian yang Anda simpan akan muncul di sini.
                                                    </p>
                                                </td>
                                            </tr>
                                        ) : (
                                            pagedPurchases.map((p) => (
                                                <tr key={p.id} className="transition hover:bg-slate-50/60">
                                                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                                                        {formatDateSlash(p.purchase_date)}
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                            {p.ref_no}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <span className="inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                                                            {p.project_code}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 font-semibold text-slate-800">
                                                        {p.supplier_name}
                                                    </td>
                                                    <td className="px-4 py-3.5">{getStatusPill(p.payment_status)}</td>
                                                    <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                        {formatRp(p.total_amount)}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right">
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setDetailModalTab('items');
                                                                    setDetailPurchaseId(p.id);
                                                                }}
                                                                title="Lihat Detail"
                                                                className="rounded-[8px] p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900"
                                                            >
                                                                <Eye className="h-4 w-4" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => openRowMenu(e, p.id)}
                                                                title="Aksi lainnya"
                                                                className={cn(
                                                                    'rounded-[8px] p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900',
                                                                    rowMenu?.id === p.id && 'bg-slate-100 text-slate-900',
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

                            {/* Pagination */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                                <div className="flex items-center gap-2.5">
                                    <div className="relative">
                                        <select
                                            value={perPage}
                                            onChange={(e) => {
                                                setPerPage(Number(e.target.value));
                                                setPage(1);
                                            }}
                                            className="h-8 appearance-none rounded-[8px] border border-slate-200 bg-white pl-2.5 pr-7 text-xs font-semibold text-slate-700"
                                        >
                                            <option value={10}>10</option>
                                            <option value={25}>25</option>
                                            <option value={50}>50</option>
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
                                    </div>
                                    <span>
                                        Menampilkan {pagedPurchases.length} dari {filteredPurchases.length} data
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
                                    <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-[8px] bg-[#0F52BA] px-2.5 text-xs font-bold text-white">
                                        {currentPage}
                                    </span>
                                    <span className="px-1 text-slate-400">/ {totalPages}</span>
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
                    )}
                </div>
            )}

            {/* Floating Row Dropdown */}
            {rowMenu && rowMenuPurchase && (
                <div
                    ref={menuRef}
                    style={{ top: rowMenu.top, left: rowMenu.left }}
                    className="fixed z-[90] w-[190px] rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-xl shadow-slate-900/10"
                >
                    <button
                        type="button"
                        onClick={() => {
                            const p = rowMenuPurchase;
                            setRowMenu(null);
                            setDetailModalTab('items');
                            setDetailPurchaseId(p.id);
                        }}
                        className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                        Lihat Detail
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            const p = rowMenuPurchase;
                            setRowMenu(null);
                            openEditPurchase(p);
                        }}
                        className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                        <Edit3 className="h-3.5 w-3.5 text-slate-400" />
                        Edit Transaksi
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                        type="button"
                        onClick={() => {
                            const p = rowMenuPurchase;
                            setRowMenu(null);
                            if (confirm(`Hapus transaksi ${p.ref_no}? Mutasi kas / hutang terkait ikut dibatalkan.`)) {
                                router.delete(route('construction.purchases.destroy', p.id), { preserveScroll: true });
                            }
                        }}
                        className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                    </button>
                </div>
            )}

            {/* MODAL: Draft Pembelian (Ref Gambar 6) */}
            {draftModalOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <div className="flex max-h-[88vh] w-full max-w-[740px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl">
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <ShoppingCart className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Draft Pembelian
                                    </h3>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Isian pembelian yang belum disimpan, tersimpan otomatis di perangkat ini.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDraftModalOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 pb-4">
                            <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-2xs">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50/90 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Disimpan</th>
                                            <th className="px-3 py-3">Proyek</th>
                                            <th className="px-3 py-3">Supplier</th>
                                            <th className="px-3 py-3 text-center">Item</th>
                                            <th className="px-4 py-3 text-right">Nilai Barang</th>
                                            <th className="px-4 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {drafts.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-5 py-16 text-center">
                                                    <FileText className="mx-auto mb-2.5 h-10 w-10 text-slate-200" />
                                                    <p className="text-[14px] font-bold text-slate-900">Belum ada draft.</p>
                                                    <p className="mx-auto mt-1 max-w-xs text-xs text-slate-400">
                                                        Isian pembelian baru tersimpan otomatis di sini sampai Anda menyimpannya.
                                                    </p>
                                                </td>
                                            </tr>
                                        ) : (
                                            drafts.map((d) => (
                                                <tr key={d.id} className="hover:bg-slate-50/60">
                                                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                                                        {d.saved_at}
                                                    </td>
                                                    <td className="px-3 py-3 font-medium text-slate-800">
                                                        {d.project_label}
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-700">{d.supplier_label}</td>
                                                    <td className="font-num px-3 py-3 text-center font-semibold">
                                                        {d.items_count}
                                                    </td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(d.total_value)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleLoadDraft(d)}
                                                                className="rounded-[6px] bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                                                            >
                                                                Muat
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteDraft(d.id)}
                                                                className="rounded-[6px] p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="flex items-center justify-end border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setDraftModalOpen(false)}
                                className="inline-flex h-9 items-center rounded-[8px] border border-slate-200 bg-white px-5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Upload Banyak Foto Nota (Ref Gambar 8) */}
            {multiPhotoOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <div className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl">
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <ShoppingCart className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Upload Banyak Foto Nota
                                    </h3>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Tiap foto akan menjadi satu baris nota di Daftar Nota.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMultiPhotoOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto px-6 pb-4">
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <input
                                    ref={multiInputRef}
                                    type="file"
                                    multiple
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => {
                                        const incoming = Array.from(e.target.files ?? []);
                                        setMultiFiles((prev) => [...prev, ...incoming].slice(0, 30));
                                        e.target.value = '';
                                    }}
                                    className="hidden"
                                />

                                <div
                                    onClick={() => multiInputRef.current?.click()}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setMultiDragActive(true);
                                    }}
                                    onDragLeave={() => setMultiDragActive(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setMultiDragActive(false);
                                        const incoming = Array.from(e.dataTransfer.files).filter((f) =>
                                            f.type.startsWith('image/'),
                                        );
                                        setMultiFiles((prev) => [...prev, ...incoming].slice(0, 30));
                                    }}
                                    className={cn(
                                        'flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/40 px-6 py-16 text-center transition hover:border-blue-400 hover:bg-sky-50/40',
                                        multiDragActive && 'border-blue-500 bg-sky-50',
                                    )}
                                >
                                    <ImagePlus className="mb-3 h-8 w-8 text-slate-400" />
                                    <p className="text-[13.5px] font-bold text-slate-800">
                                        Klik atau seret foto nota ke sini
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        JPG, PNG, WEBP · maks 5 MB per foto · sampai 30 foto
                                    </p>
                                </div>

                                {multiFiles.length > 0 && (
                                    <div className="mt-4 flex flex-wrap gap-2.5">
                                        {multiFiles.map((file, idx) => (
                                            <div
                                                key={`mp-${idx}-${file.name}`}
                                                className="relative h-16 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                                            >
                                                {multiPreviews[idx] && (
                                                    <img
                                                        src={multiPreviews[idx]}
                                                        alt={file.name}
                                                        className="h-full w-full object-cover"
                                                    />
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setMultiFiles((prev) => prev.filter((_, i) => i !== idx));
                                                    }}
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

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <span className="text-xs font-medium text-slate-500">
                                {multiFiles.length} foto dipilih
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setMultiPhotoOpen(false)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={multiFiles.length === 0}
                                    onClick={handleAddMultiPhotosToRows}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-45"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Tambahkan ke Daftar Nota
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Konfirmasi Pembayaran & Upload Nota */}
            {confirmOpen && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={submitPosConfirmed}
                        className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-emerald-600 shadow-2xs">
                                    <Wallet className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold text-slate-900">
                                        Konfirmasi &amp; Bukti Nota
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                        {selectedPosProject?.name} · {posSupplierName}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setConfirmOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between rounded-[8px] bg-slate-50 px-3 py-2 text-xs">
                                    <span className="text-slate-500">Total Tagihan</span>
                                    <span className="font-num text-sm font-bold text-[#0F52BA]">
                                        {formatRp(posTotal)}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Nominal Dibayar Sekarang</label>
                                        <RupiahInput
                                            value={confirmPaidAmount}
                                            max={posTotal}
                                            onValueChange={setConfirmPaidAmount}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    {(posPaymentType === 'cash' || confirmPaidAmount > 0) && (
                                        <div>
                                            <label className={LABEL_CLASS}>Sumber Dana (Kas/Bank) *</label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={confirmAccountId}
                                                    onChange={(e) => setConfirmAccountId(e.target.value)}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih rekening...</option>
                                                    {accounts.map((a) => (
                                                        <option key={a.id} value={a.id}>
                                                            {a.name} ({formatRp(a.balance)})
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {confirmPaidAmount < posTotal && (
                                    <div className="mt-3 sm:w-1/2 sm:pr-1.5">
                                        <label className={LABEL_CLASS}>Jatuh Tempo Sisa Hutang</label>
                                        <ConstructionDatePicker
                                            value={confirmDueDate}
                                            onChange={setConfirmDueDate}
                                            placeholder="Pilih tanggal..."
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <label className={LABEL_CLASS}>Upload Foto Nota (Opsional · maks 5 foto)</label>
                                <input
                                    ref={confirmFileRef}
                                    type="file"
                                    multiple
                                    accept="image/png,image/jpeg,image/webp,application/pdf"
                                    onChange={(e) => {
                                        const incoming = Array.from(e.target.files ?? []);
                                        setConfirmReceipts((prev) => [...prev, ...incoming].slice(0, 5));
                                        e.target.value = '';
                                    }}
                                    className="hidden"
                                />
                                <div
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setConfirmDragActive(true);
                                    }}
                                    onDragLeave={() => setConfirmDragActive(false)}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        setConfirmDragActive(false);
                                        setConfirmReceipts((prev) =>
                                            [...prev, ...Array.from(e.dataTransfer.files)].slice(0, 5),
                                        );
                                    }}
                                    className={cn(
                                        'flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-6 text-center',
                                        confirmDragActive && 'border-blue-500 bg-sky-50',
                                    )}
                                >
                                    <UploadCloud className="mb-2 h-7 w-7 text-sky-400" />
                                    <p className="text-xs font-bold text-slate-800">Tarik foto nota ke sini</p>
                                    <p className="mt-0.5 text-[11px] text-slate-400">JPG, PNG, PDF (maks 5MB)</p>
                                    <button
                                        type="button"
                                        onClick={() => confirmFileRef.current?.click()}
                                        className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                                        Pilih File
                                    </button>
                                </div>

                                {confirmReceipts.length > 0 && (
                                    <div className="mt-2.5 flex flex-wrap gap-2">
                                        {confirmReceipts.map((file, idx) => (
                                            <div
                                                key={`cr-${idx}-${file.name}`}
                                                className="relative h-14 w-14 overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
                                            >
                                                {file.type.startsWith('image/') && confirmPreviews[idx] ? (
                                                    <img
                                                        src={confirmPreviews[idx]}
                                                        alt={file.name}
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-full w-full items-center justify-center">
                                                        <FileText className="h-5 w-5 text-slate-500" />
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setConfirmReceipts((prev) => prev.filter((_, i) => i !== idx))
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

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setConfirmOpen(false)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={posSubmitting}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-xs hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                {posSubmitting ? 'Menyimpan...' : 'Konfirmasi & Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: 3-Tab Detail Transaksi Pembelian (1:1 ProjectPurchasesTab) */}
            {detailPurchase && (() => {
                const pm = PAYMENT_STATUS_META[detailPurchase.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                const paidAmt =
                    detailPurchase.paid_amount ??
                    (detailPurchase.payment_type === 'cash' ? detailPurchase.total_amount : 0);
                const remAmt =
                    detailPurchase.remaining_amount ??
                    Math.max(0, detailPurchase.total_amount - paidAmt);
                const detailReceipts =
                    detailPurchase.receipt_urls && detailPurchase.receipt_urls.length > 0
                        ? detailPurchase.receipt_urls
                        : detailPurchase.receipt_url
                          ? [detailPurchase.receipt_url]
                          : [];
                const detailPayments = detailPurchase.payments ?? [];
                const isPdf = (u: string) => /\.pdf$/i.test(u.split('?')[0] || '');

                return (
                    <div
                        onClick={() => setDetailPurchaseId(null)}
                        className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                        <ShoppingCart className="h-4.5 w-4.5" />
                                    </span>
                                    <div>
                                        <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                            Detail Transaksi Pembelian
                                        </h3>
                                        <p className="text-[11.5px] text-slate-500">
                                            Rincian item material, informasi supplier, dan status pembayaran pembelian ini.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setDetailPurchaseId(null)}
                                    className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            {/* Body */}
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                                {/* Card 1: Ringkasan Pembelian */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3.5 flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        Ringkasan Pembelian
                                    </div>

                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                        <div className="flex items-center gap-3.5">
                                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                                                <Store className="h-5 w-5" />
                                            </span>
                                            <div>
                                                <p className="text-base font-bold text-slate-900">
                                                    {detailPurchase.supplier_name}
                                                </p>
                                                <p className="mt-0.5 text-[11.5px] text-slate-500">
                                                    <span className="font-mono font-semibold text-slate-600">
                                                        {detailPurchase.ref_no}
                                                    </span>{' '}
                                                    &middot; Pembelian material
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 text-[11.5px] sm:min-w-[265px]">
                                            <div className="flex items-center justify-between rounded-[8px] bg-[#EEF2F6]/80 px-3 py-1.5">
                                                <span className="text-slate-500">Total Belanja</span>
                                                <strong className="font-num text-slate-900">
                                                    {formatRp(detailPurchase.total_amount)}
                                                </strong>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div className="flex items-center justify-between rounded-[8px] bg-emerald-50/75 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Terbayar</span>
                                                    <strong className="font-num text-[11px] text-emerald-700">
                                                        {formatRp(paidAmt)}
                                                    </strong>
                                                </div>
                                                <div className="flex items-center justify-between rounded-[8px] bg-amber-50/75 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Sisa Tagihan</span>
                                                    <strong className="font-num text-[11px] text-amber-700">
                                                        {formatRp(remAmt)}
                                                    </strong>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Tanggal</p>
                                            <div className="rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailPurchase.purchase_date_formatted}
                                            </div>
                                        </div>
                                        <div>
                                            <p className="mb-1.5 text-[11px] font-semibold text-slate-600">Proyek</p>
                                            <div className="truncate rounded-[8px] border border-slate-200/70 bg-[#EEF2F6] px-3.5 py-2.5 text-[12px] font-medium text-slate-800">
                                                {detailPurchase.project_name}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: 3 Pill Tabs */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="inline-flex flex-wrap gap-1 rounded-full bg-slate-100 p-1 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setDetailModalTab('items')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailModalTab === 'items'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Package className="h-3.5 w-3.5 text-orange-500" />
                                            Rincian Item ({detailPurchase.items.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDetailModalTab('payments')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailModalTab === 'payments'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                                            Pembayaran ({detailPayments.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDetailModalTab('photos')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailModalTab === 'photos'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <ImageIcon className="h-3.5 w-3.5 text-rose-500" />
                                            Foto Nota ({detailReceipts.length})
                                        </button>
                                    </div>

                                    {detailModalTab === 'items' && (
                                        <div className="mt-4 overflow-hidden rounded-[10px] border border-slate-200/80">
                                            <table className="w-full text-left text-xs">
                                                <thead className="border-b border-slate-100 bg-[#F4F6F9] text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-4 py-2.5">Item / Material</th>
                                                        <th className="px-3 py-2.5 text-right">Qty</th>
                                                        <th className="px-3 py-2.5 text-right">Harga Satuan</th>
                                                        <th className="px-4 py-2.5 text-right">Sub-Total</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {detailPurchase.items.map((it) => (
                                                        <tr key={it.id}>
                                                            <td className="px-4 py-2.5 font-medium text-slate-900">
                                                                {it.material_name}
                                                            </td>
                                                            <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-700">
                                                                {Number(it.quantity).toLocaleString('id-ID', {
                                                                    minimumFractionDigits: 2,
                                                                    maximumFractionDigits: 2,
                                                                })}{' '}
                                                                {it.unit}
                                                            </td>
                                                            <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-700">
                                                                {formatRp(it.unit_price)}
                                                            </td>
                                                            <td className="font-num px-4 py-2.5 text-right font-semibold whitespace-nowrap text-slate-900">
                                                                {formatRp(it.total_price)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    {detailModalTab === 'payments' && (
                                        <div className="mt-4 overflow-hidden rounded-[10px] border border-slate-200/80">
                                            <table className="w-full text-left text-xs">
                                                <thead className="border-b border-slate-100 bg-[#F4F6F9] text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-4 py-2.5">Pembayaran</th>
                                                        <th className="px-3 py-2.5 text-right">Nominal</th>
                                                        <th className="px-3 py-2.5">Rekening</th>
                                                        <th className="px-4 py-2.5 text-center">Aksi</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {detailPayments.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={4} className="px-4 py-6 text-center text-slate-400">
                                                                Belum ada pembayaran tercatat.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        detailPayments.map((pay) => (
                                                            <tr key={pay.id}>
                                                                <td className="px-4 py-2.5 text-slate-800">{pay.label}</td>
                                                                <td className="font-num px-3 py-2.5 text-right font-bold whitespace-nowrap text-slate-900">
                                                                    {formatRp(pay.amount)}
                                                                </td>
                                                                <td className="px-3 py-2.5 text-slate-700">
                                                                    {pay.account_name}
                                                                </td>
                                                                <td className="px-4 py-2.5 text-center">
                                                                    <button
                                                                        type="button"
                                                                        title="Edit transaksi"
                                                                        onClick={() => {
                                                                            const p = detailPurchase;
                                                                            setDetailPurchaseId(null);
                                                                            openEditPurchase(p);
                                                                        }}
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                                                                    >
                                                                        <Pencil className="h-3.5 w-3.5" />
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    {detailModalTab === 'photos' && (
                                        <div className="mt-4">
                                            {detailReceipts.length === 0 ? (
                                                <div className="rounded-[10px] border border-dashed border-slate-200 bg-[#EEF2F6]/50 px-4 py-8 text-center text-xs text-slate-400">
                                                    Belum ada foto nota yang diunggah.
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap gap-3">
                                                    {detailReceipts.map((url, idx) => (
                                                        <button
                                                            key={`${url}-${idx}`}
                                                            type="button"
                                                            onClick={() =>
                                                                isPdf(url)
                                                                    ? window.open(url, '_blank', 'noopener,noreferrer')
                                                                    : setLightboxUrl(url)
                                                            }
                                                            className="group text-left"
                                                        >
                                                            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50 transition group-hover:border-blue-400 group-hover:shadow-sm">
                                                                {isPdf(url) ? (
                                                                    <FileText className="h-8 w-8 text-rose-500" />
                                                                ) : (
                                                                    <img
                                                                        src={url}
                                                                        alt={`Foto ${idx + 1}`}
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                )}
                                                            </div>
                                                            <p className="mt-1 text-[11px] font-medium text-slate-500 group-hover:text-blue-600">
                                                                {isPdf(url) ? `PDF ${idx + 1}` : `Foto ${idx + 1}`}
                                                            </p>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <span
                                    className={cn(
                                        'inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 text-[11px] font-semibold',
                                        pm.badgeClass,
                                    )}
                                >
                                    <CheckCircle2 className="h-3 w-3" />
                                    {pm.label}
                                </span>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const p = detailPurchase;
                                            setDetailPurchaseId(null);
                                            openEditPurchase(p);
                                        }}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                    >
                                        <Pencil className="h-3.5 w-3.5" />
                                        {(detailPurchase.receipt_urls?.length ?? 0) === 0 && !detailPurchase.receipt_url
                                            ? 'Edit / Upload Nota'
                                            : 'Edit'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDetailPurchaseId(null)}
                                        className="h-9 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* MODAL: Edit Transaksi Pembelian */}
            {editPurchase && (
                <div
                    onClick={() => !editSubmitting && setEditPurchaseId(null)}
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={submitEditPurchase}
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3.5">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-amber-600 shadow-2xs">
                                    <Pencil className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Edit Pembelian {editPurchase.ref_no}
                                    </h3>
                                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                                        Perbarui rincian item, tanggal, supplier, atau foto nota. Mutasi kas/hutang ikut tersinkron otomatis.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={editSubmitting}
                                onClick={() => setEditPurchaseId(null)}
                                aria-label="Tutup modal edit"
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                            {editError && (
                                <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                                    {editError}
                                </div>
                            )}

                            {/* Card 1: Informasi Transaksi */}
                            <div className="grid grid-cols-1 gap-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs sm:grid-cols-2">
                                <div>
                                    <label className={LABEL_CLASS}>
                                        Supplier <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        list="global-edit-suppliers-list"
                                        required
                                        value={editSupplierName}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setEditSupplierName(val);
                                            const match = suppliers.find((s) => s.name === val);
                                            setEditSupplierId(match ? String(match.id) : '');
                                        }}
                                        placeholder="Nama toko / supplier..."
                                        className={INPUT_CLASS}
                                    />
                                    <datalist id="global-edit-suppliers-list">
                                        {suppliers.map((s) => (
                                            <option key={s.id} value={s.name} />
                                        ))}
                                    </datalist>
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>
                                        Tanggal Transaksi <span className="text-rose-500">*</span>
                                    </label>
                                    <ConstructionDatePicker
                                        required
                                        value={editDate}
                                        onChange={setEditDate}
                                        className="h-10 rounded-[8px] border-slate-200/90 bg-slate-50/70"
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Nomor Invoice / POS</label>
                                    <input
                                        type="text"
                                        value={editInvoice}
                                        onChange={(e) => setEditInvoice(e.target.value)}
                                        placeholder="INV-XXX-XXXX"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                                {editPurchase.payment_type === 'cash' ? (
                                    <div>
                                        <label className={LABEL_CLASS}>Sumber Dana (Kas/Bank)</label>
                                        <div className="relative">
                                            <select
                                                value={editAccountId}
                                                onChange={(e) => setEditAccountId(e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                {accounts.map((a) => (
                                                    <option key={a.id} value={String(a.id)}>
                                                        {a.code} · {a.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        <label className={LABEL_CLASS}>Jatuh Tempo</label>
                                        <ConstructionDatePicker
                                            value={editDueDate}
                                            onChange={setEditDueDate}
                                            className="h-10 rounded-[8px] border-slate-200/90 bg-slate-50/70"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Card 2: Rincian Item */}
                            <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between gap-2">
                                    <h4 className="text-[13px] font-bold text-slate-800">
                                        Rincian Item ({editItems.length})
                                    </h4>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setEditItems((prev) => [
                                                ...prev,
                                                { material_name: '', category: 'Material', quantity: 1, unit: 'Pcs', unit_price: 0, discount_amount: 0 },
                                            ])
                                        }
                                        className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-blue-200 bg-blue-50/70 px-2.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Tambah Baris
                                    </button>
                                </div>

                                <div className="mb-1.5 hidden grid-cols-12 gap-2 px-2.5 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase sm:grid">
                                    <span className="col-span-4">Nama Material</span>
                                    <span className="col-span-2">Qty</span>
                                    <span className="col-span-2">Satuan</span>
                                    <span className="col-span-3">Harga Satuan</span>
                                    <span className="col-span-1 text-center">Aksi</span>
                                </div>

                                <div className="space-y-2">
                                    {editItems.map((it, idx) => (
                                        <div
                                            key={`ed-it-${idx}`}
                                            className="grid grid-cols-12 items-center gap-2 rounded-[10px] border border-slate-200/70 bg-[#F8FAFC] p-2.5"
                                        >
                                            <input
                                                type="text"
                                                required
                                                placeholder="Nama material"
                                                value={it.material_name}
                                                onChange={(e) =>
                                                    setEditItems((prev) =>
                                                        prev.map((x, k) => (k === idx ? { ...x, material_name: e.target.value } : x)),
                                                    )
                                                }
                                                className="col-span-12 h-9 rounded-[8px] border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 sm:col-span-4"
                                            />
                                            <input
                                                type="number"
                                                min={0.01}
                                                step="0.01"
                                                required
                                                value={it.quantity}
                                                onChange={(e) =>
                                                    setEditItems((prev) =>
                                                        prev.map((x, k) => (k === idx ? { ...x, quantity: Number(e.target.value || 0) } : x)),
                                                    )
                                                }
                                                className="font-num col-span-3 h-9 rounded-[8px] border border-slate-200/90 bg-white px-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 sm:col-span-2"
                                            />
                                            <input
                                                type="text"
                                                required
                                                placeholder="Satuan"
                                                value={it.unit}
                                                onChange={(e) =>
                                                    setEditItems((prev) =>
                                                        prev.map((x, k) => (k === idx ? { ...x, unit: e.target.value } : x)),
                                                    )
                                                }
                                                className="col-span-4 h-9 rounded-[8px] border border-slate-200/90 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none focus:border-blue-500 sm:col-span-2"
                                            />
                                            <div className="col-span-4 sm:col-span-3">
                                                <RupiahInput
                                                    min={0}
                                                    value={it.unit_price}
                                                    onValueChange={(val) =>
                                                        setEditItems((prev) =>
                                                            prev.map((x, k) => (k === idx ? { ...x, unit_price: val } : x)),
                                                        )
                                                    }
                                                    className="h-9 w-full rounded-[8px] border border-slate-200/90 bg-white px-2 text-xs font-semibold text-slate-900"
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                disabled={editItems.length <= 1}
                                                onClick={() =>
                                                    setEditItems((prev) => (prev.length === 1 ? prev : prev.filter((_, k) => k !== idx)))
                                                }
                                                aria-label="Hapus baris item"
                                                className="col-span-1 flex h-9 w-full items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                                    <div className="flex items-center gap-2">
                                        <span className="font-medium text-slate-500">Diskon Global:</span>
                                        <div className="flex h-9 w-40 items-center overflow-hidden rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-2.5">
                                            {editDiscountType === 'fixed' ? (
                                                <RupiahInput
                                                    hidePrefix
                                                    min={0}
                                                    value={editDiscountValue}
                                                    onValueChange={setEditDiscountValue}
                                                    className="w-full min-w-0 bg-transparent text-xs font-semibold outline-none"
                                                />
                                            ) : (
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    value={editDiscountValue}
                                                    onChange={(e) => setEditDiscountValue(Number(e.target.value) || 0)}
                                                    className="font-num w-full min-w-0 bg-transparent text-xs font-semibold outline-none"
                                                />
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => setEditDiscountType((m) => (m === 'fixed' ? 'percent' : 'fixed'))}
                                                className="ml-1 shrink-0 rounded-[5px] border border-blue-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-blue-700"
                                            >
                                                {editDiscountType === 'fixed' ? 'Rp' : '%'}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-slate-500">Total Baru: </span>
                                        <strong className="font-num text-[15px] text-[#0F3278]">
                                            {formatRp(editGrandTotal)}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            {/* Card 3: Foto Nota / Bukti Pembelian & Catatan */}
                            <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                <div>
                                    <div className="mb-2 flex items-center justify-between gap-2">
                                        <label className="text-[12.5px] font-bold text-slate-800">
                                            Foto Nota / Bukti Pembelian ({editExistingReceipts.length + editNewReceipts.length}/5)
                                        </label>
                                        <span className="text-[10.5px] text-slate-400">
                                            JPG, PNG, WEBP, PDF · maks. 5 MB/file
                                        </span>
                                    </div>

                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setEditDragOver(true);
                                        }}
                                        onDragLeave={() => setEditDragOver(false)}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            setEditDragOver(false);
                                            appendEditFiles(e.dataTransfer.files);
                                        }}
                                        className={cn(
                                            'rounded-[10px] border border-dashed p-3.5 transition',
                                            editDragOver
                                                ? 'border-blue-500 bg-blue-50/70'
                                                : 'border-slate-300 bg-[#F8FAFC]',
                                        )}
                                    >
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            {editExistingReceipts.map((url, idx) => (
                                                <div
                                                    key={`${url}-${idx}`}
                                                    className="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[8px] border border-slate-200 bg-white"
                                                >
                                                    {isImageUrl(url) ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setLightboxUrl(url)}
                                                            className="h-full w-full"
                                                            title="Klik untuk perbesar"
                                                        >
                                                            <img src={url} alt={`Nota ${idx + 1}`} className="h-full w-full object-cover" />
                                                        </button>
                                                    ) : (
                                                        <a
                                                            href={url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="flex flex-col items-center px-1 text-center text-rose-500"
                                                        >
                                                            <FileText className="h-6 w-6" />
                                                            <span className="mt-1 text-[9px] font-semibold text-slate-600">PDF</span>
                                                        </a>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setEditExistingReceipts((prev) => prev.filter((_, i) => i !== idx))
                                                        }
                                                        aria-label="Hapus nota"
                                                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs transition hover:bg-rose-700"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            ))}

                                            {editNewReceipts.map((f, idx) => (
                                                <EditFileThumb
                                                    key={`${f.name}-${idx}`}
                                                    file={f}
                                                    onRemove={() =>
                                                        setEditNewReceipts((prev) => prev.filter((_, i) => i !== idx))
                                                    }
                                                />
                                            ))}

                                            {editExistingReceipts.length + editNewReceipts.length < 5 && (
                                                <button
                                                    type="button"
                                                    onClick={() => editFileInputRef.current?.click()}
                                                    className={cn(
                                                        'flex flex-col items-center justify-center rounded-[8px] border border-dashed border-blue-300 bg-white text-blue-600 transition hover:border-blue-500 hover:bg-blue-50/50',
                                                        editExistingReceipts.length + editNewReceipts.length === 0
                                                            ? 'h-20 w-full flex-row gap-2.5 px-4'
                                                            : 'h-20 w-24',
                                                    )}
                                                >
                                                    <UploadCloud className="h-5 w-5 shrink-0" />
                                                    <span className="text-center text-[11px] font-semibold">
                                                        {editExistingReceipts.length + editNewReceipts.length === 0
                                                            ? 'Klik atau tarik foto nota ke sini untuk mengunggah'
                                                            : 'Tambah Foto'}
                                                    </span>
                                                </button>
                                            )}

                                            <input
                                                ref={editFileInputRef}
                                                type="file"
                                                multiple
                                                accept=".png,.jpg,.jpeg,.webp,.pdf"
                                                onChange={(e) => {
                                                    appendEditFiles(e.target.files);
                                                    e.target.value = '';
                                                }}
                                                className="hidden"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Catatan</label>
                                    <textarea
                                        rows={2}
                                        value={editNotes}
                                        onChange={(e) => setEditNotes(e.target.value)}
                                        placeholder="Catatan tambahan transaksi..."
                                        className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-[12.5px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                disabled={editSubmitting}
                                onClick={() => setEditPurchaseId(null)}
                                className="inline-flex h-9 items-center rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={editSubmitting}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                {editSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {lightboxUrl && (
                <ImageLightbox images={[{ url: lightboxUrl }]} onClose={() => setLightboxUrl(null)} />
            )}
        </ConstructionShell>
    );
}
