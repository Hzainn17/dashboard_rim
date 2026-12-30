import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowLeftRight,
    Boxes,
    Check,
    ChevronDown,
    ClipboardCheck,
    Database,
    Search,
    ShoppingBasket,
    Store,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface LocationStockRow {
    key: string;
    project_id: number | null;
    location_code: string;
    location_name: string;
    material_id: number | null;
    material_code: string;
    material_name: string;
    category: string;
    unit: string;
    purchased_qty: number;
    transfer_in_qty: number;
    transfer_out_qty: number;
    opname_delta_qty: number;
    current_qty: number;
    avg_unit_price: number;
    estimated_value: number;
    last_opname_formatted: string | null;
}

interface MovementRow {
    id: number;
    ref_no: string;
    movement_type: 'opname' | 'transfer';
    movement_date: string;
    movement_date_formatted: string;
    material_id: number | null;
    material_name: string;
    category: string;
    unit: string;
    from_project_id: number | null;
    from_location_code: string;
    from_location_name: string;
    to_project_id: number | null;
    to_location_code: string;
    to_location_name: string;
    system_qty: number;
    actual_qty: number;
    qty_delta: number;
    notes: string | null;
    creator_name: string;
}

interface Props extends PageProps {
    todayIso: string;
    summary: {
        office_spend_total: number;
        office_item_types: number;
        project_spend_total: number;
        master_materials_count: number;
        total_sku_all_locations: number;
        opname_count: number;
        transfer_count: number;
    };
    projects: Array<{ id: number; code: string; name: string }>;
    locationStocks: LocationStockRow[];
    movements: MovementRow[];
    officeStock: Array<{
        material_name: string;
        material_code: string;
        category: string;
        unit: string;
        total_qty: number;
        avg_unit_price: number;
        total_spend: number;
        receipts_count: number;
        last_purchase_formatted: string;
    }>;
    officeReceipts: Array<{
        id: number;
        ref_no: string;
        purchase_date_formatted: string;
        supplier_name: string;
        invoice_number: string;
        payment_type: string;
        items_count: number;
        total_amount: number;
    }>;
    masterMaterials: Array<{
        id: number;
        code: string;
        name: string;
        category: string;
        unit: string;
        default_price: number;
        is_active: boolean;
    }>;
}

const INPUT_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const SELECT_CLASS =
    'h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15';

const LABEL_CLASS = 'mb-1.5 block text-xs font-semibold text-slate-700';

