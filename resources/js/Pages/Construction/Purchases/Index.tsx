import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    ExternalLink,
    FileSpreadsheet,
    History,
    Plus,
    ShoppingCart,
    Trash2,
    Upload,
} from 'lucide-react';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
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
}

interface PurchaseRecord {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    supplier_name: string;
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
    notes: string | null;
    receipt_url: string | null;
    items_count: number;
    items: Array<{
        id: number;
        material_name: string;
        category: string;
        quantity: number;
        unit: string;
        unit_price: number;
        discount_amount: number;
        total_price: number;
    }>;
}

interface PosItem {
    material_id: string;
    material_name: string;
    category: string;
    quantity: number;
    unit: string;
    unit_price: number;
    discount_amount: number;
}

interface BulkRow {
    project_id: string;
    purchase_date: string;
    supplier_id: string;
    supplier_name: string;
    invoice_number: string;
    material_name: string;
    category: string;
    quantity: number;
    unit: string;
    total_amount: number;
    payment_type: 'cash' | 'credit';
    account_id: string;
    due_date: string;
    notes: string;
    receipt: File | null;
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

export default function ConstructionPurchasesIndex({
    canViewFinancials,
    todayIso,
    projects,
    suppliers,
    materials,
    accounts,
    purchases,
}: Props) {
    const [tab, setTab] = useState<'pos' | 'bulk' | 'history'>('pos');
    const [searchQuery, setSearchQuery] = useState('');
    const [projectFilter, setProjectFilter] = useState('all');

    const defaultProjectId = projects[0]?.id ? String(projects[0].id) : '';
    const defaultAccountId = accounts[0]?.id ? String(accounts[0].id) : '';

    // TAB 1: POS FORM
    const posForm = useForm({
        project_id: defaultProjectId,
        supplier_id: '',
        supplier_name: '',
        account_id: defaultAccountId,
        purchase_date: todayIso,
        invoice_number: '',
        payment_type: 'cash' as 'cash' | 'credit',
        due_date: '',
        discount_type: 'fixed' as 'fixed' | 'percent',
        discount_value: 0,
        notes: '',
        receipt: null as File | null,
        items: [
            {
                material_id: '',
                material_name: '',
                category: 'Struktur',
                quantity: 1,
                unit: 'Sak',
                unit_price: 0,
                discount_amount: 0,
            },
        ] as PosItem[],
    });

    const posSubtotal = posForm.data.items.reduce(
        (sum, it) => sum + Math.max(0, Math.round(Number(it.quantity || 0) * Number(it.unit_price || 0)) - Number(it.discount_amount || 0)),
        0,
    );
    const posDiscountAmt =
        posForm.data.discount_type === 'percent'
            ? Math.round((posSubtotal * Math.min(100, Number(posForm.data.discount_value || 0))) / 100)
            : Math.min(posSubtotal, Number(posForm.data.discount_value || 0));
    const posTotal = Math.max(0, posSubtotal - posDiscountAmt);

    const updatePosItem = (idx: number, patch: Partial<PosItem>) => {
        posForm.setData(
            'items',
            posForm.data.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
        );
    };

    const selectCatalogMaterial = (idx: number, materialId: string) => {
        const found = materials.find((m) => String(m.id) === materialId);
        if (!found) {
            updatePosItem(idx, { material_id: '' });
            return;
        }
        updatePosItem(idx, {
            material_id: String(found.id),
            material_name: found.name,
            category: found.category,
            unit: found.unit,
            unit_price: found.default_price,
        });
    };

    const submitPos = (e: React.FormEvent) => {
        e.preventDefault();
        posForm.post(route('construction.purchases.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                posForm.reset('invoice_number', 'notes', 'receipt', 'discount_value');
                posForm.setData('items', [
                    {
                        material_id: '',
                        material_name: '',
                        category: 'Struktur',
                        quantity: 1,
                        unit: 'Sak',
                        unit_price: 0,
                        discount_amount: 0,
                    },
                ]);
                setTab('history');
            },
        });
    };

    // TAB 2: BULK INPUT NOTA ("Satu baris = satu nota")
    const makeEmptyBulkRow = (): BulkRow => ({
        project_id: defaultProjectId,
        purchase_date: todayIso,
        supplier_id: '',
        supplier_name: '',
        invoice_number: '',
        material_name: '',
        category: 'Material',
        quantity: 1,
        unit: 'Ls',
        total_amount: 0,
        payment_type: 'cash',
        account_id: defaultAccountId,
        due_date: '',
        notes: '',
        receipt: null,
    });

