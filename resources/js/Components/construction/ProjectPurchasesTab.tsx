import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    ArrowLeft,
    Box,
    Check,
    CheckCircle2,
    ChevronDown,
    Eye,
    FileText,
    FolderOpen,
    Image as ImageIcon,
    Package,
    Pencil,
    Plus,
    Receipt,
    Search,
    ShoppingCart,
    Store,
    Trash2,
    UploadCloud,
    Wallet,
    X,
} from 'lucide-react';
import { BankCardAccount } from '@/Components/construction/BankCardWallet';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { formatRp, PAYMENT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectPurchasePaymentRow {
    id: string;
    label: string;
    payment_date: string;
    amount: number;
    account_name: string;
    proof_url?: string | null;
}

export interface ProjectPurchaseRow {
    id: number;
    ref_no: string;
    supplier_id?: number | null;
    supplier_name: string;
    account_id?: number | null;
    account_name: string | null;
    purchase_date?: string;
    purchase_date_formatted: string;
    invoice_number: string | null;
    payment_type: 'cash' | 'credit';
    payment_status: string;
    due_date?: string | null;
    subtotal?: number;
    discount_type?: 'fixed' | 'percent';
    discount_value?: number;
    discount_amount?: number;
    total_amount: number;
    paid_amount?: number;
    remaining_amount?: number;
    notes?: string | null;
    receipt_url: string | null;
    receipt_urls?: string[];
    payments?: ProjectPurchasePaymentRow[];
    items: Array<{
        id: number;
        material_id?: number | null;
        material_name: string;
        category?: string;
        quantity: number;
        unit: string;
        unit_price: number;
        discount_amount?: number;
        total_price: number;
    }>;
}

interface DraftCartItem {
    key: string;
    material_id: string;
    material_name: string;
    category: string;
    quantity: number;
    unit: string;
    unit_price: number;
    discount_amount: number;
    line_total: number;
}

interface ProjectPurchasesTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    canViewFinancials: boolean;
    purchases: ProjectPurchaseRow[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    materials: Array<{
        id: number;
        code: string;
        name: string;
        category: string;
        unit: string;
        default_price: number;
    }>;
    accounts: BankCardAccount[];
    onBackToHub: () => void;
}

const COMMON_UNITS = ['Sak', 'm³', 'Batang', 'Pcs', 'Kg', 'Zak', 'Unit', 'Pack', 'Rit', 'Truk', 'Ls', 'Lembar', 'Dus', 'Pasang', 'Meter', 'Kaleng', 'Galon', 'Roll'];

const MODAL_LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-slate-700';
const MODAL_CONTROL_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';
const MODAL_SELECT_CLASS = `${MODAL_CONTROL_CLASS} appearance-none pr-9 cursor-pointer`;
const MODAL_DATE_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 shadow-none hover:border-slate-300/80 focus:border-blue-500 focus:bg-white';
const MODAL_TEXTAREA_CLASS =
    'min-h-[76px] w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 py-2.5 text-[12.5px] text-slate-800 placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';

function FileThumb({ file, onRemove }: { file: File; onRemove: () => void }) {
    const isImage = file.type.startsWith('image/');
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!isImage) return;
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file, isImage]);

    return (
        <div className="group relative flex h-20 w-20 shrink-0 flex-col items-center justify-center overflow-hidden rounded-[8px] border border-slate-200 bg-white">
            {isImage && previewUrl ? (
                <img src={previewUrl} alt={file.name} className="h-full w-full object-cover" />
            ) : (
                <div className="px-1 text-center">
                    <FileText className="mx-auto h-5 w-5 text-slate-400" />
                    <p className="mt-0.5 line-clamp-2 text-[9px] text-slate-500">{file.name}</p>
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

function isPdfUrl(url: string): boolean {
    return url.toLowerCase().split('?')[0].endsWith('.pdf');
}

export function ProjectPurchasesTab({
    projectId,
    projectName,
    todayIso,
    canViewFinancials,
    purchases,
    suppliers,
    materials,
    accounts,
    onBackToHub,
}: ProjectPurchasesTabProps) {
    const [subTab, setSubTab] = useState<'create' | 'history'>('create');

    // Create form Card 1 state
    const [paymentType, setPaymentType] = useState<'cash' | 'credit'>('cash');
    const [supplierId, setSupplierId] = useState('');
    const [supplierName, setSupplierName] = useState('');
    const [purchaseDate, setPurchaseDate] = useState(todayIso);
    const [dueDate, setDueDate] = useState('');

    // Quick-add row state
    const [draftMaterialId, setDraftMaterialId] = useState('');
    const [draftMaterialName, setDraftMaterialName] = useState('');
    const [draftCategory, setDraftCategory] = useState('Material');
    const [draftQty, setDraftQty] = useState<number>(1);
    const [draftUnit, setDraftUnit] = useState('');
    const [draftUnitPrice, setDraftUnitPrice] = useState<number>(0);
    const [draftDiscountVal, setDraftDiscountVal] = useState<number>(0);
    const [draftDiscountMode, setDraftDiscountMode] = useState<'fixed' | 'percent'>('fixed');

    // Cart & summary state
    const [cartItems, setCartItems] = useState<DraftCartItem[]>([]);
    const [notes, setNotes] = useState('');
    const [globalDiscountMode, setGlobalDiscountMode] = useState<'fixed' | 'percent'>('fixed');
    const [globalDiscountVal, setGlobalDiscountVal] = useState<number>(0);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    // Payment confirmation popup state (Gambar 4)
    const [confirmPayOpen, setConfirmPayOpen] = useState(false);
    const [payInvoiceNumber, setPayInvoiceNumber] = useState('');
    const [payAccountId, setPayAccountId] = useState('');
    const [payAmount, setPayAmount] = useState<number>(0);
    const [payReceipts, setPayReceipts] = useState<File[]>([]);
    const [payError, setPayError] = useState<string | null>(null);
    const payFileInputRef = useRef<HTMLInputElement>(null);

    // History filters & Detail modal (Gambar 1–3)
    const [searchHistory, setSearchHistory] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'cash' | 'credit'>('all');
    const [detailPurchaseId, setDetailPurchaseId] = useState<number | null>(null);
    const [detailSubTab, setDetailSubTab] = useState<'items' | 'payments' | 'photos'>('items');
    const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

    const detailPurchase = useMemo(
        () => purchases.find((p) => p.id === detailPurchaseId) ?? null,
        [purchases, detailPurchaseId],
    );

    // Edit modal state
    const [editingPurchase, setEditingPurchase] = useState<ProjectPurchaseRow | null>(null);
    const [editSupplierId, setEditSupplierId] = useState('');
    const [editSupplierName, setEditSupplierName] = useState('');
    const [editPurchaseDate, setEditPurchaseDate] = useState(todayIso);
    const [editInvoiceNumber, setEditInvoiceNumber] = useState('');
    const [editAccountId, setEditAccountId] = useState('');
    const [editDueDate, setEditDueDate] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [editDiscountMode, setEditDiscountMode] = useState<'fixed' | 'percent'>('fixed');
    const [editDiscountVal, setEditDiscountVal] = useState<number>(0);
    const [editItems, setEditItems] = useState<DraftCartItem[]>([]);
    const [editExistingReceipts, setEditExistingReceipts] = useState<string[]>([]);
    const [editNewReceipts, setEditNewReceipts] = useState<File[]>([]);
    const [editError, setEditError] = useState<string | null>(null);
    const [editSubmitting, setEditSubmitting] = useState(false);
    const editFileInputRef = useRef<HTMLInputElement>(null);

    const handleMaterialChange = (val: string) => {
        setDraftMaterialName(val);
        const match = materials.find((m) => m.name.toLowerCase() === val.toLowerCase());
        if (match) {
            setDraftMaterialId(String(match.id));
            setDraftCategory(match.category || 'Material');
            setDraftUnit(match.unit || 'Pcs');
            setDraftUnitPrice(match.default_price || 0);
        } else {
            setDraftMaterialId('');
        }
    };

    const handleAddItem = () => {
        if (!draftMaterialName.trim()) {
            setFormError('Pilih atau ketik nama material terlebih dahulu.');
            return;
        }
        if (draftQty <= 0) {
            setFormError('Jumlah material harus lebih dari 0.');
            return;
        }
        if (!draftUnit.trim()) {
            setFormError('Satuan material wajib diisi.');
            return;
        }
        setFormError(null);

        const rawTotal = Math.round(draftQty * draftUnitPrice);
        const discAmount =
            draftDiscountMode === 'percent'
                ? Math.round((rawTotal * Math.min(100, Math.max(0, draftDiscountVal))) / 100)
                : Math.min(rawTotal, Math.max(0, Math.round(draftDiscountVal)));

        setCartItems((prev) => [
            ...prev,
            {
                key: `${Date.now()}-${Math.random()}`,
                material_id: draftMaterialId,
                material_name: draftMaterialName.trim(),
                category: draftCategory || 'Material',
                quantity: draftQty,
                unit: draftUnit.trim(),
                unit_price: Math.max(0, Math.round(draftUnitPrice)),
                discount_amount: discAmount,
                line_total: Math.max(0, rawTotal - discAmount),
            },
        ]);

        setDraftMaterialId('');
        setDraftMaterialName('');
        setDraftCategory('Material');
        setDraftQty(1);
        setDraftUnit('');
        setDraftUnitPrice(0);
        setDraftDiscountVal(0);
    };

    const subtotal = useMemo(
        () => cartItems.reduce((sum, it) => sum + it.line_total, 0),
        [cartItems],
    );

    const globalDiscountAmount = useMemo(() => {
        if (globalDiscountMode === 'percent') {
            return Math.round((subtotal * Math.min(100, Math.max(0, globalDiscountVal))) / 100);
        }
        return Math.min(subtotal, Math.max(0, Math.round(globalDiscountVal)));
    }, [subtotal, globalDiscountMode, globalDiscountVal]);

    const grandTotal = Math.max(0, subtotal - globalDiscountAmount);

    const resetForm = () => {
        setPaymentType('cash');
        setSupplierId('');
        setSupplierName('');
        setPurchaseDate(todayIso);
        setDueDate('');
        setCartItems([]);
        setNotes('');
        setGlobalDiscountMode('fixed');
        setGlobalDiscountVal(0);
        setFormError(null);
        setPayInvoiceNumber('');
        setPayAccountId('');
        setPayAmount(0);
        setPayReceipts([]);
        setPayError(null);
    };

    const openPaymentConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        if (!supplierName.trim() && !supplierId) {
            setFormError('Supplier wajib dipilih atau diisi.');
            return;
        }
        if (cartItems.length === 0) {
            setFormError('Tambahkan minimal 1 item material ke daftar belanja.');
            return;
        }
        setFormError(null);
        setPayError(null);
        setPayInvoiceNumber('');
        setPayAccountId(accounts[0]?.id ? String(accounts[0].id) : '');
        setPayAmount(paymentType === 'cash' ? grandTotal : 0);
        setPayReceipts([]);
        setConfirmPayOpen(true);
    };

    const appendPayFiles = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const incoming = Array.from(files);
        setPayReceipts((prev) => [...prev, ...incoming].slice(0, 5));
    };

    const submitConfirmedPurchase = (e: React.FormEvent) => {
        e.preventDefault();
        const clampedPaid = Math.max(0, Math.min(grandTotal, Math.round(payAmount)));
        if (clampedPaid > 0 && !payAccountId) {
            setPayError('Pilih sumber dana (kas/bank) terlebih dahulu.');
            return;
        }

        setPayError(null);
        setSubmitting(true);

        const payload = {
            project_id: projectId,
            supplier_id: supplierId || null,
            supplier_name: supplierName.trim() || null,
            account_id: clampedPaid > 0 ? payAccountId : null,
            purchase_date: purchaseDate,
            invoice_number: payInvoiceNumber.trim() || null,
            payment_type: clampedPaid >= grandTotal && grandTotal > 0 ? 'cash' : 'credit',
            paid_amount: clampedPaid,
            due_date: dueDate || null,
            discount_type: globalDiscountMode,
            discount_value: globalDiscountVal,
            notes: notes.trim() || null,
            receipts: payReceipts,
            items: cartItems.map((it) => ({
                material_id: it.material_id || null,
                material_name: it.material_name,
                category: it.category,
                quantity: it.quantity,
                unit: it.unit,
                unit_price: it.unit_price,
                discount_amount: it.discount_amount,
            })),
        };

        router.post(route('construction.purchases.store'), payload, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setConfirmPayOpen(false);
                resetForm();
                setSubTab('history');
            },
            onError: (errors) => {
                const firstErr = Object.values(errors)[0];
                setPayError(firstErr ? String(firstErr) : 'Gagal menyimpan transaksi pembelian.');
            },
            onFinish: () => setSubmitting(false),
        });
    };

    // Edit modal helpers
    const openEditModal = (p: ProjectPurchaseRow) => {
        setDetailPurchaseId(null);
        setEditError(null);
        setEditingPurchase(p);
        setEditSupplierId(p.supplier_id ? String(p.supplier_id) : '');
        setEditSupplierName(p.supplier_name || '');
        setEditPurchaseDate(p.purchase_date || todayIso);
        setEditInvoiceNumber(p.invoice_number || '');
        setEditAccountId(p.account_id ? String(p.account_id) : '');
        setEditDueDate(p.due_date || '');
        setEditNotes(p.notes || '');
        setEditDiscountMode(p.discount_type === 'percent' ? 'percent' : 'fixed');
        setEditDiscountVal(Number(p.discount_value ?? p.discount_amount ?? 0));
        setEditExistingReceipts(p.receipt_urls && p.receipt_urls.length > 0 ? [...p.receipt_urls] : p.receipt_url ? [p.receipt_url] : []);
        setEditNewReceipts([]);
        setEditItems(
            p.items.map((it, idx) => ({
                key: `edit-${it.id}-${idx}`,
                material_id: it.material_id ? String(it.material_id) : '',
                material_name: it.material_name,
                category: it.category || 'Material',
                quantity: Number(it.quantity),
                unit: it.unit,
                unit_price: Number(it.unit_price),
                discount_amount: Number(it.discount_amount ?? 0),
                line_total: Number(it.total_price),
            })),
        );
    };

    const editSubtotal = useMemo(
        () =>
            editItems.reduce((sum, it) => {
                const raw = Math.round((Number(it.quantity) || 0) * (Number(it.unit_price) || 0));
                return sum + Math.max(0, raw - (Number(it.discount_amount) || 0));
            }, 0),
        [editItems],
    );

    const editGlobalDiscountAmount = useMemo(() => {
        if (editDiscountMode === 'percent') {
            return Math.round((editSubtotal * Math.min(100, Math.max(0, editDiscountVal))) / 100);
        }
        return Math.min(editSubtotal, Math.max(0, Math.round(editDiscountVal)));
    }, [editSubtotal, editDiscountMode, editDiscountVal]);

    const editGrandTotal = Math.max(0, editSubtotal - editGlobalDiscountAmount);

    const appendEditFiles = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const maxNew = Math.max(0, 5 - editExistingReceipts.length);
        const incoming = Array.from(files);
        setEditNewReceipts((prev) => [...prev, ...incoming].slice(0, maxNew));
    };

    const submitEditPurchase = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingPurchase) return;
        if (!editSupplierName.trim()) {
            setEditError('Nama supplier wajib diisi.');
            return;
        }
        if (editItems.length === 0) {
            setEditError('Minimal harus ada 1 item material.');
            return;
        }
        if (editItems.some((it) => !it.material_name.trim() || !it.unit.trim() || it.quantity <= 0)) {
            setEditError('Pastikan nama material, jumlah (> 0), dan satuan setiap item terisi lengkap.');
            return;
        }

        setEditError(null);
        setEditSubmitting(true);

        const payload = {
            _method: 'put',
            supplier_id: editSupplierId || null,
            supplier_name: editSupplierName.trim(),
            account_id: editingPurchase.payment_type === 'cash' ? editAccountId || null : null,
            purchase_date: editPurchaseDate,
            invoice_number: editInvoiceNumber.trim() || null,
            due_date: editingPurchase.payment_type === 'credit' && editDueDate ? editDueDate : null,
            discount_type: editDiscountMode,
            discount_value: editDiscountVal,
            notes: editNotes.trim() || null,
            existing_receipt_urls: editExistingReceipts,
            receipts: editNewReceipts,
            items: editItems.map((it) => ({
                material_id: it.material_id || null,
                material_name: it.material_name.trim(),
                category: it.category || 'Material',
                quantity: Number(it.quantity),
                unit: it.unit.trim(),
                unit_price: Math.max(0, Math.round(Number(it.unit_price) || 0)),
                discount_amount: Math.max(0, Math.round(Number(it.discount_amount) || 0)),
            })),
        };

        router.post(route('construction.purchases.update', editingPurchase.id), payload, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setEditingPurchase(null);
            },
            onError: (errors) => {
                const firstErr = Object.values(errors)[0];
                setEditError(firstErr ? String(firstErr) : 'Gagal memperbarui transaksi pembelian.');
            },
            onFinish: () => setEditSubmitting(false),
        });
    };

    const filteredHistory = useMemo(() => {
        const q = searchHistory.trim().toLowerCase();
        return purchases.filter((p) => {
            if (statusFilter !== 'all' && p.payment_type !== statusFilter) {
                return false;
            }
            if (q) {
                const itemsText = p.items.map((i) => i.material_name).join(' ');
                const hay = `${p.ref_no} ${p.invoice_number ?? ''} ${p.supplier_name} ${itemsText}`.toLowerCase();
                if (!hay.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    }, [purchases, statusFilter, searchHistory]);

    const detailReceipts = detailPurchase
        ? (detailPurchase.receipt_urls && detailPurchase.receipt_urls.length > 0
            ? detailPurchase.receipt_urls
            : detailPurchase.receipt_url
              ? [detailPurchase.receipt_url]
              : [])
        : [];
    const detailPayments = detailPurchase?.payments ?? [];

    return (
        <div className="space-y-5">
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
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Pembelian Material
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Pembelian material vs anggaran proyek.
                    </p>
                </div>
            </div>

            {/* 2 Clean Sub-Tabs */}
            <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                <button
                    type="button"
                    onClick={() => setSubTab('create')}
                    className={cn(
                        'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                        subTab === 'create'
                            ? 'bg-white text-blue-600 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900',
                    )}
                >
                    Input Transaksi Baru
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab('history')}
                    className={cn(
                        'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                        subTab === 'history'
                            ? 'bg-white text-blue-600 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900',
                    )}
                >
                    Riwayat Pembelian Proyek
                    {purchases.length > 0 && (
                        <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                            {purchases.length}
                        </span>
                    )}
                </button>
            </div>

            {subTab === 'create' ? (
                <form onSubmit={openPaymentConfirm} className="space-y-5">
                    {formError && (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                            {formError}
                        </div>
                    )}

                    {/* Card 1: Informasi Transaksi Proyek */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <FileText className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">
                                Informasi Transaksi Proyek
                            </h2>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                {projectName}
                            </span>
                        </div>

                        <div className={cn('grid grid-cols-1 gap-4', paymentType === 'credit' ? 'md:grid-cols-4' : 'md:grid-cols-3')}>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Jenis Pembelian <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative mt-1.5">
                                    <select
                                        value={paymentType}
                                        onChange={(e) => setPaymentType(e.target.value as 'cash' | 'credit')}
                                        className={MODAL_SELECT_CLASS}
                                    >
                                        <option value="cash">Beli Langsung / Lunas</option>
                                        <option value="credit">Hutang / Tempo</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Supplier <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    list="pos-suppliers-list"
                                    value={supplierName}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setSupplierName(val);
                                        const match = suppliers.find((s) => s.name === val);
                                        setSupplierId(match ? String(match.id) : '');
                                    }}
                                    placeholder="Pilih atau ketik Supplier..."
                                    className={cn(MODAL_CONTROL_CLASS, 'mt-1.5')}
                                />
                                <datalist id="pos-suppliers-list">
                                    {suppliers.map((s) => (
                                        <option key={s.id} value={s.name} />
                                    ))}
                                </datalist>
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Tanggal Transaksi <span className="text-rose-500">*</span>
                                </label>
                                <div className="mt-1.5">
                                    <ConstructionDatePicker
                                        required
                                        value={purchaseDate}
                                        onChange={setPurchaseDate}
                                        className={MODAL_DATE_CLASS}
                                    />
                                </div>
                            </div>

                            {paymentType === 'credit' && (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Jatuh Tempo
                                    </label>
                                    <div className="mt-1.5">
                                        <ConstructionDatePicker
                                            value={dueDate}
                                            onChange={setDueDate}
                                            placeholder="Pilih tanggal..."
                                            className={MODAL_DATE_CLASS}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Card 2: Detail Item & Pembayaran */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                        <div className="mb-4 flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
                                <ShoppingCart className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">
                                Detail Item &amp; Pembayaran
                            </h2>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                {projectName}
                            </span>
                        </div>

                        {/* Quick-Add Material Bar */}
                        <div className="grid grid-cols-1 items-end gap-3 lg:grid-cols-12">
                            <div className="lg:col-span-3">
                                <label className="text-xs font-semibold text-slate-700">
                                    Cari Material <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    list="pos-materials-list"
                                    value={draftMaterialName}
                                    onChange={(e) => handleMaterialChange(e.target.value)}
                                    placeholder="Cari Material..."
                                    className={cn(MODAL_CONTROL_CLASS, 'mt-1.5')}
                                />
                                <datalist id="pos-materials-list">
                                    {materials.map((m) => (
                                        <option key={m.id} value={m.name} />
                                    ))}
                                </datalist>
                            </div>

                            <div className="lg:col-span-1">
                                <label className="text-xs font-semibold text-slate-700">
                                    Jumlah <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="number"
                                    min={0.01}
                                    step="0.01"
                                    value={draftQty}
                                    onChange={(e) => setDraftQty(Number(e.target.value || 0))}
                                    className={cn(MODAL_CONTROL_CLASS, 'font-num mt-1.5 px-2.5')}
                                />
                            </div>

                            <div className="lg:col-span-2">
                                <label className="text-xs font-semibold text-slate-700">
                                    Satuan <span className="text-rose-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    list="pos-units-list"
                                    value={draftUnit}
                                    onChange={(e) => setDraftUnit(e.target.value)}
                                    placeholder="Pilih Satuan..."
                                    className={cn(MODAL_CONTROL_CLASS, 'mt-1.5')}
                                />
                                <datalist id="pos-units-list">
                                    {COMMON_UNITS.map((u) => (
                                        <option key={u} value={u} />
                                    ))}
                                </datalist>
                            </div>

                            <div className="lg:col-span-2">
                                <label className="text-xs font-semibold text-slate-700">
                                    Harga Satuan <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative mt-1.5">
                                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                                        Rp
                                    </span>
                                    <RupiahInput
                                        hidePrefix
                                        min={0}
                                        value={draftUnitPrice}
                                        onValueChange={setDraftUnitPrice}
                                        className={cn(MODAL_CONTROL_CLASS, 'pl-8 pr-3')}
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-2">
                                <label className="text-xs font-semibold text-slate-700">
                                    Potongan (Diskon)
                                </label>
                                <div className="mt-1.5 flex h-10 items-center overflow-hidden rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-2 focus-within:border-blue-500 focus-within:bg-white">
                                    <span className="text-[11px] font-semibold text-slate-400">
                                        {draftDiscountMode === 'fixed' ? 'Rp' : ''}
                                    </span>
                                    {draftDiscountMode === 'fixed' ? (
                                        <RupiahInput
                                            hidePrefix
                                            min={0}
                                            value={draftDiscountVal}
                                            onValueChange={setDraftDiscountVal}
                                            className="w-full min-w-0 bg-transparent px-1.5 text-xs font-semibold text-slate-800 outline-none"
                                        />
                                    ) : (
                                        <input
                                            type="number"
                                            min={0}
                                            value={draftDiscountVal}
                                            onChange={(e) => setDraftDiscountVal(Number(e.target.value || 0))}
                                            className="font-num w-full min-w-0 bg-transparent px-1.5 text-xs font-semibold text-slate-800 outline-none"
                                        />
                                    )}
                                    <div className="inline-flex shrink-0 overflow-hidden rounded-[6px] border border-slate-200 bg-white text-[10px] font-bold">
                                        <button
                                            type="button"
                                            onClick={() => setDraftDiscountMode('fixed')}
                                            className={cn(
                                                'px-1.5 py-1',
                                                draftDiscountMode === 'fixed'
                                                    ? 'bg-blue-50 text-blue-700'
                                                    : 'text-slate-400',
                                            )}
                                        >
                                            Rp
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDraftDiscountMode('percent')}
                                            className={cn(
                                                'px-1.5 py-1',
                                                draftDiscountMode === 'percent'
                                                    ? 'bg-blue-50 text-blue-700'
                                                    : 'text-slate-400',
                                            )}
                                        >
                                            %
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="lg:col-span-2">
                                <button
                                    type="button"
                                    onClick={handleAddItem}
                                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0B66B8] to-[#0D3A8C] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Tambah
                                </button>
                            </div>
                        </div>

                        {/* Dark Navy Header Items Table */}
                        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-[#0F3278] text-[10.5px] font-bold tracking-wider text-white uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Material</th>
                                            <th className="px-3 py-3 text-right">Qty</th>
                                            <th className="px-3 py-3">Satuan</th>
                                            <th className="px-3 py-3 text-right">Harga</th>
                                            <th className="px-3 py-3 text-right">Diskon</th>
                                            <th className="px-4 py-3 text-right">Total</th>
                                            <th className="w-10 px-2 py-3" />
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 bg-white">
                                        {cartItems.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="px-5 py-16 text-center">
                                                    <Box className="mx-auto h-10 w-10 text-slate-300" />
                                                    <p className="mt-3 text-sm font-bold text-slate-700">
                                                        Daftar Item Masih Kosong
                                                    </p>
                                                    <p className="mx-auto mt-1 max-w-sm text-xs text-slate-400">
                                                        Pilih material di baris atas dan klik &lsquo;Tambah&rsquo; untuk memasukkannya ke dalam daftar belanja ini.
                                                    </p>
                                                </td>
                                            </tr>
                                        ) : (
                                            cartItems.map((it) => (
                                                <tr key={it.key} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3">
                                                        <p className="font-semibold text-slate-900">{it.material_name}</p>
                                                        <p className="text-[10.5px] text-slate-400">{it.category}</p>
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right font-semibold text-slate-800">
                                                        {it.quantity}
                                                    </td>
                                                    <td className="px-3 py-3 text-slate-600 uppercase">{it.unit}</td>
                                                    <td className="font-num px-3 py-3 text-right text-slate-700">
                                                        {formatRp(it.unit_price)}
                                                    </td>
                                                    <td className="font-num px-3 py-3 text-right text-rose-600">
                                                        {it.discount_amount > 0 ? `-${formatRp(it.discount_amount)}` : '—'}
                                                    </td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(it.line_total)}
                                                    </td>
                                                    <td className="px-2 py-3 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setCartItems((prev) => prev.filter((x) => x.key !== it.key))
                                                            }
                                                            className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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

                        {/* Bottom Split Summary & Actions */}
                        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-dashed border-slate-200 pt-5 lg:grid-cols-12">
                            <div className="lg:col-span-6">
                                <label className="text-xs font-semibold text-slate-700">
                                    Catatan Pembelian (Opsional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Misal: Barang dikirim bertahap..."
                                    className={cn(MODAL_TEXTAREA_CLASS, 'mt-1.5')}
                                />
                            </div>

                            <div className="space-y-3 lg:col-span-6 lg:pl-12">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="font-medium text-slate-500">Subtotal Belanja</span>
                                    <span className="font-num font-bold text-slate-900">
                                        {formatRp(subtotal)}
                                    </span>
                                </div>

                                <div className="flex items-center justify-between gap-4 text-xs">
                                    <span className="font-medium text-slate-500">Potongan / Diskon</span>
                                    <div className="flex h-9 w-40 items-center overflow-hidden rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-2 focus-within:border-blue-500 focus-within:bg-white">
                                        <span className="text-[11px] font-semibold text-slate-400">
                                            {globalDiscountMode === 'fixed' ? 'Rp' : ''}
                                        </span>
                                        {globalDiscountMode === 'fixed' ? (
                                            <RupiahInput
                                                hidePrefix
                                                min={0}
                                                value={globalDiscountVal}
                                                onValueChange={setGlobalDiscountVal}
                                                className="w-full min-w-0 bg-transparent px-1.5 text-xs font-semibold text-slate-800 outline-none"
                                            />
                                        ) : (
                                            <input
                                                type="number"
                                                min={0}
                                                value={globalDiscountVal}
                                                onChange={(e) => setGlobalDiscountVal(Number(e.target.value || 0))}
                                                className="font-num w-full min-w-0 bg-transparent px-1.5 text-xs font-semibold text-slate-800 outline-none"
                                            />
                                        )}
                                        <div className="inline-flex shrink-0 overflow-hidden rounded-[5px] border border-slate-200 bg-white text-[10px] font-bold">
                                            <button
                                                type="button"
                                                onClick={() => setGlobalDiscountMode('fixed')}
                                                className={cn(
                                                    'px-1.5 py-0.5',
                                                    globalDiscountMode === 'fixed'
                                                        ? 'bg-blue-50 text-blue-700'
                                                        : 'text-slate-400',
                                                )}
                                            >
                                                Rp
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setGlobalDiscountMode('percent')}
                                                className={cn(
                                                    'px-1.5 py-0.5',
                                                    globalDiscountMode === 'percent'
                                                        ? 'bg-blue-50 text-blue-700'
                                                        : 'text-slate-400',
                                                )}
                                            >
                                                %
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                                    <span className="text-sm font-bold text-slate-900">Total Transaksi</span>
                                    <span className="font-num text-xl font-bold text-[#0F3278]">
                                        {formatRp(grandTotal)}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-1">
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="h-10 rounded-[8px] border border-slate-200 bg-white text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        Reset Form
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0B66B8] to-[#0D3A8C] text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Simpan Transaksi
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </form>
            ) : (
                /* Riwayat Pembelian Proyek */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <ShoppingCart className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">
                                Riwayat Pembelian Material ({filteredHistory.length})
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value as 'all' | 'cash' | 'credit')}
                                    aria-label="Filter tipe pembelian"
                                    className="h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Tipe</option>
                                    <option value="cash">Lunas (Kas)</option>
                                    <option value="credit">Tempo / Kredit</option>
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchHistory}
                                    onChange={(e) => setSearchHistory(e.target.value)}
                                    placeholder="Cari supplier, material..."
                                    className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Ref / Invoice</th>
                                    <th className="px-4 py-3">Supplier &amp; Item</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-4 py-3 text-right">Total</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredHistory.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                            Belum ada pembelian material untuk proyek ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredHistory.map((p) => {
                                        const pm = PAYMENT_STATUS_META[p.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                                        return (
                                            <tr key={p.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3 whitespace-nowrap text-slate-600">
                                                    {p.purchase_date_formatted}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setDetailSubTab('items');
                                                            setDetailPurchaseId(p.id);
                                                        }}
                                                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B] transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                                                    >
                                                        {p.ref_no}
                                                    </button>
                                                    {p.invoice_number && (
                                                        <p className="mt-0.5 text-[10.5px] text-slate-400">{p.invoice_number}</p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-900">{p.supplier_name}</p>
                                                    <p className="max-w-xs truncate text-[10.5px] text-slate-500">
                                                        {p.items.map((i) => `${i.material_name} (${i.quantity} ${i.unit})`).join(', ')}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={cn('rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', pm.badgeClass)}>
                                                        {p.payment_type === 'cash' ? 'Lunas (Kas)' : pm.label}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold whitespace-nowrap text-slate-900">
                                                    {formatRp(p.total_amount)}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDetailSubTab('items');
                                                                setDetailPurchaseId(p.id);
                                                            }}
                                                            title="Lihat Detail Transaksi"
                                                            className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </button>
                                                        {canViewFinancials && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(p)}
                                                                title="Edit Pembelian"
                                                                className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-amber-300 hover:text-amber-600"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                        )}
                                                        {canViewFinancials && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (confirm(`Hapus pembelian ${p.ref_no}? Mutasi kas/hutang terkait juga akan dibatalkan.`)) {
                                                                        router.delete(route('construction.purchases.destroy', p.id), {
                                                                            preserveScroll: true,
                                                                        });
                                                                    }
                                                                }}
                                                                title="Hapus Pembelian"
                                                                className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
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

            {/* ===================== MODAL 1: PEMBAYARAN TRANSAKSI (Gambar 4) ===================== */}
            {confirmPayOpen && (
                <div
                    onClick={() => !submitting && setConfirmPayOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wallet className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                        Pembayaran Transaksi
                                    </h3>
                                    <p className="text-[11.5px] text-slate-500">
                                        Lengkapi detail pembayaran dan unggah nota untuk menyelesaikan transaksi.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setConfirmPayOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitConfirmedPurchase} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                                {/* Card 1: Ringkasan Pembayaran */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3 flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        Ringkasan Pembayaran
                                    </div>
                                    <p className="text-[11.5px] font-medium text-slate-500">Total Transaksi</p>
                                    <p className="font-num mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
                                        {formatRp(grandTotal)}
                                    </p>
                                </div>

                                {/* Card 2: Detail Pembayaran */}
                                <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        Detail Pembayaran
                                    </div>

                                    {payError && (
                                        <div className="rounded-[8px] border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] font-semibold text-rose-700">
                                            {payError}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Nomor Invoice / POS</label>
                                            <input
                                                type="text"
                                                value={payInvoiceNumber}
                                                onChange={(e) => setPayInvoiceNumber(e.target.value)}
                                                placeholder="INV-XXX-XXXX"
                                                className={MODAL_CONTROL_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Sumber Dana (Kas Asal)</label>
                                            <div className="relative">
                                                <select
                                                    value={payAccountId}
                                                    onChange={(e) => setPayAccountId(e.target.value)}
                                                    className={MODAL_SELECT_CLASS}
                                                >
                                                    <option value="">Pilih bank / kas keluar...</option>
                                                    {accounts.map((a) => (
                                                        <option key={a.id} value={a.id}>
                                                            {a.code} · {a.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="sm:max-w-[50%]">
                                        <label className={MODAL_LABEL_CLASS}>Nominal Bayar</label>
                                        <div className="relative">
                                            <RupiahInput
                                                min={0}
                                                max={grandTotal}
                                                value={payAmount}
                                                onValueChange={setPayAmount}
                                                className={cn(MODAL_CONTROL_CLASS, 'pr-16 font-semibold text-slate-900')}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setPayAmount(grandTotal)}
                                                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[6px] px-2 py-1 text-[11px] font-bold text-blue-600 transition hover:bg-blue-50"
                                            >
                                                Lunas
                                            </button>
                                        </div>
                                        {payAmount < grandTotal && (
                                            <p className="font-num mt-1.5 text-[11px] font-medium text-amber-700">
                                                Sisa hutang otomatis tercatat: {formatRp(Math.max(0, grandTotal - payAmount))}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label className={MODAL_LABEL_CLASS}>Bukti Nota / Struk (Opsional)</label>
                                        <div
                                            onDragOver={(e) => e.preventDefault()}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                appendPayFiles(e.dataTransfer.files);
                                            }}
                                            className="flex flex-col items-center justify-center rounded-[10px] border border-dashed border-slate-200 bg-[#EEF2F6]/60 px-4 py-6 text-center"
                                        >
                                            {payReceipts.length > 0 ? (
                                                <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5">
                                                    {payReceipts.map((f, idx) => (
                                                        <FileThumb
                                                            key={`${f.name}-${idx}`}
                                                            file={f}
                                                            onRemove={() =>
                                                                setPayReceipts((prev) => prev.filter((_, i) => i !== idx))
                                                            }
                                                        />
                                                    ))}
                                                </div>
                                            ) : (
                                                <>
                                                    <UploadCloud className="mb-2 h-6 w-6 text-slate-400" />
                                                    <p className="text-xs font-bold text-slate-700">Tarik file ke sini</p>
                                                    <p className="mt-0.5 text-[10.5px] text-slate-400">
                                                        PNG, JPG max 5MB &middot; hingga 5 foto
                                                    </p>
                                                </>
                                            )}
                                            <input
                                                ref={payFileInputRef}
                                                type="file"
                                                multiple
                                                accept=".png,.jpg,.jpeg,.webp,.pdf"
                                                onChange={(e) => {
                                                    appendPayFiles(e.target.files);
                                                    e.target.value = '';
                                                }}
                                                className="hidden"
                                            />
                                            {payReceipts.length < 5 && (
                                                <button
                                                    type="button"
                                                    onClick={() => payFileInputRef.current?.click()}
                                                    className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                                                >
                                                    <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
                                                    Pilih File
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex items-center justify-end gap-2 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setConfirmPayOpen(false)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                                >
                                    {submitting ? 'Menyimpan...' : payAmount > 0 ? 'Bayar' : 'Simpan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== MODAL 2: DETAIL TRANSAKSI PEMBELIAN (Gambar 1–3) ===================== */}
            {detailPurchase && (() => {
                const pm = PAYMENT_STATUS_META[detailPurchase.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                const paidAmt = detailPurchase.paid_amount ?? (detailPurchase.payment_type === 'cash' ? detailPurchase.total_amount : 0);
                const remAmt = detailPurchase.remaining_amount ?? Math.max(0, detailPurchase.total_amount - paidAmt);
                return (
                    <div
                        onClick={() => setDetailPurchaseId(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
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
                                                <p className="text-base font-bold text-slate-900">{detailPurchase.supplier_name}</p>
                                                <p className="mt-0.5 text-[11.5px] text-slate-500">
                                                    <span className="font-mono font-semibold text-slate-600">{detailPurchase.ref_no}</span>
                                                    {' '}&middot; Pembelian material
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 text-[11.5px] sm:min-w-[265px]">
                                            <div className="flex items-center justify-between rounded-[8px] bg-[#EEF2F6]/80 px-3 py-1.5">
                                                <span className="text-slate-500">Total Belanja</span>
                                                <strong className="font-num text-slate-900">{formatRp(detailPurchase.total_amount)}</strong>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div className="flex items-center justify-between rounded-[8px] bg-emerald-50/75 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Terbayar</span>
                                                    <strong className="font-num text-[11px] text-emerald-700">{formatRp(paidAmt)}</strong>
                                                </div>
                                                <div className="flex items-center justify-between rounded-[8px] bg-amber-50/75 px-2.5 py-1.5">
                                                    <span className="text-[10.5px] text-slate-500">Sisa Tagihan</span>
                                                    <strong className="font-num text-[11px] text-amber-700">{formatRp(remAmt)}</strong>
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
                                                {projectName}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Card 2: 3 Pill Tabs */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="inline-flex flex-wrap gap-1 rounded-full bg-slate-100 p-1 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('items')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'items'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Package className="h-3.5 w-3.5 text-orange-500" />
                                            Rincian Item ({detailPurchase.items.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('payments')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'payments'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
                                            Pembayaran ({detailPayments.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDetailSubTab('photos')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition',
                                                detailSubTab === 'photos'
                                                    ? 'bg-white text-blue-700 shadow-2xs ring-1 ring-blue-500/40'
                                                    : 'text-slate-600 hover:text-slate-900',
                                            )}
                                        >
                                            <ImageIcon className="h-3.5 w-3.5 text-rose-500" />
                                            Foto Nota ({detailReceipts.length})
                                        </button>
                                    </div>

                                    {detailSubTab === 'items' && (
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
                                                            <td className="px-4 py-2.5 font-medium text-slate-900">{it.material_name}</td>
                                                            <td className="font-num px-3 py-2.5 text-right whitespace-nowrap text-slate-700">
                                                                {Number(it.quantity).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {it.unit}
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

                                    {detailSubTab === 'payments' && (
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
                                                                <td className="px-3 py-2.5 text-slate-700">{pay.account_name}</td>
                                                                <td className="px-4 py-2.5 text-center">
                                                                    {canViewFinancials ? (
                                                                        <button
                                                                            type="button"
                                                                            title="Edit transaksi"
                                                                            onClick={() => openEditModal(detailPurchase)}
                                                                            className="inline-flex h-7 w-7 items-center justify-center rounded-[7px] text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                                                                        >
                                                                            <Pencil className="h-3.5 w-3.5" />
                                                                        </button>
                                                                    ) : (
                                                                        <span className="text-slate-300">—</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}

                                    {detailSubTab === 'photos' && (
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
                                                                isPdfUrl(url)
                                                                    ? window.open(url, '_blank', 'noopener,noreferrer')
                                                                    : setLightboxUrl(url)
                                                            }
                                                            className="group text-left"
                                                        >
                                                            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-[10px] border border-slate-200 bg-slate-50 transition group-hover:border-blue-400 group-hover:shadow-sm">
                                                                {isPdfUrl(url) ? (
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
                                                                {isPdfUrl(url) ? `PDF ${idx + 1}` : `Foto ${idx + 1}`}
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
                                <span className={cn('inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 text-[11px] font-semibold', pm.badgeClass)}>
                                    <CheckCircle2 className="h-3 w-3" />
                                    {pm.label}
                                </span>
                                <div className="flex items-center gap-2">
                                    {canViewFinancials && (
                                        <button
                                            type="button"
                                            onClick={() => openEditModal(detailPurchase)}
                                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                        >
                                            <Pencil className="h-3.5 w-3.5" />
                                            Edit
                                        </button>
                                    )}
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

            {/* ===================== MODAL 3: EDIT TRANSAKSI PEMBELIAN ===================== */}
            {editingPurchase && (
                <div
                    onClick={() => !editSubmitting && setEditingPurchase(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-amber-600 shadow-2xs">
                                    <Pencil className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                        Edit Pembelian {editingPurchase.ref_no}
                                    </h3>
                                    <p className="text-[11.5px] text-slate-500">
                                        Perbarui rincian item, tanggal, supplier, atau foto nota. Mutasi kas/hutang ikut tersinkron otomatis.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={editSubmitting}
                                onClick={() => setEditingPurchase(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-500 hover:bg-slate-50"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitEditPurchase} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                                {editError && (
                                    <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                                        {editError}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 gap-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs sm:grid-cols-2">
                                    <div>
                                        <label className={MODAL_LABEL_CLASS}>
                                            Supplier <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            list="edit-suppliers-list"
                                            required
                                            value={editSupplierName}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setEditSupplierName(val);
                                                const match = suppliers.find((s) => s.name === val);
                                                setEditSupplierId(match ? String(match.id) : '');
                                            }}
                                            className={MODAL_CONTROL_CLASS}
                                        />
                                        <datalist id="edit-suppliers-list">
                                            {suppliers.map((s) => (
                                                <option key={s.id} value={s.name} />
                                            ))}
                                        </datalist>
                                    </div>
                                    <div>
                                        <label className={MODAL_LABEL_CLASS}>
                                            Tanggal Transaksi <span className="text-rose-500">*</span>
                                        </label>
                                        <ConstructionDatePicker
                                            required
                                            value={editPurchaseDate}
                                            onChange={setEditPurchaseDate}
                                            className={MODAL_DATE_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={MODAL_LABEL_CLASS}>Nomor Invoice / POS</label>
                                        <input
                                            type="text"
                                            value={editInvoiceNumber}
                                            onChange={(e) => setEditInvoiceNumber(e.target.value)}
                                            placeholder="INV-XXX-XXXX"
                                            className={MODAL_CONTROL_CLASS}
                                        />
                                    </div>
                                    {editingPurchase.payment_type === 'cash' ? (
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Sumber Dana (Kas/Bank)</label>
                                            <div className="relative">
                                                <select
                                                    value={editAccountId}
                                                    onChange={(e) => setEditAccountId(e.target.value)}
                                                    className={MODAL_SELECT_CLASS}
                                                >
                                                    {accounts.map((a) => (
                                                        <option key={a.id} value={a.id}>
                                                            {a.code} · {a.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    ) : (
                                        <div>
                                            <label className={MODAL_LABEL_CLASS}>Jatuh Tempo</label>
                                            <ConstructionDatePicker
                                                value={editDueDate}
                                                onChange={setEditDueDate}
                                                className={MODAL_DATE_CLASS}
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Items editor */}
                                <div className="rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div className="mb-3 flex items-center justify-between">
                                        <h4 className="text-[13px] font-bold text-slate-800">
                                            Rincian Item ({editItems.length})
                                        </h4>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEditItems((prev) => [
                                                    ...prev,
                                                    {
                                                        key: `new-${Date.now()}-${Math.random()}`,
                                                        material_id: '',
                                                        material_name: '',
                                                        category: 'Material',
                                                        quantity: 1,
                                                        unit: 'Pcs',
                                                        unit_price: 0,
                                                        discount_amount: 0,
                                                        line_total: 0,
                                                    },
                                                ])
                                            }
                                            className="inline-flex h-8 items-center gap-1 rounded-[8px] border border-blue-200 bg-blue-50/70 px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                                        >
                                            <Plus className="h-3.5 w-3.5" />
                                            Tambah Baris
                                        </button>
                                    </div>

                                    <div className="space-y-2.5">
                                        {editItems.map((it, idx) => (
                                            <div key={it.key} className="grid grid-cols-12 items-center gap-2 rounded-[10px] border border-slate-200/70 bg-[#F8FAFC] p-2.5">
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="Nama material"
                                                    value={it.material_name}
                                                    onChange={(e) =>
                                                        setEditItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, material_name: e.target.value } : x)),
                                                        )
                                                    }
                                                    className={cn(MODAL_CONTROL_CLASS, 'col-span-12 h-9 sm:col-span-4')}
                                                />
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0.01"
                                                    required
                                                    value={it.quantity}
                                                    onChange={(e) =>
                                                        setEditItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) || 0 } : x)),
                                                        )
                                                    }
                                                    className={cn(MODAL_CONTROL_CLASS, 'font-num col-span-3 h-9 px-2 sm:col-span-2')}
                                                />
                                                <input
                                                    type="text"
                                                    required
                                                    placeholder="Satuan"
                                                    value={it.unit}
                                                    onChange={(e) =>
                                                        setEditItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)),
                                                        )
                                                    }
                                                    className={cn(MODAL_CONTROL_CLASS, 'col-span-4 h-9 px-2 sm:col-span-2')}
                                                />
                                                <RupiahInput
                                                    min={0}
                                                    value={it.unit_price}
                                                    onValueChange={(val) =>
                                                        setEditItems((prev) =>
                                                            prev.map((x, i) => (i === idx ? { ...x, unit_price: val } : x)),
                                                        )
                                                    }
                                                    className={cn(MODAL_CONTROL_CLASS, 'col-span-4 h-9 px-2 sm:col-span-3')}
                                                />
                                                <button
                                                    type="button"
                                                    disabled={editItems.length <= 1}
                                                    onClick={() => setEditItems((prev) => prev.filter((_, i) => i !== idx))}
                                                    className="col-span-1 flex h-9 items-center justify-center rounded-[8px] text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium text-slate-500">Diskon Global:</span>
                                            <div className="flex h-8 w-36 items-center overflow-hidden rounded-[7px] border border-slate-200 bg-[#EEF2F6] px-2">
                                                {editDiscountMode === 'fixed' ? (
                                                    <RupiahInput
                                                        hidePrefix
                                                        min={0}
                                                        value={editDiscountVal}
                                                        onValueChange={setEditDiscountVal}
                                                        className="w-full min-w-0 bg-transparent text-xs font-semibold outline-none"
                                                    />
                                                ) : (
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={editDiscountVal}
                                                        onChange={(e) => setEditDiscountVal(Number(e.target.value) || 0)}
                                                        className="font-num w-full min-w-0 bg-transparent text-xs font-semibold outline-none"
                                                    />
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setEditDiscountMode((m) => (m === 'fixed' ? 'percent' : 'fixed'))}
                                                    className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-blue-700"
                                                >
                                                    {editDiscountMode === 'fixed' ? 'Rp' : '%'}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-slate-500">Total Baru: </span>
                                            <strong className="font-num text-sm text-[#0F3278]">{formatRp(editGrandTotal)}</strong>
                                        </div>
                                    </div>
                                </div>

                                {/* Notes & Photos */}
                                <div className="space-y-3.5 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div>
                                        <label className={MODAL_LABEL_CLASS}>Catatan</label>
                                        <textarea
                                            rows={2}
                                            value={editNotes}
                                            onChange={(e) => setEditNotes(e.target.value)}
                                            className={MODAL_TEXTAREA_CLASS}
                                        />
                                    </div>

                                    <div>
                                        <label className={MODAL_LABEL_CLASS}>
                                            Foto Nota ({editExistingReceipts.length + editNewReceipts.length}/5)
                                        </label>
                                        <div className="flex flex-wrap items-center gap-2.5">
                                            {editExistingReceipts.map((url, idx) => (
                                                <div key={`${url}-${idx}`} className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-[8px] border border-slate-200 bg-slate-50">
                                                    {isPdfUrl(url) ? (
                                                        <FileText className="h-6 w-6 text-rose-500" />
                                                    ) : (
                                                        <img src={url} alt={`Nota ${idx + 1}`} className="h-full w-full object-cover" />
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setEditExistingReceipts((prev) => prev.filter((_, i) => i !== idx))
                                                        }
                                                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-white shadow-xs"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            ))}
                                            {editNewReceipts.map((f, idx) => (
                                                <FileThumb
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
                                                    className="flex h-20 w-20 flex-col items-center justify-center rounded-[8px] border border-dashed border-slate-300 bg-[#EEF2F6]/60 text-[10px] font-semibold text-slate-500 hover:border-blue-400 hover:text-blue-600"
                                                >
                                                    <Plus className="mb-1 h-4 w-4" />
                                                    Tambah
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
                            </div>

                            <div className="mx-6 mt-1 mb-5 flex items-center justify-end gap-2 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <button
                                    type="button"
                                    disabled={editSubmitting}
                                    onClick={() => setEditingPurchase(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editSubmitting}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-60"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    {editSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===================== LIGHTBOX FOTO NOTA ===================== */}
            {lightboxUrl && (
                <div
                    onClick={() => setLightboxUrl(null)}
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
                >
                    <button
                        type="button"
                        onClick={() => setLightboxUrl(null)}
                        aria-label="Tutup pratinjau foto"
                        className="absolute top-5 right-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
                    >
                        <X className="h-5 w-5" />
                    </button>
                    <img
                        src={lightboxUrl}
                        alt="Pratinjau Foto Nota"
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
                    />
                </div>
            )}
        </div>
    );
}
