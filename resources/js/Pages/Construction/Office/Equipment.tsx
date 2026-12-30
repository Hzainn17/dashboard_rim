import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Check,
    CheckCircle2,
    ChevronDown,
    Database,
    FileText,
    FolderOpen,
    Info,
    Paperclip,
    Plus,
    Receipt,
    Search,
    Trash2,
    UploadCloud,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { ImageLightbox } from '@/Components/ImageLightbox';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp, PAYMENT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface EquipmentItem {
    id: number;
    code: string;
    name: string;
    category: string;
    unit: string;
    ownership_type: string;
    ownership_label: string;
    default_daily_rate: number;
    rentals_count: number;
    is_active: boolean;
}

interface RentalItem {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    equipment_name: string;
    vendor_name: string;
    quantity: number;
    duration: number;
    unit_rate: number;
    rental_unit: string;
    rental_unit_label: string;
    total_cost: number;
    start_date: string | null;
    end_date: string | null;
    start_date_formatted: string;
    end_date_formatted: string;
    returned_at_formatted: string | null;
    payment_type: string;
    payment_status: string;
    is_overdue: boolean;
    status: string;
    status_label: string;
    receipt_url: string | null;
    notes: string | null;
}

interface Props extends PageProps {
    todayIso: string;
    summary: {
        master_count: number;
        owned_count: number;
        active_rentals_count: number;
        overdue_rentals_count: number;
        active_total_cost: number;
    };
    equipments: EquipmentItem[];
    rentals: RentalItem[];
    projects: Array<{ id: number; code: string; name: string }>;
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts: Array<{ id: number; code: string; name: string; account_type: string; balance: number }>;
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

function isImageUrl(url: string): boolean {
    return /\.(png|jpe?g|webp|gif)$/i.test(url.split('?')[0] || '');
}

function FormProgressRing({ filled, total }: { filled: number; total: number }) {
    const pct = total > 0 ? Math.min(1, filled / total) : 1;
    const r = 9;
    const c = 2 * Math.PI * r;
    const dashOffset = c * (1 - pct);

    return (
        <div className="flex items-center gap-2 text-xs text-slate-500">
            <svg width="24" height="24" viewBox="0 0 24 24" className="-rotate-90 shrink-0">
                <circle cx="12" cy="12" r={r} fill="none" stroke="#E2E8F0" strokeWidth="3" />
                <circle
                    cx="12"
                    cy="12"
                    r={r}
                    fill="none"
                    stroke={filled >= total ? '#10B981' : '#22C55E'}
                    strokeWidth="3"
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

export default function OfficeEquipment({
    todayIso,
    summary,
    equipments,
    rentals,
    projects,
    suppliers,
    accounts,
}: Props) {
    const [tab, setTab] = useState<'rentals' | 'master'>('rentals');
    const [searchQuery, setSearchQuery] = useState('');
    const [projectFilter, setProjectFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'returned' | 'overdue'>('all');

    const [createOpen, setCreateOpen] = useState(false);
    const [manualEquipment, setManualEquipment] = useState(false);
    const [manualVendor, setManualVendor] = useState(false);
    const [returnTarget, setReturnTarget] = useState<RentalItem | null>(null);
    const [previewReceipt, setPreviewReceipt] = useState<string | null>(null);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const createForm = useForm({
        project_id: '',
        equipment_id: '',
        equipment_name: '',
        supplier_id: '',
        vendor_name: '',
        account_id: '',
        rental_unit: 'day',
        quantity: 1,
        duration: 1,
        unit_rate: 0,
        start_date: todayIso,
        end_date: todayIso,
        payment_type: 'cash' as 'cash' | 'credit',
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

    const scopedRentals = useMemo(() => {
        if (projectFilter === 'all') {
            return rentals;
        }
        return rentals.filter((r) => String(r.project_id) === projectFilter);
    }, [rentals, projectFilter]);

    const dynamicStats = useMemo(() => {
        const active = scopedRentals.filter((r) => r.status === 'active');
        const overdue = active.filter((r) => r.is_overdue);
        return {
            activeCount: active.length,
            overdueCount: overdue.length,
            activeCost: active.reduce((s, r) => s + r.total_cost, 0),
        };
    }, [scopedRentals]);

    const q = searchQuery.trim().toLowerCase();

    const filteredRentals = useMemo(() => {
        return scopedRentals.filter((r) => {
            if (statusFilter === 'active' && r.status !== 'active') return false;
            if (statusFilter === 'returned' && r.status !== 'returned') return false;
            if (statusFilter === 'overdue' && !r.is_overdue) return false;
            if (!q) return true;
            return (
                r.equipment_name.toLowerCase().includes(q) ||
                r.vendor_name.toLowerCase().includes(q) ||
                r.project_code.toLowerCase().includes(q) ||
                r.project_name.toLowerCase().includes(q) ||
                r.ref_no.toLowerCase().includes(q)
            );
        });
    }, [scopedRentals, statusFilter, q]);

    const filteredEquipments = useMemo(() => {
        if (!q) return equipments;
        return equipments.filter(
            (eq) =>
                eq.code.toLowerCase().includes(q) ||
                eq.name.toLowerCase().includes(q) ||
                eq.category.toLowerCase().includes(q),
        );
    }, [equipments, q]);

    const openCreateModal = () => {
        setManualEquipment(equipments.length === 0);
        setManualVendor(suppliers.length === 0);
        createForm.clearErrors();
        createForm.setData({
            project_id: projectFilter !== 'all' ? projectFilter : projects[0]?.id ? String(projects[0].id) : '',
            equipment_id: '',
            equipment_name: '',
            supplier_id: '',
            vendor_name: '',
            account_id: accounts[0]?.id ? String(accounts[0].id) : '',
            rental_unit: 'day',
            quantity: 1,
            duration: 1,
            unit_rate: 0,
            start_date: todayIso,
            end_date: todayIso,
            payment_type: 'cash',
            due_date: '',
            notes: '',
            receipt: null,
        });
        setCreateOpen(true);
    };

    const calendarDays = computeInclusiveDays(createForm.data.start_date, createForm.data.end_date);
    const effectiveDuration =
        createForm.data.rental_unit === 'day'
            ? calendarDays > 0
                ? calendarDays
                : Number(createForm.data.duration || 0)
            : Number(createForm.data.duration || 0);
    const totalEstimate = Math.round(
        Math.max(0, Number(createForm.data.quantity || 0)) *
            Math.max(0, effectiveDuration) *
            Math.max(0, Number(createForm.data.unit_rate || 0)),
    );

    const projectFilled = Boolean(createForm.data.project_id);
    const equipmentFilled = manualEquipment
        ? Boolean(createForm.data.equipment_name.trim())
        : Boolean(createForm.data.equipment_id || createForm.data.equipment_name.trim());
    const vendorFilled = manualVendor
        ? Boolean(createForm.data.vendor_name.trim())
        : Boolean(createForm.data.supplier_id || createForm.data.vendor_name.trim());
    const rateFilled = Number(createForm.data.unit_rate || 0) > 0;
    const datesFilled = Boolean(createForm.data.start_date) && Boolean(createForm.data.end_date) && calendarDays > 0;
    const paymentFilled =
        createForm.data.payment_type === 'credit' ||
        (createForm.data.payment_type === 'cash' && Boolean(createForm.data.account_id));

    const filledCount = [projectFilled, equipmentFilled, vendorFilled, rateFilled, datesFilled, paymentFilled].filter(Boolean).length;
    const canSubmitCreate =
        projectFilled &&
        equipmentFilled &&
        vendorFilled &&
        rateFilled &&
        datesFilled &&
        paymentFilled &&
        effectiveDuration > 0 &&
        !createForm.processing;

    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!canSubmitCreate) return;
        router.post(
            route('construction.projects.equipment.store', Number(createForm.data.project_id)),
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
            },
        );
    };

    const handleReturnSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!returnTarget) return;
        returnForm.patch(route('construction.projects.equipment.return', [returnTarget.project_id, returnTarget.id]), {
            preserveScroll: true,
            onSuccess: () => {
                setReturnTarget(null);
                returnForm.reset('notes');
            },
        });
    };

    const handleDeleteRental = (r: RentalItem) => {
        if (confirm(`Hapus log sewa alat ${r.ref_no} (${r.equipment_name})?`)) {
            router.delete(route('construction.projects.equipment.destroy', [r.project_id, r.id]), {
                preserveScroll: true,
            });
        }
    };

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari kode alat, nama alat, vendor, atau proyek..."
        >
            <Head title="Inventaris Alat — Perusahaan / Kantor" />

            <div className="space-y-5">
                {/* Unified Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <Link
                            href={route('construction.office.index')}
                            aria-label="Kembali ke Perusahaan / Kantor"
                            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-4 w-4" />
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                                Inventaris Alat
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Alat milik perusahaan &amp; sewa: posisi tiap alat &amp; log lintas proyek.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={route('construction.master-data.index')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <Database className="h-3.5 w-3.5 text-slate-500" />
                            Kelola Master Alat
                        </Link>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            Catat Sewa Alat
                        </button>
                    </div>
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Database className="h-3.5 w-3.5" />
                            </span>
                            Total Master Alat
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.master_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">{summary.owned_count} milik sendiri</p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wrench className="h-3.5 w-3.5" />
                            </span>
                            Sedang Disewa / Aktif
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {dynamicStats.activeCount}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Alat aktif di lapangan</p>
                    </div>

                    <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-600">
                                <AlertTriangle className="h-3.5 w-3.5" />
                            </span>
                            Lewat Jadwal Kembali
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {dynamicStats.overdueCount}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Perlu segera ditindaklanjuti</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Nilai Sewa Aktif
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(dynamicStats.activeCost)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Total biaya sewa berjalan</p>
                    </div>
                </div>

                {/* Soft Pill Tab Switcher */}
                <div>
                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                        <button
                            type="button"
                            onClick={() => setTab('rentals')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'rentals'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Log Sewa &amp; Penempatan ({scopedRentals.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('master')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'master'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Master Alat ({equipments.length})
                        </button>
                    </div>
                </div>

                {/* Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <Wrench className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'rentals' ? 'Log Sewa & Penempatan Alat' : 'Daftar Master Alat'}
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {tab === 'rentals' && (
                                <>
                                    <div className="relative">
                                        <select
                                            value={projectFilter}
                                            onChange={(e) => setProjectFilter(e.target.value)}
                                            aria-label="Filter proyek"
                                            className="h-9 max-w-[200px] appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                        >
                                            <option value="all">Semua Proyek</option>
                                            {projects.map((pr) => (
                                                <option key={pr.id} value={String(pr.id)}>
                                                    {pr.code} · {pr.name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                    <div className="relative">
                                        <select
                                            value={statusFilter}
                                            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
                                            aria-label="Filter status sewa"
                                            className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                        >
                                            <option value="all">Semua Status</option>
                                            <option value="active">Aktif</option>
                                            <option value="returned">Dikembalikan</option>
                                            <option value="overdue">Terlambat</option>
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                    </div>
                                </>
                            )}
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari alat, vendor, proyek..."
                                    className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    {tab === 'rentals' ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Ref</th>
                                        <th className="px-4 py-3">Alat</th>
                                        <th className="px-4 py-3">Vendor</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Periode</th>
                                        <th className="px-4 py-3 text-right">Biaya</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRentals.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-5 py-16 text-center">
                                                <Wrench className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Log Sewa Alat</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Klik <strong>+ Catat Sewa Alat</strong> untuk mencatat penempatan alat lintas proyek.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredRentals.map((r) => {
                                            const pm = PAYMENT_STATUS_META[r.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                                            return (
                                                <tr key={r.id} className="transition hover:bg-slate-50/60">
                                                    <td className="px-5 py-3.5 whitespace-nowrap">
                                                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                            {r.ref_no}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5">
                                                        <p className="font-semibold text-slate-900">{r.equipment_name}</p>
                                                        <p className="text-[11px] text-slate-400">
                                                            {r.quantity} unit · {r.duration} {r.rental_unit_label}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5 text-slate-700">{r.vendor_name}</td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        <Link
                                                            href={`${route('construction.projects.show', r.project_id)}?tab=equipment`}
                                                            title={r.project_name}
                                                            className="inline-block rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700"
                                                        >
                                                            {r.project_code}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                                                        <p>{r.start_date_formatted} – {r.end_date_formatted}</p>
                                                        {r.returned_at_formatted && (
                                                            <p className="text-[10.5px] text-emerald-700">Kembali: {r.returned_at_formatted}</p>
                                                        )}
                                                    </td>
                                                    <td className="font-num px-4 py-3.5 text-right whitespace-nowrap">
                                                        <p className="font-bold text-slate-900">{formatRp(r.total_cost)}</p>
                                                        <span className={cn('mt-0.5 inline-flex rounded-full px-2 py-0.2 text-[9.5px] font-semibold', pm.badgeClass)}>
                                                            {pm.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                r.status === 'returned'
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : r.is_overdue
                                                                      ? 'bg-rose-50 text-rose-700'
                                                                      : 'bg-sky-50 text-sky-700',
                                                            )}
                                                        >
                                                            {r.is_overdue ? 'Terlambat' : r.status_label}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            {r.receipt_url && (
                                                                isImageUrl(r.receipt_url) ? (
                                                                    <button
                                                                        type="button"
                                                                        title="Lihat Lampiran"
                                                                        onClick={() => setPreviewReceipt(r.receipt_url)}
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-blue-600 hover:bg-blue-50"
                                                                    >
                                                                        <Paperclip className="h-3.5 w-3.5" />
                                                                    </button>
                                                                ) : (
                                                                    <a
                                                                        href={r.receipt_url}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        title="Lihat Lampiran PDF"
                                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-blue-600 hover:bg-blue-50"
                                                                    >
                                                                        <FileText className="h-3.5 w-3.5" />
                                                                    </a>
                                                                )
                                                            )}
                                                            {r.status === 'active' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        returnForm.setData({ returned_at: todayIso, notes: '' });
                                                                        setReturnTarget(r);
                                                                    }}
                                                                    className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-emerald-600 px-2.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                                                                >
                                                                    <CheckCircle2 className="h-3 w-3" />
                                                                    Kembalikan
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                title="Hapus log sewa"
                                                                onClick={() => handleDeleteRental(r)}
                                                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Kode</th>
                                        <th className="px-4 py-3">Nama Alat</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3">Kepemilikan</th>
                                        <th className="px-4 py-3 text-right">Tarif Default / Hari</th>
                                        <th className="px-5 py-3 text-center">Dipakai</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredEquipments.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center text-slate-400">
                                                Belum ada data master alat.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredEquipments.map((eq) => (
                                            <tr key={eq.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {eq.code}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">{eq.name}</td>
                                                <td className="px-4 py-3.5 text-slate-600">{eq.category}</td>
                                                <td className="px-4 py-3.5">
                                                    <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', eq.ownership_type === 'owned' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700')}>
                                                        {eq.ownership_label}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-900">
                                                    {formatRp(eq.default_daily_rate)}
                                                </td>
                                                <td className="font-num px-5 py-3.5 text-center font-semibold text-slate-700">
                                                    {eq.rentals_count}x
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal: Catat Sewa Alat (Holsite) */}
            {createOpen && (
                <div
                    onClick={() => setCreateOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={handleCreateSubmit}
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Wrench className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Catat Sewa Alat
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Catat penyewaan &amp; penempatan alat langsung ke proyek konstruksi.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreateOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            {/* Card 1: Proyek, Alat & Vendor */}
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                    <Info className="h-4 w-4 text-violet-500" />
                                    Proyek, Alat &amp; Vendor
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Proyek Tujuan *</label>
                                    <div className="relative">
                                        <select
                                            required
                                            value={createForm.data.project_id}
                                            onChange={(e) => createForm.setData('project_id', e.target.value)}
                                            className={SELECT_CLASS}
                                        >
                                            <option value="">Pilih Proyek...</option>
                                            {projects.map((pr) => (
                                                <option key={pr.id} value={String(pr.id)}>
                                                    {pr.code} · {pr.name}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <div className="mb-1.5 flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-700">Alat *</label>
                                            {equipments.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setManualEquipment((m) => !m);
                                                        createForm.setData((prev) => ({ ...prev, equipment_id: '', equipment_name: '' }));
                                                    }}
                                                    className="text-[10.5px] font-semibold text-blue-600 hover:underline"
                                                >
                                                    {manualEquipment ? 'Pilih Master' : 'Input Manual'}
                                                </button>
                                            )}
                                        </div>
                                        {manualEquipment ? (
                                            <input
                                                type="text"
                                                required
                                                value={createForm.data.equipment_name}
                                                onChange={(e) => createForm.setData('equipment_name', e.target.value)}
                                                placeholder="Nama alat (mis. Molen Beton)"
                                                className={INPUT_CLASS}
                                            />
                                        ) : (
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={createForm.data.equipment_id}
                                                    onChange={(e) => {
                                                        const eq = equipments.find((x) => String(x.id) === e.target.value);
                                                        createForm.setData((prev) => ({
                                                            ...prev,
                                                            equipment_id: e.target.value,
                                                            equipment_name: eq ? eq.name : '',
                                                            unit_rate: eq ? eq.default_daily_rate : prev.unit_rate,
                                                        }));
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih alat...</option>
                                                    {equipments.map((eq) => (
                                                        <option key={eq.id} value={String(eq.id)}>
                                                            {eq.code} · {eq.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        )}
                                    </div>

                                    <div>
                                        <div className="mb-1.5 flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-700">Vendor / Pemilik *</label>
                                            {suppliers.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setManualVendor((m) => !m);
                                                        createForm.setData((prev) => ({ ...prev, supplier_id: '', vendor_name: '' }));
                                                    }}
                                                    className="text-[10.5px] font-semibold text-blue-600 hover:underline"
                                                >
                                                    {manualVendor ? 'Pilih Master' : 'Input Manual'}
                                                </button>
                                            )}
                                        </div>
                                        {manualVendor ? (
                                            <input
                                                type="text"
                                                required
                                                value={createForm.data.vendor_name}
                                                onChange={(e) => createForm.setData('vendor_name', e.target.value)}
                                                placeholder="Nama vendor penyewaan"
                                                className={INPUT_CLASS}
                                            />
                                        ) : (
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={createForm.data.supplier_id}
                                                    onChange={(e) => {
                                                        const sup = suppliers.find((x) => String(x.id) === e.target.value);
                                                        createForm.setData((prev) => ({
                                                            ...prev,
                                                            supplier_id: e.target.value,
                                                            vendor_name: sup ? sup.name : '',
                                                        }));
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih vendor...</option>
                                                    {suppliers.map((sup) => (
                                                        <option key={sup.id} value={String(sup.id)}>
                                                            {sup.name}
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Tarif & Periode */}
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                                        <Receipt className="h-4 w-4 text-emerald-600" />
                                        Tarif &amp; Periode Sewa
                                    </span>
                                    <span className="rounded-md bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                                        Estimasi: {formatRp(totalEstimate)}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Tarif Satuan *</label>
                                        <RupiahInput
                                            min={1}
                                            required
                                            value={createForm.data.unit_rate}
                                            onValueChange={(val) => createForm.setData('unit_rate', val)}
                                            className={cn(INPUT_CLASS, 'font-bold')}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Satuan Sewa *</label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.rental_unit}
                                                onChange={(e) => createForm.setData('rental_unit', e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                {UNIT_OPTIONS.map((u) => (
                                                    <option key={u.value} value={u.value}>
                                                        {u.label}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Jumlah Unit *</label>
                                        <input
                                            type="number"
                                            min={1}
                                            step="0.5"
                                            required
                                            value={createForm.data.quantity}
                                            onChange={(e) => createForm.setData('quantity', Number(e.target.value))}
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div>
                                        <label className={LABEL_CLASS}>Tanggal Mulai *</label>
                                        <ConstructionDatePicker
                                            required
                                            value={createForm.data.start_date}
                                            onChange={(val) => createForm.setData('start_date', val)}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Tanggal Selesai *</label>
                                        <ConstructionDatePicker
                                            required
                                            value={createForm.data.end_date}
                                            onChange={(val) => createForm.setData('end_date', val)}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Durasi ({UNIT_OPTIONS.find((u) => u.value === createForm.data.rental_unit)?.label.replace('Per ', '')})</label>
                                        <input
                                            type="number"
                                            min={0.5}
                                            step="0.5"
                                            disabled={createForm.data.rental_unit === 'day'}
                                            value={createForm.data.rental_unit === 'day' ? effectiveDuration : createForm.data.duration}
                                            onChange={(e) => createForm.setData('duration', Number(e.target.value))}
                                            className={cn(INPUT_CLASS, 'disabled:bg-slate-100 disabled:text-slate-500')}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Card 3: Pembayaran */}
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                                    <Wallet className="h-4 w-4 text-blue-600" />
                                    Pembayaran &amp; Lampiran
                                </div>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Cara Bayar *</label>
                                        <div className="relative">
                                            <select
                                                value={createForm.data.payment_type}
                                                onChange={(e) => createForm.setData('payment_type', e.target.value as 'cash' | 'credit')}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="cash">Lunas / Tunai (Potong Kas)</option>
                                                <option value="credit">Kredit / Hutang Vendor</option>
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    {createForm.data.payment_type === 'cash' ? (
                                        <div>
                                            <label className={LABEL_CLASS}>Sumber Dana (Kas/Bank) *</label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={createForm.data.account_id}
                                                    onChange={(e) => createForm.setData('account_id', e.target.value)}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">Pilih rekening...</option>
                                                    {accounts.map((acc) => (
                                                        <option key={acc.id} value={String(acc.id)}>
                                                            {acc.code} · {acc.name}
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
                                                value={createForm.data.due_date}
                                                onChange={(val) => createForm.setData('due_date', val)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Catatan</label>
                                    <input
                                        type="text"
                                        value={createForm.data.notes}
                                        onChange={(e) => createForm.setData('notes', e.target.value)}
                                        placeholder="Lokasi penempatan, operator, atau keterangan lain..."
                                        className={INPUT_CLASS}
                                    />
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Lampiran / Nota (Opsional)</label>
                                    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-4 text-center">
                                        {receiptPreviewUrl ? (
                                            <img src={receiptPreviewUrl} alt="Preview nota" className="mb-2 h-20 rounded-lg object-cover" />
                                        ) : (
                                            <UploadCloud className="mb-1.5 h-6 w-6 text-slate-400" />
                                        )}
                                        <p className="text-xs font-medium text-slate-700">
                                            {createForm.data.receipt ? createForm.data.receipt.name : 'PNG, JPG, PDF maks 5MB'}
                                        </p>
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept=".png,.jpg,.jpeg,.webp,.pdf"
                                            className="hidden"
                                            onChange={(e) => createForm.setData('receipt', e.target.files?.[0] ?? null)}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => fileInputRef.current?.click()}
                                            className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                        >
                                            <FolderOpen className="h-3.5 w-3.5 text-slate-500" />
                                            Pilih File
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <FormProgressRing filled={filledCount} total={6} />
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCreateOpen(false)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={!canSubmitCreate}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Sewa'}
                                </button>
                            </div>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: Pengembalian Alat */}
            {returnTarget && (
                <div
                    onClick={() => setReturnTarget(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={handleReturnSubmit}
                        onClick={(e) => e.stopPropagation()}
                        className="flex w-full max-w-[440px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-emerald-600 shadow-2xs">
                                    <CheckCircle2 className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h2 className="text-[16px] font-bold text-slate-900">Pengembalian Alat</h2>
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

                        <div className="space-y-3 px-6 pb-4">
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div>
                                    <label className={LABEL_CLASS}>Tanggal Dikembalikan *</label>
                                    <ConstructionDatePicker
                                        required
                                        value={returnForm.data.returned_at}
                                        onChange={(val) => returnForm.setData('returned_at', val)}
                                    />
                                </div>
                                <div>
                                    <label className={LABEL_CLASS}>Catatan Kondisi (Opsional)</label>
                                    <textarea
                                        rows={2}
                                        value={returnForm.data.notes}
                                        onChange={(e) => returnForm.setData('notes', e.target.value)}
                                        placeholder="Kondisi alat baik / lengkap..."
                                        className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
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
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={returnForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                Konfirmasi Kembali
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {previewReceipt && (
                <ImageLightbox images={[{ url: previewReceipt, name: 'Lampiran Sewa Alat' }]} onClose={() => setPreviewReceipt(null)} />
            )}
        </ConstructionShell>
    );
}
