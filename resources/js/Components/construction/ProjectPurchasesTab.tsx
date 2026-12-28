import * as React from 'react';
import { useMemo, useState } from 'react';
import { router } from '@inertiajs/react';
import {
    ArrowLeft,
    Box,
    CheckCircle2,
    ExternalLink,
    Eye,
    FileText,
    Plus,
    Search,
    ShoppingCart,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { BankCardAccount } from '@/Components/construction/BankCardWallet';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { formatRp, PAYMENT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';

export interface ProjectPurchaseRow {
    id: number;
    ref_no: string;
    supplier_name: string;
    account_name: string | null;
    purchase_date?: string;
    purchase_date_formatted: string;
    invoice_number: string | null;
    payment_type: 'cash' | 'credit';
    payment_status: string;
    due_date?: string | null;
    subtotal?: number;
    discount_amount?: number;
    total_amount: number;
    notes?: string | null;
    receipt_url: string | null;
    items: Array<{
        id: number;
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

const COMMON_UNITS = ['Sak', 'm³', 'Batang', 'Pcs', 'Kg', 'Zak', 'Unit', 'Pack', 'Rit', 'Truk', 'Ls', 'Lembar', 'Dus', 'Pasang'];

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

    // Card 1 state
    const [paymentType, setPaymentType] = useState<'cash' | 'credit'>('cash');
    const [supplierId, setSupplierId] = useState('');
    const [supplierName, setSupplierName] = useState('');
    const [purchaseDate, setPurchaseDate] = useState(todayIso);
    const [invoiceNumber, setInvoiceNumber] = useState('');
    const [accountId, setAccountId] = useState(accounts[0]?.id ? String(accounts[0].id) : '');
    const [dueDate, setDueDate] = useState('');
    const [receiptFile, setReceiptFile] = useState<File | null>(null);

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

    // History filters & detail modal
    const [searchHistory, setSearchHistory] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'cash' | 'credit'>('all');
    const [detailPurchase, setDetailPurchase] = useState<ProjectPurchaseRow | null>(null);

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
        setInvoiceNumber('');
        setDueDate('');
        setReceiptFile(null);
        setCartItems([]);
        setNotes('');
        setGlobalDiscountMode('fixed');
        setGlobalDiscountVal(0);
        setFormError(null);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!supplierName.trim() && !supplierId) {
            setFormError('Supplier wajib dipilih atau diisi.');
            return;
        }
        if (paymentType === 'cash' && !accountId) {
            setFormError('Sumber rekening / kas wajib dipilih untuk pembelian lunas.');
            return;
        }
        if (cartItems.length === 0) {
            setFormError('Tambahkan minimal 1 item material ke daftar belanja.');
            return;
        }
        setFormError(null);
        setSubmitting(true);

        const payload = {
            project_id: projectId,
            supplier_id: supplierId || null,
            supplier_name: supplierName.trim() || null,
            account_id: paymentType === 'cash' ? accountId : null,
            purchase_date: purchaseDate,
            invoice_number: invoiceNumber.trim() || null,
            payment_type: paymentType,
            due_date: paymentType === 'credit' && dueDate ? dueDate : null,
            discount_type: globalDiscountMode,
            discount_value: globalDiscountVal,
            notes: notes.trim() || null,
            receipt: receiptFile,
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
                resetForm();
                setSubTab('history');
            },
            onFinish: () => setSubmitting(false),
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
                <form onSubmit={handleSubmit} className="space-y-5">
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

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Jenis Pembelian <span className="text-rose-500">*</span>
                                </label>
                                <select
                                    value={paymentType}
                                    onChange={(e) => setPaymentType(e.target.value as 'cash' | 'credit')}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="cash">Beli Langsung / Lunas</option>
                                    <option value="credit">Hutang / Tempo</option>
                                </select>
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
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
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
                                <input
                                    type="date"
                                    required
                                    value={purchaseDate}
                                    onChange={(e) => setPurchaseDate(e.target.value)}
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Nomor Invoice / POS
                                </label>
                                <input
                                    type="text"
                                    value={invoiceNumber}
                                    onChange={(e) => setInvoiceNumber(e.target.value)}
                                    placeholder="INV-XXX-XXXX"
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>

                            {paymentType === 'cash' ? (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Sumber Rekening / Kas <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                        value={accountId}
                                        onChange={(e) => setAccountId(e.target.value)}
                                        className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-medium text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        {accounts.length === 0 && (
                                            <option value="">Belum ada rekening/kas</option>
                                        )}
                                        {accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.code} · {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">
                                        Jatuh Tempo
                                    </label>
                                    <input
                                        type="date"
                                        value={dueDate}
                                        onChange={(e) => setDueDate(e.target.value)}
                                        className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-semibold text-slate-700">
                                    Upload Foto Nota (Opsional)
                                </label>
                                <label className="mt-1.5 flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 text-xs text-slate-500 transition hover:border-blue-400 hover:bg-blue-50/30">
                                    <Upload className="h-3.5 w-3.5 shrink-0" />
                                    <span className="truncate">
                                        {receiptFile ? receiptFile.name : 'Pilih foto nota / PDF...'}
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/*,.pdf"
                                        className="hidden"
                                        onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                                    />
                                </label>
                            </div>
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
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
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
                                    className="font-num mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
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
                                    className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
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
                                        className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-8 text-xs font-semibold text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
                                    />
                                </div>
                            </div>

                            <div className="lg:col-span-2">
                                <label className="text-xs font-semibold text-slate-700">
                                    Potongan (Diskon)
                                </label>
                                <div className="mt-1.5 flex h-10 items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 px-2 focus-within:border-blue-400 focus-within:bg-white">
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
                                    <div className="inline-flex shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white text-[10px] font-bold">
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
                                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B66B8] to-[#0D3A8C] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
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
                                                    <td className="px-3 py-3 uppercase text-slate-600">{it.unit}</td>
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
                                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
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
                                    <div className="flex h-9 w-40 items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 px-2 focus-within:border-blue-400 focus-within:bg-white">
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
                                        <div className="inline-flex shrink-0 overflow-hidden rounded-md border border-slate-200 bg-white text-[10px] font-bold">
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
                                        className="h-10 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                    >
                                        Reset Form
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0B66B8] to-[#0D3A8C] text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                                    >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        {submitting ? 'Menyimpan...' : 'Simpan Transaksi'}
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
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'cash' | 'credit')}
                                aria-label="Filter tipe pembelian"
                                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
                            >
                                <option value="all">Semua Tipe</option>
                                <option value="cash">Lunas (Kas)</option>
                                <option value="credit">Tempo / Kredit</option>
                            </select>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchHistory}
                                    onChange={(e) => setSearchHistory(e.target.value)}
                                    placeholder="Cari supplier, material..."
                                    className="h-9 w-52 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-400 focus:bg-white"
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
                                                <td className="px-5 py-3 text-slate-600">{p.purchase_date_formatted}</td>
                                                <td className="px-4 py-3">
                                                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                        {p.ref_no}
                                                    </span>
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
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(p.total_amount)}
                                                </td>
                                                <td className="px-5 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setDetailPurchase(p)}
                                                            title="Lihat Item"
                                                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </button>
                                                        {p.receipt_url && (
                                                            <a
                                                                href={p.receipt_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                title="Lihat Nota"
                                                                className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                                                            >
                                                                <ExternalLink className="h-3.5 w-3.5" />
                                                            </a>
                                                        )}
                                                        {canViewFinancials && (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (confirm(`Hapus pembelian ${p.ref_no}?`)) {
                                                                        router.delete(route('construction.purchases.destroy', p.id), {
                                                                            preserveScroll: true,
                                                                        });
                                                                    }
                                                                }}
                                                                title="Hapus"
                                                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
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

            {/* Modal: Detail Nota Pembelian */}
            {detailPurchase && (
                <div
                    onClick={() => setDetailPurchase(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <div>
                                <p className="font-mono text-[11px] font-bold text-blue-700">{detailPurchase.ref_no}</p>
                                <h3 className="text-sm font-bold text-slate-900">{detailPurchase.supplier_name}</h3>
                            </div>
                            <button type="button" onClick={() => setDetailPurchase(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="space-y-3 p-5 text-xs">
                            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                                {detailPurchase.items.map((it) => (
                                    <div key={it.id} className="flex items-center justify-between px-3.5 py-2.5">
                                        <div>
                                            <p className="font-semibold text-slate-900">{it.material_name}</p>
                                            <p className="text-[10.5px] text-slate-500">
                                                {it.quantity} {it.unit} × {formatRp(it.unit_price)}
                                            </p>
                                        </div>
                                        <span className="font-num font-bold text-slate-900">{formatRp(it.total_price)}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-sm font-bold">
                                <span>Total Transaksi</span>
                                <span className="font-num text-[#0F3278]">{formatRp(detailPurchase.total_amount)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