    const [bulkRows, setBulkRows] = useState<BulkRow[]>([makeEmptyBulkRow(), makeEmptyBulkRow()]);
    const [bulkSubmitting, setBulkSubmitting] = useState(false);

    const updateBulkRow = (idx: number, patch: Partial<BulkRow>) => {
        setBulkRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
    };

    const handleSubmitBulk = (e: React.FormEvent) => {
        e.preventDefault();
        const validRows = bulkRows.filter((r) => r.project_id && r.material_name.trim() !== '' && r.total_amount > 0);
        if (validRows.length === 0) return;

        setBulkSubmitting(true);
        const fd = new FormData();
        validRows.forEach((row, idx) => {
            fd.append(`rows[${idx}][project_id]`, row.project_id);
            fd.append(`rows[${idx}][purchase_date]`, row.purchase_date);
            if (row.supplier_id) fd.append(`rows[${idx}][supplier_id]`, row.supplier_id);
            if (row.supplier_name) fd.append(`rows[${idx}][supplier_name]`, row.supplier_name);
            if (row.invoice_number) fd.append(`rows[${idx}][invoice_number]`, row.invoice_number);
            fd.append(`rows[${idx}][material_name]`, row.material_name);
            fd.append(`rows[${idx}][category]`, row.category || 'Material');
            fd.append(`rows[${idx}][quantity]`, String(row.quantity || 1));
            fd.append(`rows[${idx}][unit]`, row.unit || 'Ls');
            fd.append(`rows[${idx}][total_amount]`, String(row.total_amount));
            fd.append(`rows[${idx}][payment_type]`, row.payment_type);
            if (row.payment_type === 'cash' && row.account_id) {
                fd.append(`rows[${idx}][account_id]`, row.account_id);
            }
            if (row.payment_type === 'credit' && row.due_date) {
                fd.append(`rows[${idx}][due_date]`, row.due_date);
            }
            if (row.notes) fd.append(`rows[${idx}][notes]`, row.notes);
            if (row.receipt) fd.append(`rows[${idx}][receipt]`, row.receipt);
        });

        router.post(route('construction.purchases.bulk'), fd, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setBulkRows([makeEmptyBulkRow()]);
                setTab('history');
            },
            onFinish: () => setBulkSubmitting(false),
        });
    };

    const filteredPurchases = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return purchases.filter((p) => {
            if (projectFilter !== 'all' && String(p.project_id) !== projectFilter) return false;
            if (!q) return true;
            return (
                p.ref_no.toLowerCase().includes(q) ||
                p.supplier_name.toLowerCase().includes(q) ||
                p.project_name.toLowerCase().includes(q) ||
                (p.invoice_number || '').toLowerCase().includes(q)
            );
        });
    }, [purchases, searchQuery, projectFilter]);

    return (
        <ConstructionShell
            activeNav="purchases"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari nomor nota, supplier, atau proyek..."
        >
            <Head title="Pembelian Material & Bulk Nota — RIM Konstruksi" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Pembelian Material &amp; Bulk Input Nota
                        </h1>
                        <p className="text-xs text-slate-500">
                            Input sekali: nota <strong>Lunas</strong> otomatis potong Kas/Bank, nota <strong>Kredit</strong> otomatis masuk Hutang Supplier, dan seluruh item teragregasi ke <strong>Material Proyek</strong>.
                        </p>
                    </div>
                    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                        {[
                            { key: 'pos', label: 'Input Transaksi (POS)', icon: ShoppingCart },
                            { key: 'bulk', label: 'Bulk Input Nota', icon: FileSpreadsheet },
                            { key: 'history', label: `Riwayat (${purchases.length})`, icon: History },
                        ].map((t) => {
                            const Icon = t.icon;
                            return (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setTab(t.key as typeof tab)}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-semibold transition',
                                        tab === t.key
                                            ? 'bg-[#12203B] text-white'
                                            : 'text-slate-600 hover:text-slate-900',
                                    )}
                                >
                                    <Icon className="h-3.5 w-3.5" />
                                    {t.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* TAB 1: POS */}
                {tab === 'pos' && (
                    <form
                        onSubmit={submitPos}
                        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Proyek *</label>
                                <select
                                    required
                                    value={posForm.data.project_id}
                                    onChange={(e) => posForm.setData('project_id', e.target.value)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                >
                                    <option value="">-- Pilih Proyek --</option>
                                    {projects.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.code} · {p.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Jenis Pembelian *</label>
                                <select
                                    value={posForm.data.payment_type}
                                    onChange={(e) =>
                                        posForm.setData('payment_type', e.target.value as 'cash' | 'credit')
                                    }
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                                >
                                    <option value="cash">Beli Langsung / Lunas (Potong Kas)</option>
                                    <option value="credit">Kredit / Hutang Supplier</option>
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Tanggal Transaksi *</label>
                                <ConstructionDatePicker
                                    required
                                    value={posForm.data.purchase_date}
                                    onChange={(val) => posForm.setData('purchase_date', val)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">No. Nota / Invoice Toko</label>
                                <input
                                    type="text"
                                    value={posForm.data.invoice_number}
                                    onChange={(e) => posForm.setData('invoice_number', e.target.value)}
                                    placeholder="Opsional"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 font-mono text-xs"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Pilih Supplier (Master)</label>
                                <select
                                    value={posForm.data.supplier_id}
                                    onChange={(e) => {
                                        const sid = e.target.value;
                                        const found = suppliers.find((s) => String(s.id) === sid);
                                        posForm.setData((prev) => ({
                                            ...prev,
                                            supplier_id: sid,
                                            supplier_name: found ? found.name : prev.supplier_name,
                                        }));
                                    }}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                >
                                    <option value="">Ketik manual di samping...</option>
                                    {suppliers.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.code} · {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nama Supplier / Toko *</label>
                                <input
                                    type="text"
                                    required
                                    value={posForm.data.supplier_name}
                                    onChange={(e) => posForm.setData('supplier_name', e.target.value)}
                                    placeholder="TB Sinar Jaya"
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            {posForm.data.payment_type === 'cash' ? (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Sumber Dana (Kas/Bank) *</label>
                                    <select
                                        required
                                        value={posForm.data.account_id}
                                        onChange={(e) => posForm.setData('account_id', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        <option value="">-- Pilih Rekening / Kas --</option>
                                        {accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.code} · {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Jatuh Tempo Hutang</label>
                                    <ConstructionDatePicker
                                        value={posForm.data.due_date}
                                        onChange={(val) => posForm.setData('due_date', val)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            )}
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Foto Nota / Struk</label>
                                <label className="mt-1 flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-600 hover:bg-slate-100">
                                    <Upload className="h-3.5 w-3.5 text-[#1B3158]" />
                                    <span className="truncate">
                                        {posForm.data.receipt ? posForm.data.receipt.name : 'Upload JPG/PNG/PDF'}
                                    </span>
                                    <input
                                        type="file"
                                        accept="image/*,.pdf"
                                        className="hidden"
                                        onChange={(e) => posForm.setData('receipt', e.target.files?.[0] ?? null)}
                                    />
                                </label>
                            </div>
                        </div>

                        {/* Item Builder Table */}
                        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <p className="text-xs font-bold text-slate-900">Daftar Item Material</p>
                                <button
                                    type="button"
                                    onClick={() =>
                                        posForm.setData('items', [
                                            ...posForm.data.items,
                                            {
                                                material_id: '',
                                                material_name: '',
                                                category: 'Struktur',
                                                quantity: 1,
                                                unit: 'Pcs',
                                                unit_price: 0,
                                                discount_amount: 0,
                                            },
                                        ])
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-[#12203B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    <Plus className="h-3 w-3" /> Tambah Item
                                </button>
                            </div>
                            <div className="space-y-2">
                                {posForm.data.items.map((item, idx) => {
                                    const lineTotal = Math.max(
                                        0,
                                        Math.round(Number(item.quantity || 0) * Number(item.unit_price || 0)) -
                                            Number(item.discount_amount || 0),
                                    );
                                    return (
                                        <div
                                            key={idx}
                                            className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
                                        >
                                            <select
                                                value={item.material_id}
                                                onChange={(e) => selectCatalogMaterial(idx, e.target.value)}
                                                className="col-span-12 h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] sm:col-span-2"
                                            >
                                                <option value="">Katalog...</option>
                                                {materials.map((m) => (
                                                    <option key={m.id} value={m.id}>
                                                        {m.code} · {m.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <input
                                                type="text"
                                                required
                                                value={item.material_name}
                                                onChange={(e) =>
                                                    updatePosItem(idx, { material_name: e.target.value })
                                                }
                                                placeholder="Nama Material *"
                                                className="col-span-12 h-8 rounded-lg border border-slate-200 px-2 text-xs sm:col-span-3"
                                            />
                                            <input
                                                type="number"
                                                step="0.01"
                                                min={0.01}
                                                required
                                                value={item.quantity}
                                                onChange={(e) =>
                                                    updatePosItem(idx, { quantity: Number(e.target.value || 0) })
                                                }
                                                placeholder="Qty"
                                                className="font-num col-span-4 h-8 rounded-lg border border-slate-200 px-2 text-right text-xs sm:col-span-1"
                                            />
                                            <input
                                                type="text"
                                                required
                                                value={item.unit}
                                                onChange={(e) => updatePosItem(idx, { unit: e.target.value })}
                                                placeholder="Satuan"
                                                className="col-span-4 h-8 rounded-lg border border-slate-200 px-2 text-xs sm:col-span-1"
                                            />
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={item.unit_price}
                                                onValueChange={(val) =>
                                                    updatePosItem(idx, { unit_price: val })
                                                }
                                                placeholder="Harga Satuan"
                                                className="col-span-4 h-8 rounded-lg border border-slate-200 px-2 text-right text-xs sm:col-span-2"
                                            />
                                            <div className="font-num col-span-10 text-right text-xs font-bold text-slate-900 sm:col-span-2">
                                                {formatRp(lineTotal)}
                                            </div>
                                            <button
                                                type="button"
                                                disabled={posForm.data.items.length <= 1}
                                                onClick={() =>
                                                    posForm.setData(
                                                        'items',
                                                        posForm.data.items.filter((_, i) => i !== idx),
                                                    )
                                                }
                                                className="col-span-2 flex justify-end text-rose-500 hover:text-rose-700 disabled:opacity-30 sm:col-span-1"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-end sm:justify-between">
                            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                                <div>
                                    <label className="text-[11px] font-semibold text-slate-600">Diskon Nota</label>
                                    <div className="mt-1 flex gap-1.5">
                                        <select
                                            value={posForm.data.discount_type}
                                            onChange={(e) =>
                                                posForm.setData('discount_type', e.target.value as 'fixed' | 'percent')
                                            }
                                            className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs"
                                        >
                                            <option value="fixed">Rp</option>
                                            <option value="percent">%</option>
                                        </select>
                                        {posForm.data.discount_type === 'fixed' ? (
                                            <RupiahInput
                                                min={0}
                                                value={posForm.data.discount_value}
                                                onValueChange={(val) =>
                                                    posForm.setData('discount_value', val)
                                                }
                                                className="h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                            />
                                        ) : (
                                            <input
                                                type="number"
                                                min={0}
                                                value={posForm.data.discount_value}
                                                onChange={(e) =>
                                                    posForm.setData('discount_value', Number(e.target.value || 0))
                                                }
                                                className="font-num h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                            />
                                        )}
                                    </div>
                                </div>
                                <div className="sm:col-span-2">
                                    <label className="text-[11px] font-semibold text-slate-600">Catatan</label>
                                    <input
                                        type="text"
                                        value={posForm.data.notes}
                                        onChange={(e) => posForm.setData('notes', e.target.value)}
                                        placeholder="Catatan pengiriman atau area pekerjaan..."
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center gap-4">
                                <div className="text-right">
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase">Total Transaksi</p>
                                    <p className="font-num text-lg font-bold text-[#12203B]">
                                        {formatRp(posTotal)}
                                    </p>
                                </div>
                                <button
                                    type="submit"
                                    disabled={posForm.processing || posTotal <= 0}
                                    className="rounded-full bg-[#C97A1A] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14] disabled:opacity-50"
                                >
                                    {posForm.processing ? 'Menyimpan...' : 'Simpan Transaksi'}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

                {/* TAB 2: BULK INPUT NOTA */}
                {tab === 'bulk' && (
                    <form
                        onSubmit={handleSubmitBulk}
                        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Bulk Input Nota (“Satu Baris = Satu Nota”)
                                </h2>
                                <p className="text-[11px] text-slate-500">
                                    Cocok untuk input tumpukan nota belanja lapangan sekaligus lengkap dengan foto struk per baris.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBulkRows((prev) => [...prev, makeEmptyBulkRow()])}
                                className="inline-flex items-center gap-1 rounded-full bg-[#12203B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1B3158]"
                            >
                                <Plus className="h-3.5 w-3.5" /> Tambah Baris Nota
                            </button>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[960px] text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-2 py-2.5">Tanggal</th>
                                        <th className="px-2 py-2.5">Proyek</th>
                                        <th className="px-2 py-2.5">Supplier &amp; No. Nota</th>
                                        <th className="px-2 py-2.5">Ringkasan Material *</th>
                                        <th className="px-2 py-2.5">Bayar &amp; Rekening</th>
                                        <th className="px-2 py-2.5 text-right">Total (Rp) *</th>
                                        <th className="px-2 py-2.5">Foto</th>
                                        <th className="px-2 py-2.5"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {bulkRows.map((row, idx) => (
                                        <tr key={idx}>
                                            <td className="px-2 py-2 align-top">
                                                <ConstructionDatePicker
                                                    compact
                                                    value={row.purchase_date}
                                                    onChange={(val) =>
                                                        updateBulkRow(idx, { purchase_date: val })
                                                    }
                                                    className="h-8 w-32 rounded-lg border border-slate-200 px-2 text-[11px]"
                                                />
                                            </td>
                                            <td className="px-2 py-2 align-top">
                                                <select
                                                    value={row.project_id}
                                                    onChange={(e) =>
                                                        updateBulkRow(idx, { project_id: e.target.value })
                                                    }
                                                    className="h-8 w-40 rounded-lg border border-slate-200 bg-white px-2 text-[11px]"
                                                >
                                                    {projects.map((p) => (
                                                        <option key={p.id} value={p.id}>
                                                            {p.code} · {p.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="space-y-1 px-2 py-2 align-top">
                                                <input
                                                    type="text"
                                                    value={row.supplier_name}
                                                    onChange={(e) =>
                                                        updateBulkRow(idx, { supplier_name: e.target.value })
                                                    }
                                                    placeholder="Nama Toko/Supplier"
                                                    className="h-8 w-40 rounded-lg border border-slate-200 px-2 text-[11px]"
                                                />
                                                <input
                                                    type="text"
                                                    value={row.invoice_number}
                                                    onChange={(e) =>
                                                        updateBulkRow(idx, { invoice_number: e.target.value })
                                                    }
                                                    placeholder="No. Nota (opsional)"
                                                    className="h-7 w-40 rounded-lg border border-slate-200 px-2 font-mono text-[10.5px]"
                                                />
                                            </td>
                                            <td className="px-2 py-2 align-top">
                                                <input
                                                    type="text"
                                                    value={row.material_name}
                                                    onChange={(e) =>
                                                        updateBulkRow(idx, { material_name: e.target.value })
                                                    }
                                                    placeholder="Misal: Semen 20 sak + Paku"
                                                    className="h-8 w-48 rounded-lg border border-slate-200 px-2 text-[11px]"
                                                />
                                            </td>
                                            <td className="space-y-1 px-2 py-2 align-top">
                                                <select
                                                    value={row.payment_type}
                                                    onChange={(e) =>
                                                        updateBulkRow(idx, {
                                                            payment_type: e.target.value as 'cash' | 'credit',
                                                        })
                                                    }
                                                    className="h-8 w-36 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold"
                                                >
                                                    <option value="cash">Lunas</option>
                                                    <option value="credit">Kredit / Hutang</option>
                                                </select>
                                                {row.payment_type === 'cash' ? (
                                                    <select
                                                        value={row.account_id}
                                                        onChange={(e) =>
                                                            updateBulkRow(idx, { account_id: e.target.value })
                                                        }
                                                        className="h-7 w-36 rounded-lg border border-slate-200 bg-white px-2 text-[10.5px]"
                                                    >
                                                        {accounts.map((a) => (
                                                            <option key={a.id} value={a.id}>
                                                                {a.code} · {a.name}
                                                            </option>
                                                        ))}
                                                    </select>
                                                ) : (
                                                    <ConstructionDatePicker
                                                        compact
                                                        value={row.due_date}
                                                        onChange={(val) =>
                                                            updateBulkRow(idx, { due_date: val })
                                                        }
                                                        className="h-7 w-36 rounded-lg border border-slate-200 px-2 text-[10.5px]"
                                                    />
                                                )}
                                            </td>
                                            <td className="px-2 py-2 align-top">
                                                <RupiahInput
                                                    min={0}
                                                    value={row.total_amount}
                                                    onValueChange={(val) =>
                                                        updateBulkRow(idx, {
                                                            total_amount: val,
                                                        })
                                                    }
                                                    className="h-8 w-36 rounded-lg border border-slate-200 px-2 text-right text-xs font-bold"
                                                />
                                            </td>
                                            <td className="px-2 py-2 align-top">
                                                <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2 text-[10.5px] text-slate-600 hover:bg-slate-50">
                                                    <Upload className="h-3 w-3" />
                                                    <span className="max-w-[70px] truncate">
                                                        {row.receipt ? row.receipt.name : 'Struk'}
                                                    </span>
                                                    <input
                                                        type="file"
                                                        accept="image/*,.pdf"
                                                        className="hidden"
                                                        onChange={(e) =>
                                                            updateBulkRow(idx, {
                                                                receipt: e.target.files?.[0] ?? null,
                                                            })
                                                        }
                                                    />
                                                </label>
                                            </td>
                                            <td className="px-2 py-2 align-top">
                                                <button
                                                    type="button"
                                                    disabled={bulkRows.length <= 1}
                                                    onClick={() =>
                                                        setBulkRows((prev) => prev.filter((_, i) => i !== idx))
                                                    }
                                                    className="mt-1 text-rose-500 hover:text-rose-700 disabled:opacity-30"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                            <p className="text-xs text-slate-600">
                                Total Bulk:{' '}
                                <strong className="font-num text-slate-900">
                                    {formatRp(bulkRows.reduce((s, r) => s + Number(r.total_amount || 0), 0))}
                                </strong>
                            </p>
                            <button
                                type="submit"
                                disabled={bulkSubmitting}
                                className="rounded-full bg-[#C97A1A] px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14] disabled:opacity-50"
                            >
                                {bulkSubmitting
                                    ? 'Menyimpan...'
                                    : `Simpan ${bulkRows.filter((r) => r.material_name.trim() !== '' && r.total_amount > 0).length} Nota`}
                            </button>
                        </div>
                    </form>
                )}

                {/* TAB 3: HISTORY */}
                {tab === 'history' && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                            <p className="text-xs font-bold text-slate-900">
                                Riwayat Pembelian ({filteredPurchases.length} transaksi)
                            </p>
                            <select
                                value={projectFilter}
                                onChange={(e) => setProjectFilter(e.target.value)}
                                className="h-8 rounded-full border border-slate-200 bg-white px-3 text-xs"
                            >
                                <option value="all">Semua Proyek</option>
                                {projects.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.code} · {p.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Ref / Nota</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Supplier &amp; Item</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredPurchases.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                                                Belum ada riwayat pembelian material.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredPurchases.map((p) => {
                                            const pm = PAYMENT_STATUS_META[p.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                                            return (
                                                <tr key={p.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                                        {p.purchase_date_formatted}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono font-bold text-[#12203B]">
                                                        {p.ref_no}
                                                        {p.invoice_number && (
                                                            <p className="text-[10px] font-normal text-slate-400">
                                                                Nota: {p.invoice_number}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className="font-mono text-[10px] font-bold text-slate-500">
                                                            {p.project_code}
                                                        </span>
                                                        <p className="font-semibold text-slate-900">{p.project_name}</p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <p className="font-semibold text-slate-900">{p.supplier_name}</p>
                                                        <p className="text-[10.5px] text-slate-500">
                                                            {p.items
                                                                .slice(0, 2)
                                                                .map((i) => `${i.material_name} (${i.quantity} ${i.unit})`)
                                                                .join(', ')}
                                                            {p.items.length > 2 ? ` +${p.items.length - 2} lainnya` : ''}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                                pm.badgeClass,
                                                            )}
                                                        >
                                                            {p.payment_type === 'cash' ? 'Lunas (Kas)' : pm.label}
                                                        </span>
                                                    </td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(p.total_amount)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="inline-flex items-center gap-2">
                                                            {p.receipt_url && (
                                                                <a
                                                                    href={p.receipt_url}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                    title="Lihat Foto Nota"
                                                                    className="text-[#1B3158] hover:underline"
                                                                >
                                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                                </a>
                                                            )}
                                                            {canViewFinancials && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (
                                                                            confirm(
                                                                                `Hapus nota ${p.ref_no}? Mutasi kas/hutang terkait juga akan dibatalkan.`,
                                                                            )
                                                                        ) {
                                                                            router.delete(
                                                                                route('construction.purchases.destroy', p.id),
                                                                                { preserveScroll: true },
                                                                            );
                                                                        }
                                                                    }}
                                                                    className="text-slate-400 hover:text-rose-600"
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
            </div>
        </ConstructionShell>
    );
}