function formatQty(val: number): string {
    return Number.isInteger(val) ? val.toLocaleString('id-ID') : val.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

export default function OfficeMaterials({
    todayIso,
    summary,
    projects,
    locationStocks,
    movements,
    officeReceipts,
    masterMaterials,
}: Props) {
    const [tab, setTab] = useState<'stock' | 'movements' | 'receipts' | 'master'>('stock');
    const [locationFilter, setLocationFilter] = useState<string>('all');
    const [movementTypeFilter, setMovementTypeFilter] = useState<'all' | 'opname' | 'transfer'>('all');
    const [searchQuery, setSearchQuery] = useState('');

    const [opnameOpen, setOpnameOpen] = useState(false);
    const [selectedOpnameKey, setSelectedOpnameKey] = useState('');
    const [opnameLockedRow, setOpnameLockedRow] = useState<LocationStockRow | null>(null);
    const [transferOpen, setTransferOpen] = useState(false);

    const opnameForm = useForm({
        project_id: '',
        material_id: '',
        material_name: '',
        category: 'Umum',
        unit: 'pcs',
        movement_date: todayIso,
        system_qty: 0,
        actual_qty: 0,
        notes: '',
    });

    const transferForm = useForm({
        from_project_id: '',
        to_project_id: projects[0]?.id ? String(projects[0].id) : '',
        material_id: '',
        material_name: '',
        category: 'Umum',
        unit: 'pcs',
        movement_date: todayIso,
        quantity: 1,
        notes: '',
    });

    const q = searchQuery.trim().toLowerCase();

    const scopedStocks = useMemo(() => {
        return locationStocks.filter((row) => {
            if (locationFilter === 'office' && row.project_id !== null) return false;
            if (locationFilter !== 'all' && locationFilter !== 'office' && String(row.project_id) !== locationFilter) {
                return false;
            }
            return true;
        });
    }, [locationStocks, locationFilter]);

    const filteredStocks = useMemo(() => {
        if (!q) return scopedStocks;
        return scopedStocks.filter(
            (s) =>
                s.material_name.toLowerCase().includes(q) ||
                s.material_code.toLowerCase().includes(q) ||
                s.location_code.toLowerCase().includes(q) ||
                s.location_name.toLowerCase().includes(q) ||
                s.category.toLowerCase().includes(q),
        );
    }, [scopedStocks, q]);

    const filteredMovements = useMemo(() => {
        return movements.filter((m) => {
            if (movementTypeFilter !== 'all' && m.movement_type !== movementTypeFilter) return false;
            if (locationFilter === 'office') {
                if (m.to_project_id !== null && m.from_project_id !== null) return false;
            } else if (locationFilter !== 'all') {
                if (String(m.to_project_id) !== locationFilter && String(m.from_project_id) !== locationFilter) {
                    return false;
                }
            }
            if (!q) return true;
            return (
                m.ref_no.toLowerCase().includes(q) ||
                m.material_name.toLowerCase().includes(q) ||
                m.from_location_name.toLowerCase().includes(q) ||
                m.to_location_name.toLowerCase().includes(q) ||
                (m.notes || '').toLowerCase().includes(q)
            );
        });
    }, [movements, movementTypeFilter, locationFilter, q]);

    const filteredReceipts = useMemo(() => {
        if (!q) return officeReceipts;
        return officeReceipts.filter(
            (r) =>
                r.ref_no.toLowerCase().includes(q) ||
                r.supplier_name.toLowerCase().includes(q) ||
                r.invoice_number.toLowerCase().includes(q),
        );
    }, [officeReceipts, q]);

    const filteredMaster = useMemo(() => {
        if (!q) return masterMaterials;
        return masterMaterials.filter(
            (m) =>
                m.code.toLowerCase().includes(q) ||
                m.name.toLowerCase().includes(q) ||
                m.category.toLowerCase().includes(q),
        );
    }, [masterMaterials, q]);

    const openOpnameModal = (row?: LocationStockRow) => {
        opnameForm.clearErrors();
        if (row) {
            setOpnameLockedRow(row);
            setSelectedOpnameKey(`stk:${row.key}`);
            opnameForm.setData({
                project_id: row.project_id === null ? '' : String(row.project_id),
                material_id: row.material_id ? String(row.material_id) : '',
                material_name: row.material_name,
                category: row.category || 'Umum',
                unit: row.unit || 'pcs',
                movement_date: todayIso,
                system_qty: Math.max(0, row.current_qty),
                actual_qty: Math.max(0, row.current_qty),
                notes: '',
            });
        } else {
            setOpnameLockedRow(null);
            setSelectedOpnameKey('');
            opnameForm.setData({
                project_id: locationFilter !== 'all' && locationFilter !== 'office' ? locationFilter : '',
                material_id: '',
                material_name: '',
                category: 'Umum',
                unit: 'pcs',
                movement_date: todayIso,
                system_qty: 0,
                actual_qty: 0,
                notes: '',
            });
        }
        setOpnameOpen(true);
    };

    const openTransferModal = (row?: LocationStockRow) => {
        transferForm.clearErrors();
        const originId = row ? (row.project_id === null ? '' : String(row.project_id)) : '';
        const fallbackDest =
            originId === ''
                ? projects[0]?.id
                    ? String(projects[0].id)
                    : ''
                : '';
        transferForm.setData({
            from_project_id: originId,
            to_project_id: fallbackDest,
            material_id: row?.material_id ? String(row.material_id) : '',
            material_name: row?.material_name ?? '',
            category: row?.category ?? 'Umum',
            unit: row?.unit ?? 'pcs',
            movement_date: todayIso,
            quantity: 1,
            notes: '',
        });
        setTransferOpen(true);
    };

    const opnameCandidates = useMemo(() => {
        const pid = opnameForm.data.project_id === '' ? null : Number(opnameForm.data.project_id);
        return locationStocks.filter((s) => s.project_id === pid);
    }, [locationStocks, opnameForm.data.project_id]);

    const transferCandidates = useMemo(() => {
        const pid = transferForm.data.from_project_id === '' ? null : Number(transferForm.data.from_project_id);
        return locationStocks.filter((s) => s.project_id === pid && s.current_qty > 0);
    }, [locationStocks, transferForm.data.from_project_id]);

    const matchedTransferStock = useMemo(() => {
        const pid = transferForm.data.from_project_id === '' ? null : Number(transferForm.data.from_project_id);
        const nameLow = transferForm.data.material_name.trim().toLowerCase();
        if (!nameLow) return null;
        return locationStocks.find(
            (s) => s.project_id === pid && s.material_name.trim().toLowerCase() === nameLow,
        ) ?? null;
    }, [locationStocks, transferForm.data.from_project_id, transferForm.data.material_name]);

    const opnameDelta = Number((Number(opnameForm.data.actual_qty || 0) - Number(opnameForm.data.system_qty || 0)).toFixed(2));

    const submitOpname = (e: React.FormEvent) => {
        e.preventDefault();
        opnameForm.post(route('construction.office.materials.opname.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setOpnameOpen(false);
                setTab('movements');
            },
        });
    };

    const submitTransfer = (e: React.FormEvent) => {
        e.preventDefault();
        transferForm.post(route('construction.office.materials.transfer.store'), {
            preserveScroll: true,
            onSuccess: () => {
                setTransferOpen(false);
                setTab('movements');
            },
        });
    };

    const handleDeleteMovement = (m: MovementRow) => {
        if (confirm(`Hapus mutasi ${m.ref_no} (${m.material_name})? Saldo stok akan kembali menyesuaikan otomatis.`)) {
            router.delete(route('construction.office.materials.movements.destroy', m.id), {
                preserveScroll: true,
            });
        }
    };

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari material, lokasi, kode, atau supplier..."
        >
            <Head title="Stok Material & Opname — Perusahaan / Kantor" />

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
                                Stok Material &amp; Opname
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Gudang kantor, stok lintas proyek, transfer material, dan stok opname fisik.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => openTransferModal()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ArrowLeftRight className="h-3.5 w-3.5 text-blue-600" />
                            Transfer Stok
                        </button>
                        <button
                            type="button"
                            onClick={() => openOpnameModal()}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ClipboardCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Stok Opname
                        </button>
                        <Link
                            href={route('construction.purchases.index')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                        >
                            <ShoppingBasket className="h-3.5 w-3.5" />
                            Input Pembelian
                        </Link>
                    </div>
                </div>

                {/* 4 Gradient-Tinted KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-violet-200/70 bg-gradient-to-b from-violet-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
                                <Store className="h-3.5 w-3.5" />
                            </span>
                            Belanja Gudang Kantor
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.office_spend_total)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Pembelian tanpa alokasi proyek</p>
                    </div>

                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Boxes className="h-3.5 w-3.5" />
                            </span>
                            SKU Stok Tercatat
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {scopedStocks.length}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                            {locationFilter === 'all' ? 'Seluruh lokasi gudang & proyek' : 'Sesuai filter lokasi'}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Belanja Langsung Proyek
                        </div>
                        <p className="font-num mt-3 text-[21px] font-bold tracking-tight text-slate-900">
                            {formatRp(summary.project_spend_total)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Teralokasi langsung ke proyek</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <ClipboardCheck className="h-3.5 w-3.5" />
                            </span>
                            Stok Opname &amp; Transfer
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.opname_count + summary.transfer_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                            {summary.opname_count} opname · {summary.transfer_count} transfer
                        </p>
                    </div>
                </div>

                {/* Soft Pill Tab Switcher */}
                <div>
                    <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                        {[
                            { key: 'stock', label: `Rekap Stok (${locationStocks.length})` },
                            { key: 'movements', label: `Stok Opname & Mutasi (${movements.length})` },
                            { key: 'receipts', label: `Nota Kantor (${officeReceipts.length})` },
                            { key: 'master', label: `Katalog (${masterMaterials.length})` },
                        ].map((t) => (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key as typeof tab)}
                                className={cn(
                                    'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                    tab === t.key
                                        ? 'bg-white text-blue-600 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900',
                                )}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                {tab === 'movements' ? <ClipboardCheck className="h-4 w-4" /> : tab === 'master' ? <Database className="h-4 w-4" /> : <Boxes className="h-4 w-4" />}
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'stock'
                                    ? 'Rekap Stok Gudang Kantor & Proyek'
                                    : tab === 'movements'
                                      ? 'Riwayat Stok Opname & Transfer'
                                      : tab === 'receipts'
                                        ? 'Nota Pembelian Kantor'
                                        : 'Katalog Master Material'}
                            </h2>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            {(tab === 'stock' || tab === 'movements') && (
                                <div className="relative">
                                    <select
                                        value={locationFilter}
                                        onChange={(e) => setLocationFilter(e.target.value)}
                                        aria-label="Filter lokasi"
                                        className="h-9 max-w-[200px] appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        <option value="all">Semua Lokasi</option>
                                        <option value="office">Gudang Kantor</option>
                                        {projects.map((pr) => (
                                            <option key={pr.id} value={String(pr.id)}>
                                                {pr.code} · {pr.name}
                                            </option>
                                        ))}
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                            )}
                            {tab === 'movements' && (
                                <div className="relative">
                                    <select
                                        value={movementTypeFilter}
                                        onChange={(e) => setMovementTypeFilter(e.target.value as typeof movementTypeFilter)}
                                        aria-label="Filter jenis mutasi"
                                        className="h-9 appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pl-3 pr-8 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                    >
                                        <option value="all">Semua Jenis</option>
                                        <option value="opname">Stok Opname</option>
                                        <option value="transfer">Transfer Stok</option>
                                    </select>
                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                </div>
                            )}
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari material, kode, lokasi..."
                                    className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    {tab === 'stock' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Material</th>
                                        <th className="px-4 py-3">Lokasi</th>
                                        <th className="px-4 py-3 text-right">Masuk (Beli)</th>
                                        <th className="px-4 py-3 text-right">Mutasi / Opname</th>
                                        <th className="px-4 py-3 text-right">Stok Aktual</th>
                                        <th className="px-4 py-3 text-right">Estimasi Nilai</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStocks.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <Boxes className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Stok Tercatat</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Catat pembelian material atau lakukan Stok Opname untuk mulai melacak persediaan.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredStocks.map((row) => {
                                            const netAdj = Number((row.transfer_in_qty - row.transfer_out_qty + row.opname_delta_qty).toFixed(2));
                                            return (
                                                <tr key={row.key} className="transition hover:bg-slate-50/60">
                                                    <td className="px-5 py-3.5">
                                                        <p className="font-semibold text-slate-900">{row.material_name}</p>
                                                        <p className="text-[11px] text-slate-400">
                                                            {row.material_code !== '-' ? `${row.material_code} · ` : ''}
                                                            {row.category}
                                                            {row.last_opname_formatted ? ` · Opname ${row.last_opname_formatted}` : ''}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3.5 whitespace-nowrap">
                                                        {row.project_id === null ? (
                                                            <span className="inline-flex rounded-md bg-violet-50 px-2 py-0.5 text-[10.5px] font-bold text-violet-700">
                                                                Gudang Kantor
                                                            </span>
                                                        ) : (
                                                            <Link
                                                                href={`${route('construction.projects.show', row.project_id)}?tab=inventory`}
                                                                title={row.location_name}
                                                                className="inline-flex rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700"
                                                            >
                                                                {row.location_code}
                                                            </Link>
                                                        )}
                                                    </td>
                                                    <td className="font-num px-4 py-3.5 text-right text-slate-600">
                                                        {formatQty(row.purchased_qty)} {row.unit}
                                                    </td>
                                                    <td className="font-num px-4 py-3.5 text-right">
                                                        <span className={cn('font-semibold', netAdj > 0 ? 'text-emerald-700' : netAdj < 0 ? 'text-rose-600' : 'text-slate-400')}>
                                                            {netAdj > 0 ? `+${formatQty(netAdj)}` : formatQty(netAdj)} {row.unit}
                                                        </span>
                                                    </td>
                                                    <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                        {formatQty(row.current_qty)} {row.unit}
                                                    </td>
                                                    <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-800">
                                                        {formatRp(row.estimated_value)}
                                                    </td>
                                                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openOpnameModal(row)}
                                                                className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                                                            >
                                                                <ClipboardCheck className="h-3 w-3" />
                                                                Opname
                                                            </button>
                                                            <button
                                                                type="button"
                                                                title="Transfer ke lokasi lain"
                                                                onClick={() => openTransferModal(row)}
                                                                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 hover:border-blue-300 hover:text-blue-600"
                                                            >
                                                                <ArrowLeftRight className="h-3.5 w-3.5" />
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
                    )}

                    {tab === 'movements' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Ref</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Jenis</th>
                                        <th className="px-4 py-3">Material</th>
                                        <th className="px-4 py-3">Lokasi / Rute</th>
                                        <th className="px-4 py-3 text-right">Sistem → Fisik</th>
                                        <th className="px-4 py-3 text-right">Selisih / Qty</th>
                                        <th className="px-4 py-3">Catatan</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredMovements.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="px-5 py-16 text-center">
                                                <ClipboardCheck className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Riwayat Opname / Transfer</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Gunakan tombol <strong>Stok Opname</strong> atau <strong>Transfer Stok</strong> untuk mencatat mutasi material.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredMovements.map((m) => (
                                            <tr key={m.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5 whitespace-nowrap">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {m.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">{m.movement_date_formatted}</td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <span className={cn('inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold', m.movement_type === 'opname' ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700')}>
                                                        {m.movement_type === 'opname' ? 'Stok Opname' : 'Transfer'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">{m.material_name}</td>
                                                <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                                                    {m.movement_type === 'opname' ? (
                                                        <span>{m.to_location_code} · {m.to_location_name}</span>
                                                    ) : (
                                                        <span>
                                                            <strong>{m.from_location_code}</strong> → <strong>{m.to_location_code}</strong>
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right text-slate-600">
                                                    {m.movement_type === 'opname' ? `${formatQty(m.system_qty)} → ${formatQty(m.actual_qty)} ${m.unit}` : '—'}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right whitespace-nowrap">
                                                    <span className={cn('font-bold', m.movement_type === 'transfer' ? 'text-blue-700' : m.qty_delta > 0 ? 'text-emerald-700' : m.qty_delta < 0 ? 'text-rose-600' : 'text-slate-500')}>
                                                        {m.movement_type === 'opname' && m.qty_delta > 0 ? '+' : ''}
                                                        {formatQty(m.qty_delta)} {m.unit}
                                                    </span>
                                                </td>
                                                <td className="max-w-[200px] truncate px-4 py-3.5 text-slate-500">{m.notes || '-'}</td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <button
                                                        type="button"
                                                        title="Hapus mutasi"
                                                        onClick={() => handleDeleteMovement(m)}
                                                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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
                    )}

                    {tab === 'receipts' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Ref</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Supplier</th>
                                        <th className="px-4 py-3">No. Nota</th>
                                        <th className="px-4 py-3 text-center">Item</th>
                                        <th className="px-5 py-3 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredReceipts.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center text-slate-400">
                                                Belum ada nota pembelian untuk gudang kantor.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredReceipts.map((r) => (
                                            <tr key={r.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {r.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-600">{r.purchase_date_formatted}</td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">{r.supplier_name}</td>
                                                <td className="px-4 py-3.5 text-slate-500">{r.invoice_number}</td>
                                                <td className="font-num px-4 py-3.5 text-center">{r.items_count}</td>
                                                <td className="font-num px-5 py-3.5 text-right font-bold text-slate-900">{formatRp(r.total_amount)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {tab === 'master' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Kode</th>
                                        <th className="px-4 py-3">Nama Material</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3">Satuan</th>
                                        <th className="px-5 py-3 text-right">Harga Default</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredMaster.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-16 text-center text-slate-400">
                                                Belum ada data master material.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredMaster.map((m) => (
                                            <tr key={m.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {m.code}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">{m.name}</td>
                                                <td className="px-4 py-3.5 text-slate-600">{m.category}</td>
                                                <td className="px-4 py-3.5 text-slate-600">{m.unit}</td>
                                                <td className="font-num px-5 py-3.5 text-right font-semibold text-slate-900">{formatRp(m.default_price)}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal: Stok Opname (Cek Fisik Material) */}
            {opnameOpen && (
                <div
                    onClick={() => setOpnameOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={submitOpname}
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-[580px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-emerald-600 shadow-2xs">
                                    <ClipboardCheck className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Stok Opname (Cek Fisik)
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Bandingkan sisa material fisik di lapangan/gudang dengan catatan sistem.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setOpnameOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Lokasi Opname *</label>
                                        <div className="relative">
                                            <select
                                                value={opnameForm.data.project_id}
                                                disabled={Boolean(opnameLockedRow)}
                                                onChange={(e) => {
                                                    opnameForm.setData((prev) => ({
                                                        ...prev,
                                                        project_id: e.target.value,
                                                        material_id: '',
                                                        material_name: '',
                                                        system_qty: 0,
                                                        actual_qty: 0,
                                                    }));
                                                    setSelectedOpnameKey('');
                                                }}
                                                className={cn(SELECT_CLASS, opnameLockedRow && 'cursor-not-allowed opacity-75')}
                                            >
                                                <option value="">Gudang Kantor</option>
                                                {projects.map((pr) => (
                                                    <option key={pr.id} value={String(pr.id)}>
                                                        {pr.code} · {pr.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Tanggal Opname *</label>
                                        <ConstructionDatePicker
                                            required
                                            value={opnameForm.data.movement_date}
                                            onChange={(val) => opnameForm.setData('movement_date', val)}
                                        />
                                    </div>
                                </div>

                                {opnameLockedRow ? (
                                    <div className="flex items-start justify-between gap-3 rounded-[10px] border border-emerald-200/80 bg-emerald-50/55 px-3.5 py-3">
                                        <div className="min-w-0">
                                            <p className="text-[10.5px] font-semibold tracking-wider text-emerald-700 uppercase">
                                                Material yang Sedang Dicek
                                            </p>
                                            <p className="mt-0.5 text-[13px] font-bold text-slate-900">
                                                {opnameForm.data.material_name}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-500">
                                                {opnameLockedRow.category || 'Umum'} · Satuan: <strong>{opnameForm.data.unit}</strong>
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setOpnameLockedRow(null)}
                                            className="shrink-0 rounded-[7px] border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                                        >
                                            Ganti item
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div>
                                            <label className={LABEL_CLASS}>Pilih Material dari Stok / Katalog *</label>
                                            <div className="relative">
                                                <select
                                                    value={selectedOpnameKey}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        setSelectedOpnameKey(val);
                                                        if (!val) return;
                                                        if (val === '__manual__') {
                                                            opnameForm.setData((prev) => ({
                                                                ...prev,
                                                                material_id: '',
                                                                material_name: '',
                                                                category: 'Umum',
                                                                unit: 'pcs',
                                                                system_qty: 0,
                                                                actual_qty: 0,
                                                            }));
                                                            return;
                                                        }
                                                        if (val.startsWith('stk:')) {
                                                            const found = opnameCandidates.find((s) => s.key === val.slice(4));
                                                            if (found) {
                                                                opnameForm.setData((prev) => ({
                                                                    ...prev,
                                                                    material_id: found.material_id ? String(found.material_id) : '',
                                                                    material_name: found.material_name,
                                                                    category: found.category || 'Umum',
                                                                    unit: found.unit || 'pcs',
                                                                    system_qty: Math.max(0, found.current_qty),
                                                                    actual_qty: Math.max(0, found.current_qty),
                                                                }));
                                                            }
                                                        } else if (val.startsWith('mst:')) {
                                                            const found = masterMaterials.find((m) => String(m.id) === val.slice(4));
                                                            if (found) {
                                                                opnameForm.setData((prev) => ({
                                                                    ...prev,
                                                                    material_id: String(found.id),
                                                                    material_name: found.name,
                                                                    category: found.category || 'Umum',
                                                                    unit: found.unit || 'pcs',
                                                                    system_qty: 0,
                                                                    actual_qty: 0,
                                                                }));
                                                            }
                                                        }
                                                    }}
                                                    className={SELECT_CLASS}
                                                >
                                                    <option value="">— Pilih material untuk dicek —</option>
                                                    {opnameCandidates.length > 0 && (
                                                        <optgroup label="Stok di Lokasi Ini">
                                                            {opnameCandidates.map((s) => (
                                                                <option key={s.key} value={`stk:${s.key}`}>
                                                                    {s.material_name} (Sistem: {formatQty(s.current_qty)} {s.unit})
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    )}
                                                    {masterMaterials.length > 0 && (
                                                        <optgroup label="Katalog Master Material">
                                                            {masterMaterials.map((m) => (
                                                                <option key={m.id} value={`mst:${m.id}`}>
                                                                    {m.code} · {m.name} ({m.unit})
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    )}
                                                    <option value="__manual__">+ Input manual item baru</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>

                                        {selectedOpnameKey === '__manual__' && (
                                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                                <div className="sm:col-span-2">
                                                    <label className={LABEL_CLASS}>Nama Material *</label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={opnameForm.data.material_name}
                                                        onChange={(e) => opnameForm.setData('material_name', e.target.value)}
                                                        placeholder="Mis. Semen Tiga Roda 50kg"
                                                        className={INPUT_CLASS}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={LABEL_CLASS}>Satuan *</label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={opnameForm.data.unit}
                                                        onChange={(e) => opnameForm.setData('unit', e.target.value)}
                                                        placeholder="sak / pcs / m³"
                                                        className={INPUT_CLASS}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Stok Tercatat di Sistem</label>
                                        <div className="flex h-10 flex-col justify-center rounded-[8px] border border-slate-200/80 bg-slate-100/80 px-3">
                                            <p className="font-num text-[14px] font-bold leading-none text-slate-900">
                                                {formatQty(opnameForm.data.system_qty)}{' '}
                                                <span className="text-[11px] font-semibold text-slate-500">{opnameForm.data.unit}</span>
                                            </p>
                                        </div>
                                        <p className="mt-1 text-[10.5px] text-slate-400">Otomatis dari pembelian &amp; mutasi</p>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Sisa Fisik di Lokasi (Belum Terpakai) *</label>
                                        <input
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            required
                                            value={opnameForm.data.actual_qty}
                                            onChange={(e) => opnameForm.setData('actual_qty', Number(e.target.value))}
                                            className={cn(INPUT_CLASS, 'font-num font-bold')}
                                        />
                                        <p className="mt-1 text-[10.5px] text-slate-400">Hitung fisik sisa barang yang masih ada</p>
                                    </div>
                                </div>

                                <div
                                    className={cn(
                                        'rounded-[8px] border px-3.5 py-2.5 text-xs',
                                        opnameDelta === 0
                                            ? 'border-slate-200 bg-slate-50 text-slate-700'
                                            : opnameDelta > 0
                                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                              : 'border-amber-200 bg-amber-50 text-amber-900',
                                    )}
                                >
                                    <div className="flex items-center justify-between gap-2 font-semibold">
                                        <span>
                                            {opnameDelta === 0
                                                ? 'Status Hitung'
                                                : opnameDelta > 0
                                                  ? 'Lebih / Bertambah'
                                                  : 'Terpakai / Berkurang'}
                                        </span>
                                        <span className="font-num text-sm font-bold">
                                            {opnameDelta === 0
                                                ? 'Sesuai catatan sistem (0 selisih)'
                                                : opnameDelta > 0
                                                  ? `+${formatQty(opnameDelta)} ${opnameForm.data.unit}`
                                                  : `${formatQty(Math.abs(opnameDelta))} ${opnameForm.data.unit}`}
                                        </span>
                                    </div>
                                    {opnameDelta !== 0 && (
                                        <p className="mt-0.5 text-[11px] opacity-80">
                                            Sisa stok di lokasi ini otomatis diperbarui menjadi{' '}
                                            <strong>{formatQty(opnameForm.data.actual_qty)} {opnameForm.data.unit}</strong>.
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Catatan / Alasan Selisih</label>
                                    <textarea
                                        rows={2}
                                        value={opnameForm.data.notes}
                                        onChange={(e) => opnameForm.setData('notes', e.target.value)}
                                        placeholder="Mis. Terpakai untuk pengecoran kolom lt.1 / 2 sak rusak terkena air..."
                                        className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setOpnameOpen(false)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={opnameForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                Simpan Stok Opname
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: Transfer Stok Material */}
            {transferOpen && (
                <div
                    onClick={() => setTransferOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <form
                        onSubmit={submitTransfer}
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-[580px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <ArrowLeftRight className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Transfer Stok Material
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        Pindahkan material dari Gudang Kantor ke proyek atau antar proyek.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTransferOpen(false)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <div>
                                        <label className={LABEL_CLASS}>Lokasi Asal *</label>
                                        <div className="relative">
                                            <select
                                                value={transferForm.data.from_project_id}
                                                onChange={(e) => transferForm.setData('from_project_id', e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Gudang Kantor</option>
                                                {projects.map((pr) => (
                                                    <option key={pr.id} value={String(pr.id)}>
                                                        {pr.code} · {pr.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Lokasi Tujuan *</label>
                                        <div className="relative">
                                            <select
                                                value={transferForm.data.to_project_id}
                                                onChange={(e) => transferForm.setData('to_project_id', e.target.value)}
                                                className={SELECT_CLASS}
                                            >
                                                <option value="">Gudang Kantor</option>
                                                {projects.map((pr) => (
                                                    <option key={pr.id} value={String(pr.id)}>
                                                        {pr.code} · {pr.name}
                                                    </option>
                                                ))}
                                            </select>
                                            <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                        </div>
                                        {transferForm.errors.to_project_id && (
                                            <p className="mt-1 text-[11px] font-medium text-rose-600">
                                                {transferForm.errors.to_project_id}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Tanggal Transfer *</label>
                                    <ConstructionDatePicker
                                        required
                                        value={transferForm.data.movement_date}
                                        onChange={(val) => transferForm.setData('movement_date', val)}
                                    />
                                </div>
                            </div>

                            <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div>
                                    <label className={LABEL_CLASS}>Pilih Cepat dari Stok Asal / Katalog</label>
                                    <div className="relative">
                                        <select
                                            value=""
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                if (!val) return;
                                                if (val.startsWith('stk:')) {
                                                    const found = transferCandidates.find((s) => s.key === val.slice(4));
                                                    if (found) {
                                                        transferForm.setData((prev) => ({
                                                            ...prev,
                                                            material_id: found.material_id ? String(found.material_id) : '',
                                                            material_name: found.material_name,
                                                            category: found.category || 'Umum',
                                                            unit: found.unit || 'pcs',
                                                        }));
                                                    }
                                                } else if (val.startsWith('mst:')) {
                                                    const found = masterMaterials.find((m) => String(m.id) === val.slice(4));
                                                    if (found) {
                                                        transferForm.setData((prev) => ({
                                                            ...prev,
                                                            material_id: String(found.id),
                                                            material_name: found.name,
                                                            category: found.category || 'Umum',
                                                            unit: found.unit || 'pcs',
                                                        }));
                                                    }
                                                }
                                            }}
                                            className={SELECT_CLASS}
                                        >
                                            <option value="">— Pilih material —</option>
                                            {transferCandidates.length > 0 && (
                                                <optgroup label="Tersedia di Lokasi Asal">
                                                    {transferCandidates.map((s) => (
                                                        <option key={s.key} value={`stk:${s.key}`}>
                                                            {s.material_name} (Stok: {formatQty(s.current_qty)} {s.unit})
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            )}
                                            {masterMaterials.length > 0 && (
                                                <optgroup label="Katalog Master Material">
                                                    {masterMaterials.map((m) => (
                                                        <option key={m.id} value={`mst:${m.id}`}>
                                                            {m.code} · {m.name} ({m.unit})
                                                        </option>
                                                    ))}
                                                </optgroup>
                                            )}
                                        </select>
                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                    <div className="sm:col-span-2">
                                        <label className={LABEL_CLASS}>Nama Material *</label>
                                        <input
                                            type="text"
                                            required
                                            value={transferForm.data.material_name}
                                            onChange={(e) => transferForm.setData('material_name', e.target.value)}
                                            placeholder="Nama material yang dipindah"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                    <div>
                                        <label className={LABEL_CLASS}>Satuan *</label>
                                        <input
                                            type="text"
                                            required
                                            value={transferForm.data.unit}
                                            onChange={(e) => transferForm.setData('unit', e.target.value)}
                                            placeholder="sak / pcs"
                                            className={INPUT_CLASS}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Jumlah Transfer *</label>
                                    <input
                                        type="number"
                                        min={0.01}
                                        step="0.01"
                                        required
                                        value={transferForm.data.quantity}
                                        onChange={(e) => transferForm.setData('quantity', Number(e.target.value))}
                                        className={cn(INPUT_CLASS, 'font-num font-bold')}
                                    />
                                    {matchedTransferStock && (
                                        <p className="mt-1 text-[11px] text-slate-500">
                                            Stok tercatat di lokasi asal: <strong className="font-num text-slate-800">{formatQty(matchedTransferStock.current_qty)} {matchedTransferStock.unit}</strong>
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className={LABEL_CLASS}>Catatan Pengiriman</label>
                                    <textarea
                                        rows={2}
                                        value={transferForm.data.notes}
                                        onChange={(e) => transferForm.setData('notes', e.target.value)}
                                        placeholder="Mis. Diantar pickup Pak Asep / surat jalan #..."
                                        className="w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setTransferOpen(false)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={transferForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                Simpan Transfer
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </ConstructionShell>
    );
}
