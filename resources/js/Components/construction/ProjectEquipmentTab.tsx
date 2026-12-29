import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    ChevronDown,
    Clock,
    FileText,
    FolderOpen,
    ImagePlus,
    Info,
    Paperclip,
    Plus,
    Receipt,
    Search,
    Trash2,
    TrendingUp,
    UploadCloud,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { ImageLightbox } from '@/Components/ImageLightbox';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import {
    formatRp,
    PAYMENT_STATUS_META,
    RENTAL_UNIT_LABELS,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import {
    EquipmentRentalRow,
    MasterEquipmentRow,
    SimpleAccountOption,
} from './types';

interface ProjectEquipmentTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    canViewFinancials: boolean;
    equipmentRentals: EquipmentRentalRow[];
    masterEquipments: MasterEquipmentRow[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts: SimpleAccountOption[];
    onBackToHub: () => void;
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

function isImageUrl(url: string): boolean {
    return /\.(png|jpe?g|webp|gif)$/i.test(url.split('?')[0] || '');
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

function computeInclusiveDays(startIso: string, endIso: string): number {
    if (!startIso || !endIso) {
        return 0;
    }
    const start = new Date(`${startIso}T00:00:00`);
    const end = new Date(`${endIso}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
        return 0;
    }
    return Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
}

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const SELECT_CLASS =
    'h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 disabled:cursor-not-allowed disabled:opacity-70';

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';

const UNIT_OPTIONS: Array<{ value: string; label: string }> = [
    { value: 'hour', label: 'Per Jam' },
    { value: 'day', label: 'Per Hari' },
    { value: 'week', label: 'Per Minggu' },
    { value: 'month', label: 'Per Bulan' },
];

export function ProjectEquipmentTab({
    projectId,
    projectName,
    todayIso,
    canViewFinancials,
    equipmentRentals,
    masterEquipments,
    suppliers,
    accounts,
    onBackToHub,
}: ProjectEquipmentTabProps) {
    const [listTab, setListTab] = useState<'active' | 'history'>('active');
    const [vendorFilter, setVendorFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [createOpen, setCreateOpen] = useState(false);
    const [manualEquipment, setManualEquipment] = useState(false);
    const [manualVendor, setManualVendor] = useState(false);
    const [returnTarget, setReturnTarget] = useState<EquipmentRentalRow | null>(null);
    const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);

    const [dragActive, setDragActive] = useState(false);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const createForm = useForm({
        equipment_id: '',
        equipment_name: '',
        supplier_id: '',
        vendor_name: '',
        account_id: '',
        rental_unit: 'day',
        quantity: 1,
        duration: 8,
        unit_rate: 0,
        start_date: '',
        end_date: '',
        payment_type: '' as '' | 'cash' | 'credit',
        due_date: '',
        notes: '',
        receipt: null as File | null,
    });

    const returnForm = useForm({
        returned_at: todayIso,
        notes: '',
    });

    useEffect(() => {
        const file = createForm.data.receipt;
        if (file && file.type.startsWith('image/')) {
            const url = URL.createObjectURL(file);
            setReceiptPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        }
        setReceiptPreviewUrl(null);
    }, [createForm.data.receipt]);

    const openCreateModal = () => {
        setManualEquipment(masterEquipments.length === 0);
        setManualVendor(suppliers.length === 0);
        createForm.clearErrors();
        createForm.setData({
            equipment_id: '',
            equipment_name: '',
            supplier_id: '',
            vendor_name: '',
            account_id: '',
            rental_unit: 'day',
            quantity: 1,
            duration: 8,
            unit_rate: 0,
            start_date: '',
            end_date: '',
            payment_type: '',
            due_date: '',
            notes: '',
            receipt: null,
        });
        setCreateOpen(true);
    };

    const activeRentals = useMemo(() => equipmentRentals.filter((r) => r.status === 'active'), [equipmentRentals]);
    const totalActiveUnits = useMemo(() => activeRentals.reduce((s, r) => s + r.quantity, 0), [activeRentals]);
    const totalActiveCost = useMemo(() => activeRentals.reduce((s, r) => s + r.total_cost, 0), [activeRentals]);

    const vendors = useMemo(
        () => Array.from(new Set(equipmentRentals.map((r) => r.vendor_name))).sort(),
        [equipmentRentals],
    );

    const filteredList = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return equipmentRentals.filter((r) => {
            if (listTab === 'active' && r.status !== 'active') {
                return false;
            }
            if (listTab === 'history' && r.status === 'active') {
                return false;
            }
            if (vendorFilter !== 'all' && r.vendor_name !== vendorFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                r.equipment_name.toLowerCase().includes(q) ||
                r.vendor_name.toLowerCase().includes(q) ||
                r.ref_no.toLowerCase().includes(q)
            );
        });
    }, [equipmentRentals, listTab, vendorFilter, searchQuery]);

    const calendarDays = useMemo(
        () => computeInclusiveDays(createForm.data.start_date, createForm.data.end_date),
        [createForm.data.start_date, createForm.data.end_date],
    );

    const effectiveDuration = useMemo(() => {
        if (createForm.data.rental_unit === 'hour') {
            return Math.max(0.5, Number(createForm.data.duration || 0));
        }
        if (calendarDays <= 0) {
            return 0;
        }
        if (createForm.data.rental_unit === 'week') {
            return Math.max(1, Math.ceil(calendarDays / 7));
        }
        if (createForm.data.rental_unit === 'month') {
            return Math.max(1, Math.ceil(calendarDays / 30));
        }
        return calendarDays;
    }, [createForm.data.rental_unit, createForm.data.duration, calendarDays]);

    const estimatedTotal = Math.round(
        Number(createForm.data.quantity || 0) *
            effectiveDuration *
            Number(createForm.data.unit_rate || 0),
    );

    const durationHelperText = useMemo(() => {
        if (createForm.data.rental_unit === 'hour') {
            return null;
        }
        if (calendarDays <= 0) {
            if (createForm.data.start_date && createForm.data.end_date) {
                return 'Tanggal selesai harus sama atau setelah tanggal mulai.';
            }
            return null;
        }
        if (createForm.data.rental_unit === 'week') {
            return `Durasi dihitung otomatis: ${effectiveDuration} minggu (${calendarDays} hari kalender).`;
        }
        if (createForm.data.rental_unit === 'month') {
            return `Durasi dihitung otomatis: ${effectiveDuration} bulan (${calendarDays} hari kalender).`;
        }
        return `Durasi dihitung otomatis: ${calendarDays} hari.`;
    }, [createForm.data.rental_unit, createForm.data.start_date, createForm.data.end_date, calendarDays, effectiveDuration]);

    // Required field progress counters (8 required fields matching reference)
    const equipmentFilled = manualEquipment
        ? Boolean(createForm.data.equipment_name.trim())
        : Boolean(createForm.data.equipment_id || createForm.data.equipment_name.trim());
    const vendorFilled = manualVendor
        ? Boolean(createForm.data.vendor_name.trim())
        : Boolean(createForm.data.supplier_id || createForm.data.vendor_name.trim());
    const rateFilled = Number(createForm.data.unit_rate || 0) > 0;
    const unitFilled = Boolean(createForm.data.rental_unit);
    const qtyFilled = Number(createForm.data.quantity || 0) > 0;
    const startFilled = Boolean(createForm.data.start_date);
    const endFilled = Boolean(createForm.data.end_date) && calendarDays > 0;
    const paymentFilled =
        createForm.data.payment_type === 'credit' ||
        (createForm.data.payment_type === 'cash' && Boolean(createForm.data.account_id));

    const card1Missing = (equipmentFilled ? 0 : 1) + (vendorFilled ? 0 : 1);
    const card2Missing = (rateFilled ? 0 : 1) + (startFilled ? 0 : 1) + (endFilled ? 0 : 1);
    const card3Missing = paymentFilled ? 0 : 1;

    const filledCount = [
        equipmentFilled,
        vendorFilled,
        rateFilled,
        unitFilled,
        qtyFilled,
        startFilled,
        endFilled,
        paymentFilled,
    ].filter(Boolean).length;

    const canSubmitCreate =
        equipmentFilled &&
        vendorFilled &&
        rateFilled &&
        unitFilled &&
        qtyFilled &&
        startFilled &&
        endFilled &&
        paymentFilled &&
        effectiveDuration > 0 &&
        !createForm.processing;

    const handleFileDrop = (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) {
            return;
        }
        const file = fileList[0];
        const valid =
            ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type) ||
            /\.(pdf|jpe?g|png|webp)$/i.test(file.name);
        if (!valid) {
            return;
        }
        createForm.setData('receipt', file);
    };

    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmitCreate) {
            return;
        }
        router.post(
            route('construction.projects.equipment.store', projectId),
            {
                equipment_id: createForm.data.equipment_id || null,
                equipment_name: createForm.data.equipment_name.trim(),
                supplier_id: createForm.data.supplier_id || null,
                vendor_name: createForm.data.vendor_name.trim(),
                account_id: createForm.data.payment_type === 'cash' ? createForm.data.account_id : null,
                rental_unit: createForm.data.rental_unit,
                quantity: createForm.data.quantity,
                duration: effectiveDuration,
                unit_rate: createForm.data.unit_rate,
                start_date: createForm.data.start_date,
                end_date: createForm.data.end_date,
                payment_type: createForm.data.payment_type,
                due_date: createForm.data.payment_type === 'credit' ? createForm.data.due_date || null : null,
                notes: createForm.data.notes || null,
                receipt: createForm.data.receipt,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => setCreateOpen(false),
                onError: (errors) => {
                    createForm.clearErrors();
                    Object.entries(errors).forEach(([k, v]) => {
                        createForm.setError(k as keyof typeof createForm.data, String(v));
                    });
                },
            },
        );
    };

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
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sewa Alat</h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Pemakaian alat, biaya sewa, operasional, dan pembayaran.
                    </p>
                </div>
            </div>

            {/* 3 Gradient-Tinted KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Wrench className="h-3.5 w-3.5" />
                            </span>
                            Total Alat Disewa
                        </div>
                        <span className="rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Unit
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                        {totalActiveUnits}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Jumlah unit yang sedang disewa</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Estimasi Biaya Sewa
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            Aktif
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                        {formatRp(totalActiveCost)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Akumulasi nilai sewa berjalan</p>
                </div>

                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Clock className="h-3.5 w-3.5" />
                            </span>
                            Jadwal Pengembalian
                        </div>
                    </div>
                    <p className="font-num mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                        {activeRentals.length} Alat
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Alat yang sedang disewa</p>
                </div>
            </div>

            {/* 2 Clean Tabs + CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    <button
                        type="button"
                        onClick={() => setListTab('active')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            listTab === 'active'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Sewa Aktif
                    </button>
                    <button
                        type="button"
                        onClick={() => setListTab('history')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            listTab === 'history'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Riwayat Sewa
                    </button>
                </div>

                <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Sewa
                </button>
            </div>

            {/* Main Card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                            <Wrench className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">
                            {listTab === 'active' ? 'Daftar Sewa Aktif' : 'Riwayat Sewa Alat'}
                        </h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {projectName}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <select
                                value={vendorFilter}
                                onChange={(e) => setVendorFilter(e.target.value)}
                                aria-label="Filter vendor rental"
                                className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            >
                                <option value="all">Semua Vendor</option>
                                {vendors.map((v) => (
                                    <option key={v} value={v}>
                                        {v}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari alat, vendor..."
                                className="h-9 w-48 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">No. Sewa</th>
                                <th className="px-4 py-3">Nama Alat</th>
                                <th className="px-4 py-3">Vendor</th>
                                <th className="px-4 py-3">Periode</th>
                                <th className="px-3 py-3 text-right">Qty</th>
                                {canViewFinancials && <th className="px-4 py-3 text-right">Total</th>}
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredList.length === 0 ? (
                                <tr>
                                    <td colSpan={canViewFinancials ? 8 : 7} className="px-5 py-20 text-center">
                                        <Wrench className="mx-auto h-9 w-9 text-slate-300" />
                                        <p className="mt-3 text-sm font-bold text-slate-700">
                                            {listTab === 'active' ? 'Belum Ada Sewa Alat Aktif' : 'Belum Ada Riwayat Sewa'}
                                        </p>
                                        <p className="mt-1 text-xs text-slate-400">
                                            Catat persewaan alat dari vendor untuk proyek ini.
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                filteredList.map((r) => {
                                    const pm = PAYMENT_STATUS_META[r.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                                    return (
                                        <tr key={r.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3.5">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                    {r.ref_no}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-semibold text-slate-900">{r.equipment_name}</p>
                                                <p className="text-[11px] text-slate-400">
                                                    {r.duration} {RENTAL_UNIT_LABELS[r.rental_unit] ?? r.rental_unit} × {formatRp(r.unit_rate)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-700">{r.vendor_name}</td>
                                            <td className="px-4 py-3.5 text-slate-600">
                                                <p>
                                                    {r.start_date_formatted} — {r.end_date_formatted}
                                                </p>
                                                {r.returned_at_formatted && (
                                                    <p className="text-[10.5px] text-emerald-700">
                                                        Kembali: {r.returned_at_formatted}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="font-num px-3 py-3.5 text-right font-semibold">{r.quantity}</td>
                                            {canViewFinancials && (
                                                <td className="font-num px-4 py-3.5 text-right">
                                                    <p className="font-bold text-slate-900">{formatRp(r.total_cost)}</p>
                                                    <span className={cn('inline-block rounded-full px-2 py-0.5 text-[9.5px] font-semibold', pm.badgeClass)}>
                                                        {r.payment_type === 'cash' ? 'Lunas' : pm.label}
                                                    </span>
                                                </td>
                                            )}
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={cn(
                                                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        r.status === 'active'
                                                            ? 'bg-sky-50 text-sky-700'
                                                            : 'bg-emerald-50 text-emerald-700',
                                                    )}
                                                >
                                                    <span className={cn('h-1.5 w-1.5 rounded-full', r.status === 'active' ? 'bg-sky-500' : 'bg-emerald-500')} />
                                                    {r.status === 'active' ? 'Disewa' : 'Kembali'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {r.receipt_url &&
                                                        (isImageUrl(r.receipt_url) ? (
                                                            <button
                                                                type="button"
                                                                title="Lihat Lampiran"
                                                                onClick={() => setPreviewReceipt(r.receipt_url)}
                                                                className="rounded-[8px] p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
                                                            >
                                                                <Paperclip className="h-3.5 w-3.5" />
                                                            </button>
                                                        ) : (
                                                            <a
                                                                href={r.receipt_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                title="Buka Lampiran PDF"
                                                                className="rounded-[8px] p-1.5 text-slate-400 transition hover:bg-blue-50 hover:text-blue-600"
                                                            >
                                                                <Paperclip className="h-3.5 w-3.5" />
                                                            </a>
                                                        ))}
                                                    {r.status === 'active' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setReturnTarget(r);
                                                                returnForm.setData({ returned_at: todayIso, notes: '' });
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-[8px] bg-emerald-600 px-2.5 py-1 text-[10.5px] font-semibold text-white transition hover:bg-emerald-700"
                                                        >
                                                            <CheckCircle2 className="h-3 w-3" />
                                                            Kembali
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (confirm(`Hapus sewa alat ${r.ref_no}? Mutasi kas/hutang terkait ikut dibatalkan.`)) {
                                                                router.delete(route('construction.projects.equipment.destroy', [projectId, r.id]), { preserveScroll: true });
                                                            }
                                                        }}
                                                        className="rounded-[8px] p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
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

            {/* MODAL: TAMBAH SEWA ALAT (Holsite 1:1) */}
            {createOpen && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={handleCreateSubmit}
                        className="flex max-h-[92vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wrench className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Tambah Sewa Alat
                                    </h3>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Catat persewaan alat baru dari vendor untuk proyek ini.
                                    </p>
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
                            {/* Card 1: Informasi Sewa */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Info className="h-4 w-4 text-violet-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Informasi Sewa</h4>
                                    </div>
                                    <SectionBadge remaining={card1Missing} />
                                </div>

                                <div className="space-y-3.5">
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Nama Alat <span className="text-rose-500">*</span>
                                        </label>
                                        {masterEquipments.length > 0 && !manualEquipment ? (
                                            <div className="relative">
                                                <select
                                                    value={createForm.data.equipment_id}
                                                    onChange={(e) => {
                                                        if (e.target.value === '__manual__') {
                                                            setManualEquipment(true);
                                                            createForm.setData((prev) => ({
                                                                ...prev,
                                                                equipment_id: '',
                                                                equipment_name: '',
                                                            }));
                                                            return;
                                                        }
                                                        const found = masterEquipments.find((m) => String(m.id) === e.target.value);
                                                        createForm.setData((prev) => ({
                                                            ...prev,
                                                            equipment_id: e.target.value,
                                                            equipment_name: found?.name ?? '',
                                                            unit_rate: found
                                                                ? found.default_daily_rate || prev.unit_rate
                                                                : prev.unit_rate,
                                                        }));
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih alat...</option>
                                                    {masterEquipments.map((m) => (
                                                        <option key={m.id} value={m.id}>
                                                            {m.name}
                                                        </option>
                                                    ))}
                                                    <option value="__manual__">+ Ketik nama alat baru...</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={createForm.data.equipment_name}
                                                    onChange={(e) => createForm.setData('equipment_name', e.target.value)}
                                                    placeholder="Contoh: Molen Beton 350L, Scaffolding..."
                                                    className={INPUT_CLASS}
                                                />
                                                {masterEquipments.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setManualEquipment(false)}
                                                        className="h-10 shrink-0 rounded-[8px] border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                                                    >
                                                        Daftar
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                        {createForm.errors.equipment_name && (
                                            <p className="mt-1 text-[11px] text-rose-600">{createForm.errors.equipment_name}</p>
                                        )}
                                    </div>

                                    <div className="sm:w-1/2 sm:pr-1.5">
                                        <label className={LABEL_CLASS}>
                                            Vendor / Pemilik <span className="text-rose-500">*</span>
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
                                                        const found = suppliers.find((s) => String(s.id) === e.target.value);
                                                        createForm.setData((prev) => ({
                                                            ...prev,
                                                            supplier_id: e.target.value,
                                                            vendor_name: found?.name ?? '',
                                                        }));
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih vendor...</option>
                                                    {suppliers.map((s) => (
                                                        <option key={s.id} value={s.id}>
                                                            {s.name}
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
                                                    placeholder="Nama vendor rental..."
                                                    className={INPUT_CLASS}
                                                />
                                                {suppliers.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setManualVendor(false)}
                                                        className="h-10 shrink-0 rounded-[8px] border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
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
                            </div>

                            {/* Card 2: Detail Sewa */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Info className="h-4 w-4 text-violet-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Detail Sewa</h4>
                                    </div>
                                    <SectionBadge remaining={card2Missing} />
                                </div>

                                <div className="space-y-3.5">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Tarif Sewa <span className="text-rose-500">*</span>
                                            </label>
                                            <RupiahInput
                                                required
                                                min={0}
                                                value={createForm.data.unit_rate}
                                                onValueChange={(val) => createForm.setData('unit_rate', val)}
                                                className={INPUT_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Satuan Sewa <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={createForm.data.rental_unit}
                                                    onChange={(e) => createForm.setData('rental_unit', e.target.value)}
                                                    className={SELECT_CLASS}
                                                >
                                                    {UNIT_OPTIONS.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Jumlah Unit <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="number"
                                                min={0.5}
                                                step="0.5"
                                                required
                                                value={createForm.data.quantity}
                                                onChange={(e) => createForm.setData('quantity', Number(e.target.value || 0))}
                                                className={cn(INPUT_CLASS, 'font-num')}
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Tanggal Mulai <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                value={createForm.data.start_date}
                                                onChange={(v) => createForm.setData('start_date', v)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Tanggal Selesai <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                value={createForm.data.end_date}
                                                onChange={(v) => createForm.setData('end_date', v)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    </div>

                                    {createForm.data.rental_unit === 'hour' && (
                                        <div className="sm:w-1/3 sm:pr-2">
                                            <label className={LABEL_CLASS}>
                                                Durasi (Jam) <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="number"
                                                min={0.5}
                                                step="0.5"
                                                required
                                                value={createForm.data.duration}
                                                onChange={(e) => createForm.setData('duration', Number(e.target.value || 1))}
                                                className={cn(INPUT_CLASS, 'font-num')}
                                            />
                                        </div>
                                    )}

                                    {durationHelperText && (
                                        <p
                                            className={cn(
                                                'text-[11px] font-medium',
                                                calendarDays <= 0 ? 'text-rose-600' : 'text-slate-500',
                                            )}
                                        >
                                            {durationHelperText}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Card 3: Metode Pembayaran */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Metode Pembayaran</h4>
                                    </div>
                                    <SectionBadge remaining={card3Missing} />
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>
                                            Tipe Pembayaran <span className="text-rose-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.payment_type}
                                                onChange={(e) =>
                                                    createForm.setData((prev) => ({
                                                        ...prev,
                                                        payment_type: e.target.value as '' | 'cash' | 'credit',
                                                    }))
                                                }
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Pilih tipe pembayaran...</option>
                                                <option value="cash">Lunas / Bayar Langsung (Kas/Bank)</option>
                                                <option value="credit">Tempo / Hutang Vendor</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>

                                    {createForm.data.payment_type === 'cash' && (
                                        <div>
                                            <label className={LABEL_CLASS}>
                                                Sumber Dana (Kas/Bank) <span className="text-rose-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={createForm.data.account_id}
                                                    onChange={(e) => createForm.setData('account_id', e.target.value)}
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
                                    )}

                                    {createForm.data.payment_type === 'credit' && (
                                        <div>
                                            <label className={LABEL_CLASS}>Jatuh Tempo</label>
                                            <ConstructionDatePicker
                                                value={createForm.data.due_date}
                                                onChange={(v) => createForm.setData('due_date', v)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Card 4: Ringkasan Nilai */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center gap-2">
                                    <Receipt className="h-4 w-4 text-emerald-600" />
                                    <h4 className="text-[13.5px] font-bold text-slate-900">Ringkasan Nilai</h4>
                                </div>

                                <div className="space-y-2.5 text-[12.5px]">
                                    <div className="flex items-center justify-between text-slate-500">
                                        <span>Nilai sewa</span>
                                        <span className="font-num font-medium text-slate-600">
                                            {formatRp(estimatedTotal)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                                        <span className="font-bold text-slate-900">Tagihan ke vendor</span>
                                        <span className="font-num font-bold text-slate-900">
                                            {formatRp(estimatedTotal)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Card 5: Lampiran */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <ImagePlus className="h-4 w-4 text-blue-600" />
                                        <h4 className="text-[13.5px] font-bold text-slate-900">Lampiran</h4>
                                    </div>
                                    <SectionBadge optional />
                                </div>

                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                                    onChange={(e) => {
                                        handleFileDrop(e.target.files);
                                        e.target.value = '';
                                    }}
                                    className="hidden"
                                />

                                {!createForm.data.receipt ? (
                                    <div
                                        onDragOver={(e) => {
                                            e.preventDefault();
                                            setDragActive(true);
                                        }}
                                        onDragLeave={() => setDragActive(false)}
                                        onDrop={(e) => {
                                            e.preventDefault();
                                            setDragActive(false);
                                            handleFileDrop(e.dataTransfer.files);
                                        }}
                                        className={cn(
                                            'flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/50 px-5 py-7 text-center transition',
                                            dragActive && 'border-blue-400 bg-sky-50/70',
                                        )}
                                    >
                                        <UploadCloud className="mb-2 h-8 w-8 text-sky-400" />
                                        <p className="text-[13px] font-bold text-slate-900">Tarik file ke sini</p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            PDF, JPG, atau PNG (maks 5MB)
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="mt-3.5 inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                                        >
                                            <FolderOpen className="h-3.5 w-3.5 text-blue-600" />
                                            Pilih File
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5">
                                        <div className="flex min-w-0 items-center gap-3">
                                            {receiptPreviewUrl ? (
                                                <img
                                                    src={receiptPreviewUrl}
                                                    alt={createForm.data.receipt.name}
                                                    className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                                                />
                                            ) : (
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-rose-500">
                                                    <FileText className="h-5 w-5" />
                                                </span>
                                            )}
                                            <div className="min-w-0">
                                                <p className="truncate text-[12.5px] font-semibold text-slate-800">
                                                    {createForm.data.receipt.name}
                                                </p>
                                                <p className="text-[11px] text-slate-400">
                                                    {formatFileSize(createForm.data.receipt.size)}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => createForm.setData('receipt', null)}
                                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Sticky Footer */}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <FormProgressRing filled={filledCount} total={8} />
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
                                    disabled={!canSubmitCreate}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Sewa'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: TANDAI KEMBALI (Holsite Styled) */}
            {returnTarget && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            returnForm.patch(route('construction.projects.equipment.return', [projectId, returnTarget.id]), {
                                preserveScroll: true,
                                onSuccess: () => setReturnTarget(null),
                            });
                        }}
                        className="w-full max-w-[420px] overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-emerald-600 shadow-2xs">
                                    <CheckCircle2 className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[16px] font-bold text-slate-900">Pengembalian Alat</h3>
                                    <p className="text-xs text-slate-500">{returnTarget.equipment_name}</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setReturnTarget(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="px-6 pb-4">
                            <div className="space-y-3 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div>
                                    <label className={LABEL_CLASS}>Tanggal Pengembalian</label>
                                    <ConstructionDatePicker
                                        required
                                        value={returnForm.data.returned_at}
                                        onChange={(val) => returnForm.setData('returned_at', val)}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Catatan Kondisi</label>
                                    <input
                                        type="text"
                                        value={returnForm.data.notes}
                                        onChange={(e) => returnForm.setData('notes', e.target.value)}
                                        placeholder="Kondisi baik / lengkap"
                                        className={INPUT_CLASS}
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setReturnTarget(null)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5 text-rose-500" />
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={returnForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                Tandai Kembali
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {previewReceipt && (
                <ImageLightbox
                    images={[{ url: previewReceipt }]}
                    onClose={() => setPreviewReceipt(null)}
                />
            )}
        </div>
    );
}
