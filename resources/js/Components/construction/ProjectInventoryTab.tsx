import * as React from 'react';
import { useMemo, useState } from 'react';
import { useForm, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    ArrowUpDown,
    ArrowUpRight,
    Box,
    Building2,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    Download,
    Info,
    Layers,
    MapPin,
    Pencil,
    Search,
    ShoppingCart,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import {
    MaterialInventoryItem,
    ProjectMaterialExportModal,
    ProjectMaterialMovementRow,
} from '@/Components/construction/ProjectMaterialExportModal';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

export type { MaterialInventoryItem, ProjectMaterialMovementRow };

interface MasterMaterialOption {
    id: number;
    code: string;
    name: string;
    category: string;
    unit: string;
    default_price: number;
}

interface ProjectInventoryTabProps {
    projectId: number;
    projectCode: string;
    projectName: string;
    todayIso: string;
    materials?: MasterMaterialOption[];
    materialInventory: {
        items: MaterialInventoryItem[];
        total_spend: number;
        item_types_count: number;
        categories_count: number;
        total_volume: number;
        unpaid_material_debt: number;
        has_imported_recap?: boolean;
        movements?: ProjectMaterialMovementRow[];
        opname_count?: number;
        transfer_count?: number;
        last_opname_formatted?: string | null;
    };
    onBackToHub: () => void;
}

type SortField = 'name' | 'category' | 'last_purchase_date' | 'total_quantity' | 'current_qty' | 'avg_unit_price' | 'total_value';

const CATEGORY_BADGE_MAP: Array<{ match: string; cls: string }> = [
    { match: 'lainnya', cls: 'bg-rose-50 text-rose-600 border-rose-200/70' },
    { match: 'hardware', cls: 'bg-pink-50 text-pink-600 border-pink-200/70' },
    { match: 'tools', cls: 'bg-sky-50 text-sky-600 border-sky-200/70' },
    { match: 'plumbing', cls: 'bg-emerald-50 text-emerald-600 border-emerald-200/70' },
    { match: 'kayu', cls: 'bg-red-50 text-red-600 border-red-200/70' },
    { match: 'triplek', cls: 'bg-red-50 text-red-600 border-red-200/70' },
    { match: 'semen', cls: 'bg-amber-50 text-amber-700 border-amber-200/70' },
    { match: 'beton', cls: 'bg-amber-50 text-amber-700 border-amber-200/70' },
    { match: 'apd', cls: 'bg-fuchsia-50 text-fuchsia-600 border-fuchsia-200/70' },
    { match: 'safety', cls: 'bg-fuchsia-50 text-fuchsia-600 border-fuchsia-200/70' },
    { match: 'waterproof', cls: 'bg-violet-50 text-violet-600 border-violet-200/70' },
    { match: 'besi', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
    { match: 'baja', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
    { match: 'cat', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200/70' },
    { match: 'listrik', cls: 'bg-yellow-50 text-yellow-700 border-yellow-200/70' },
    { match: 'keramik', cls: 'bg-teal-50 text-teal-700 border-teal-200/70' },
    { match: 'bata', cls: 'bg-orange-50 text-orange-700 border-orange-200/70' },
    { match: 'material', cls: 'bg-teal-50 text-teal-700 border-teal-200/70' },
];

const FALLBACK_BADGE_STYLES = [
    'bg-amber-50 text-amber-700 border-amber-200/70',
    'bg-pink-50 text-pink-700 border-pink-200/70',
    'bg-sky-50 text-sky-700 border-sky-200/70',
    'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    'bg-rose-50 text-rose-700 border-rose-200/70',
    'bg-violet-50 text-violet-700 border-violet-200/70',
    'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    'bg-teal-50 text-teal-700 border-teal-200/70',
];

const FORM_LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-slate-700';
const FORM_CONTROL_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';
const FORM_SELECT_CLASS =
    'h-10 w-full cursor-pointer appearance-none rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] pr-9 pl-3.5 text-[12.5px] font-medium text-slate-800 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';
const FORM_DATE_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 shadow-none hover:border-slate-300/80 focus:border-blue-500 focus:bg-white';

function getCategoryStyle(category: string): string {
    const lower = category.toLowerCase();
    for (const entry of CATEGORY_BADGE_MAP) {
        if (lower.includes(entry.match)) {
            return entry.cls;
        }
    }
    let hash = 0;
    for (let i = 0; i < category.length; i++) {
        hash = (hash * 31 + category.charCodeAt(i)) % FALLBACK_BADGE_STYLES.length;
    }
    return FALLBACK_BADGE_STYLES[Math.abs(hash)];
}

function formatVolume(val: number): string {
    return Number(val).toLocaleString('id-ID', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
    });
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
    if (total <= 5) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    if (current > 3) pages.push('ellipsis');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) {
        pages.push(i);
    }
    if (current < total - 2) pages.push('ellipsis');
    pages.push(total);
    return pages;
}

export function ProjectInventoryTab({
    projectId,
    projectCode,
    projectName,
    todayIso,
    materials = [],
    materialInventory,
    onBackToHub,
}: ProjectInventoryTabProps) {
    const [activeTab, setActiveTab] = useState<'stock' | 'movements'>('stock');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [movementTypeFilter, setMovementTypeFilter] = useState<'all' | 'opname' | 'transfer'>('all');
    const [search, setSearch] = useState('');
    const [movementSearch, setMovementSearch] = useState('');
    const [sortField, setSortField] = useState<SortField>('total_value');
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);

    const [exportOpen, setExportOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<MaterialInventoryItem | null>(null);
    const [opnameOpen, setOpnameOpen] = useState(false);
    const [opnameFromRow, setOpnameFromRow] = useState<MaterialInventoryItem | null>(null);
    const [selectedOpnameKey, setSelectedOpnameKey] = useState('');
    const [transferItem, setTransferItem] = useState<MaterialInventoryItem | null>(null);

    const movements = materialInventory.movements ?? [];
    const opnameCount = materialInventory.opname_count ?? movements.filter((m) => m.movement_type === 'opname').length;

    const editForm = useForm({
        code: '',
        name: '',
        category: '',
        unit: '',
        quantity: 1,
        total_value: 0,
        purchase_date: '',
        material_id: null as number | null,
    });

    const opnameForm = useForm({
        material_id: '',
        material_name: '',
        category: 'Material',
        unit: 'pcs',
        movement_date: todayIso,
        system_qty: 0,
        actual_qty: 0,
        notes: '',
    });

    const transferForm = useForm({
        to_project_id: '',
        material_id: '',
        material_name: '',
        category: 'Material',
        unit: 'pcs',
        movement_date: todayIso,
        quantity: 1,
        notes: '',
    });

    const openOpnameModal = (it?: MaterialInventoryItem) => {
        opnameForm.clearErrors();
        if (it) {
            const sysQty = Math.max(0, Number(it.current_qty ?? it.total_quantity ?? 0));
            setOpnameFromRow(it);
            setSelectedOpnameKey(`stk:${it.key}`);
            opnameForm.setData({
                material_id: it.material_id ? String(it.material_id) : '',
                material_name: it.name,
                category: it.category || 'Material',
                unit: it.unit || 'pcs',
                movement_date: todayIso,
                system_qty: sysQty,
                actual_qty: sysQty,
                notes: '',
            });
        } else {
            setOpnameFromRow(null);
            setSelectedOpnameKey('');
            opnameForm.setData({
                material_id: '',
                material_name: '',
                category: 'Material',
                unit: 'pcs',
                movement_date: todayIso,
                system_qty: 0,
                actual_qty: 0,
                notes: '',
            });
        }
        setOpnameOpen(true);
    };

    const openTransferModal = (it: MaterialInventoryItem) => {
        transferForm.clearErrors();
        const avail = Math.max(0, Number(it.current_qty ?? it.total_quantity ?? 0));
        setTransferItem(it);
        transferForm.setData({
            to_project_id: '',
            material_id: it.material_id ? String(it.material_id) : '',
            material_name: it.name,
            category: it.category || 'Material',
            unit: it.unit || 'pcs',
            movement_date: todayIso,
            quantity: avail > 0 ? Math.min(avail, 1) : 1,
            notes: '',
        });
    };

    const submitTransfer = (e: React.FormEvent) => {
        e.preventDefault();
        transferForm.post(route('construction.projects.materials.transfer.store', projectId), {
            preserveScroll: true,
            onSuccess: () => {
                setTransferItem(null);
                setActiveTab('movements');
            },
        });
    };

    const opnameDelta = Number((Number(opnameForm.data.actual_qty || 0) - Number(opnameForm.data.system_qty || 0)).toFixed(2));

    const submitOpname = (e: React.FormEvent) => {
        e.preventDefault();
        opnameForm.post(route('construction.projects.materials.opname.store', projectId), {
            preserveScroll: true,
            onSuccess: () => {
                setOpnameOpen(false);
                setActiveTab('movements');
            },
        });
    };

    const handleDeleteMovement = (m: ProjectMaterialMovementRow) => {
        if (confirm(`Hapus mutasi ${m.ref_no} (${m.material_name})? Saldo stok akan kembali menyesuaikan otomatis.`)) {
            router.delete(route('construction.projects.materials.movements.destroy', [projectId, m.id]), {
                preserveScroll: true,
            });
        }
    };

    const openEditModal = (it: MaterialInventoryItem) => {
        editForm.clearErrors();
        editForm.setData({
            code: it.code || '',
            name: it.name || '',
            category: it.category || 'Lainnya',
            unit: it.unit || 'Pcs',
            quantity: it.total_quantity || 1,
            total_value: it.total_value || 0,
            purchase_date: it.last_purchase_date || '',
            material_id: it.material_id ?? null,
        });
        setEditingItem(it);
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingItem) return;

        if (editingItem.import_id) {
            editForm.put(route('construction.projects.materials.update', [projectId, editingItem.import_id]), {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingItem(null);
                },
            });
        } else {
            editForm.patch(route('construction.projects.materials.update-category', projectId), {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingItem(null);
                },
            });
        }
    };

    const computedAvgPrice =
        editForm.data.quantity > 0
            ? Math.round(editForm.data.total_value / editForm.data.quantity)
            : 0;

    const categories = useMemo(() => {
        const set = new Set<string>();
        materialInventory.items.forEach((it) => {
            if (it.category) {
                set.add(it.category);
            }
        });
        return Array.from(set).sort();
    }, [materialInventory.items]);

    const filteredItems = useMemo(() => {
        const q = search.trim().toLowerCase();
        const filtered = materialInventory.items.filter((it) => {
            if (categoryFilter !== 'all' && it.category !== categoryFilter) {
                return false;
            }
            if (q) {
                const hay = `${it.name} ${it.code} ${it.category} ${it.unit} ${it.last_purchase_date_formatted ?? ''}`.toLowerCase();
                if (!hay.includes(q)) {
                    return false;
                }
            }
            return true;
        });

        const sorted = [...filtered].sort((a, b) => {
            let cmp = 0;
            if (sortField === 'name') {
                cmp = a.name.localeCompare(b.name, 'id');
            } else if (sortField === 'category') {
                cmp = (a.category || '').localeCompare(b.category || '', 'id');
            } else if (sortField === 'last_purchase_date') {
                cmp = (a.last_purchase_date || '').localeCompare(b.last_purchase_date || '');
            } else if (sortField === 'total_quantity') {
                cmp = a.total_quantity - b.total_quantity;
            } else if (sortField === 'current_qty') {
                cmp = (a.current_qty ?? a.total_quantity) - (b.current_qty ?? b.total_quantity);
            } else if (sortField === 'avg_unit_price') {
                cmp = a.avg_unit_price - b.avg_unit_price;
            } else {
                cmp = a.total_value - b.total_value;
            }
            return sortDir === 'asc' ? cmp : -cmp;
        });

        return sorted;
    }, [materialInventory.items, categoryFilter, search, sortField, sortDir]);

    const filteredMovements = useMemo(() => {
        const mq = movementSearch.trim().toLowerCase();
        return movements.filter((m) => {
            if (movementTypeFilter !== 'all' && m.movement_type !== movementTypeFilter) {
                return false;
            }
            if (!mq) return true;
            const hay = `${m.ref_no} ${m.material_name} ${m.from_location_code} ${m.from_location_name} ${m.to_location_code} ${m.to_location_name} ${m.notes ?? ''} ${m.creator_name}`.toLowerCase();
            return hay.includes(mq);
        });
    }, [movements, movementTypeFilter, movementSearch]);

    const totalPages = Math.max(1, Math.ceil(filteredItems.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedItems = filteredItems.slice((currentPage - 1) * perPage, currentPage * perPage);
    const pageNumbers = buildPageNumbers(currentPage, totalPages);

    const toggleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortField(field);
            setSortDir(field === 'name' || field === 'category' ? 'asc' : 'desc');
        }
        setPage(1);
    };

    return (
        <div className="space-y-5">
            {/* Holsite Clean Top Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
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
                            Material Proyek &amp; Stok Opname
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                            Rekap material masuk, sisa stok aktual, dan pengecekan stok opname fisik proyek.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => openOpnameModal()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    + Stok Opname
                </button>
            </div>

            {/* 4 Gradient-Tinted Real-Time KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <ShoppingCart className="h-3.5 w-3.5" />
                            </span>
                            Total Belanja Material
                        </div>
                        <span className="rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(materialInventory.total_spend)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Akumulasi biaya material proyek</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Layers className="h-3.5 w-3.5" />
                            </span>
                            Jenis Material
                        </div>
                        <span className="rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Real-time
                        </span>
                    </div>
                    <p className="mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {materialInventory.item_types_count} Item
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {materialInventory.categories_count} Kategori terdaftar
                    </p>
                </div>

                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Sisa Hutang Material
                        </div>
                        <span className="rounded-full border border-amber-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(materialInventory.unpaid_material_debt)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Tagihan supplier belum lunas</p>
                </div>

                <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-500">
                                <ClipboardCheck className="h-3.5 w-3.5" />
                            </span>
                            Stok Opname &amp; Mutasi
                        </div>
                        <span className="rounded-full border border-rose-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {opnameCount} Opname
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                        {materialInventory.last_opname_formatted
                            ? `Terakhir ${materialInventory.last_opname_formatted}`
                            : 'Belum ada opname fisik'}
                    </p>
                </div>
            </div>

            {/* Soft Pill Tab Switcher */}
            <div>
                <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    <button
                        type="button"
                        onClick={() => setActiveTab('stock')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            activeTab === 'stock'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Rekap Material &amp; Stok ({materialInventory.items.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('movements')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            activeTab === 'movements'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Riwayat Opname &amp; Mutasi ({movements.length})
                    </button>
                </div>
            </div>

            {/* Main Card */}
            {activeTab === 'stock' ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                            <Box className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">
                            Daftar Inventaris Proyek
                        </h2>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {projectName}
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <select
                                value={categoryFilter}
                                onChange={(e) => {
                                    setCategoryFilter(e.target.value);
                                    setPage(1);
                                }}
                                aria-label="Filter kategori material"
                                className="h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            >
                                <option value="all">Semua Kategori</option>
                                {categories.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        </div>

                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => {
                                    setSearch(e.target.value);
                                    setPage(1);
                                }}
                                placeholder="Cari material..."
                                className="h-9 w-48 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => setExportOpen(true)}
                            disabled={filteredItems.length === 0}
                            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-45"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Ekspor
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('name')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Material / Item
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'name' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-4 py-3">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('category')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Kategori
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'category' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-4 py-3">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('last_purchase_date')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Tanggal Pembelian
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'last_purchase_date' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 text-right">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('total_quantity')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Total Volume
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'total_quantity' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 text-right">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('current_qty')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Stok Aktual
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'current_qty' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 text-right">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('avg_unit_price')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Harga Rata-Rata
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'avg_unit_price' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-4 py-3 text-right">
                                    <button
                                        type="button"
                                        onClick={() => toggleSort('total_value')}
                                        className="inline-flex items-center gap-1 uppercase transition hover:text-slate-800"
                                    >
                                        Total Nilai
                                        <ArrowUpDown className={cn('h-3 w-3', sortField === 'total_value' ? 'text-blue-600' : 'text-slate-300')} />
                                    </button>
                                </th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {pagedItems.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                                        {materialInventory.items.length === 0
                                            ? 'Material otomatis teragregasi di sini setiap kali Anda mencatat Pembelian Material.'
                                            : 'Tidak ada material yang sesuai dengan filter.'}
                                    </td>
                                </tr>
                            ) : (
                                pagedItems.map((it) => {
                                    const currentQty = it.current_qty ?? it.total_quantity;
                                    const opnameDeltaVal = it.opname_delta_qty ?? 0;
                                    const transferNet = Number(((it.transfer_in_qty ?? 0) - (it.transfer_out_qty ?? 0)).toFixed(2));
                                    return (
                                    <tr key={it.key} className="transition hover:bg-slate-50/60">
                                        <td className="px-5 py-3">
                                            <p className="font-semibold text-slate-900">{it.name}</p>
                                            <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">
                                                {it.code}
                                                {it.last_opname_formatted ? (
                                                    <span className="ml-1.5 font-sans font-medium text-emerald-600">
                                                        · Opname {it.last_opname_formatted}
                                                    </span>
                                                ) : null}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={cn(
                                                    'inline-flex rounded-[6px] border px-2 py-0.5 text-[10.5px] font-semibold',
                                                    getCategoryStyle(it.category || 'Lainnya'),
                                                )}
                                            >
                                                {it.category || 'Lainnya'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <p className="font-medium text-slate-700">
                                                {it.last_purchase_date_formatted || '—'}
                                            </p>
                                            {it.last_purchase_date_formatted && it.transactions_count > 1 && (
                                                <p className="mt-0.5 text-[10px] text-slate-400">
                                                    {it.transactions_count}x beli
                                                </p>
                                            )}
                                        </td>
                                        <td className="font-num px-4 py-3 text-right font-semibold whitespace-nowrap text-slate-700">
                                            {formatVolume(it.total_quantity)}{' '}
                                            <span className="text-[10px] font-medium text-slate-500 uppercase">
                                                {it.unit}
                                            </span>
                                        </td>
                                        <td className="font-num px-4 py-3 text-right whitespace-nowrap">
                                            <p className="font-bold text-slate-900">
                                                {formatVolume(currentQty)}{' '}
                                                <span className="text-[10px] font-medium text-slate-500 uppercase">
                                                    {it.unit}
                                                </span>
                                            </p>
                                            {opnameDeltaVal !== 0 && (
                                                <p
                                                    className={cn(
                                                        'mt-0.5 text-[10px] font-semibold',
                                                        opnameDeltaVal > 0 ? 'text-emerald-600' : 'text-rose-600',
                                                    )}
                                                >
                                                    Opname {opnameDeltaVal > 0 ? '+' : ''}
                                                    {formatVolume(opnameDeltaVal)}
                                                </p>
                                            )}
                                            {transferNet !== 0 && (
                                                <p
                                                    className={cn(
                                                        'mt-0.5 text-[10px] font-semibold',
                                                        transferNet > 0 ? 'text-blue-600' : 'text-amber-600',
                                                    )}
                                                >
                                                    Transfer {transferNet > 0 ? '+' : ''}
                                                    {formatVolume(transferNet)}
                                                </p>
                                            )}
                                        </td>
                                        <td className="font-num px-4 py-3 text-right font-semibold whitespace-nowrap text-slate-800">
                                            {formatRp(it.avg_unit_price)}
                                        </td>
                                        <td className="font-num px-4 py-3 text-right font-bold whitespace-nowrap text-slate-900">
                                            {formatRp(it.total_value)}
                                        </td>
                                        <td className="px-5 py-3 text-right whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openOpnameModal(it)}
                                                    className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                                                >
                                                    <ClipboardCheck className="h-3 w-3" />
                                                    Opname
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={currentQty <= 0}
                                                    onClick={() => openTransferModal(it)}
                                                    title="Tarik sisa material ke Gudang Kantor / Studio"
                                                    className="inline-flex h-7 items-center gap-1 rounded-[8px] border border-blue-200 bg-blue-50 px-2.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <ArrowUpRight className="h-3 w-3" />
                                                    Ke Kantor
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(it)}
                                                    title="Edit item material"
                                                    className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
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
                                className="h-8 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400"
                            >
                                <option value={10}>10</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        </div>
                        <span>
                            Menampilkan {pagedItems.length} dari {filteredItems.length} data
                        </span>
                    </div>

                    <div className="inline-flex items-center gap-1">
                        <button
                            type="button"
                            disabled={currentPage <= 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                            aria-label="Halaman sebelumnya"
                            className="flex h-7 w-7 items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        {pageNumbers.map((pn, idx) =>
                            pn === 'ellipsis' ? (
                                <span key={`e-${idx}`} className="px-1 text-slate-400">
                                    &hellip;
                                </span>
                            ) : (
                                <button
                                    key={pn}
                                    type="button"
                                    onClick={() => setPage(pn)}
                                    className={cn(
                                        'flex h-7 min-w-7 items-center justify-center rounded-[7px] border px-2 text-xs font-semibold transition',
                                        currentPage === pn
                                            ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                                    )}
                                >
                                    {pn}
                                </button>
                            ),
                        )}
                        <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                            aria-label="Halaman berikutnya"
                            className="flex h-7 w-7 items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                        >
                            <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                    </div>
                </div>
            </div>
            ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <ClipboardCheck className="h-4 w-4" />
                        </span>
                        <h2 className="text-sm font-bold text-slate-900">
                            Riwayat Stok Opname &amp; Mutasi
                        </h2>
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Tersinkron ke Kantor
                        </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <select
                                value={movementTypeFilter}
                                onChange={(e) => setMovementTypeFilter(e.target.value as 'all' | 'opname' | 'transfer')}
                                aria-label="Filter jenis mutasi"
                                className="h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            >
                                <option value="all">Semua Jenis</option>
                                <option value="opname">Stok Opname</option>
                                <option value="transfer">Transfer Stok</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        </div>

                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={movementSearch}
                                onChange={(e) => setMovementSearch(e.target.value)}
                                placeholder="Cari ref, material, catatan..."
                                className="h-9 w-52 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">Ref</th>
                                <th className="px-4 py-3">Tanggal</th>
                                <th className="px-4 py-3">Jenis</th>
                                <th className="px-4 py-3">Material</th>
                                <th className="px-4 py-3">Detail / Lokasi</th>
                                <th className="px-4 py-3 text-right">Sistem → Fisik</th>
                                <th className="px-4 py-3 text-right">Selisih / Qty</th>
                                <th className="px-4 py-3">Catatan</th>
                                <th className="px-4 py-3">Petugas</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredMovements.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-5 py-16 text-center">
                                        <ClipboardCheck className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                        <p className="text-sm font-bold text-slate-700">Belum Ada Riwayat Opname / Mutasi</p>
                                        <p className="mt-1 text-xs text-slate-400">
                                            Catat hasil hitung fisik material di gudang proyek secara berkala.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => openOpnameModal()}
                                            className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                                        >
                                            <ClipboardCheck className="h-3.5 w-3.5" />
                                            Catat Stok Opname
                                        </button>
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
                                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                                            {m.movement_date_formatted}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                            <span
                                                className={cn(
                                                    'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                    m.movement_type === 'opname'
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-blue-50 text-blue-700',
                                                )}
                                            >
                                                {m.movement_type === 'opname' ? 'Stok Opname' : 'Transfer'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                                            {m.material_name}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-700">
                                            {m.movement_type === 'opname' ? (
                                                <span>{m.to_location_code} · Cek Fisik</span>
                                            ) : (
                                                <span>
                                                    <strong>{m.from_location_code}</strong> →{' '}
                                                    <strong>{m.to_location_code}</strong>
                                                </span>
                                            )}
                                        </td>
                                        <td className="font-num px-4 py-3.5 text-right whitespace-nowrap text-slate-600">
                                            {m.movement_type === 'opname'
                                                ? `${formatVolume(m.system_qty)} → ${formatVolume(m.actual_qty)} ${m.unit}`
                                                : '—'}
                                        </td>
                                        <td className="font-num px-4 py-3.5 text-right whitespace-nowrap">
                                            <span
                                                className={cn(
                                                    'font-bold',
                                                    m.movement_type === 'transfer'
                                                        ? 'text-blue-700'
                                                        : m.qty_delta > 0
                                                          ? 'text-emerald-700'
                                                          : m.qty_delta < 0
                                                            ? 'text-rose-600'
                                                            : 'text-slate-500',
                                                )}
                                            >
                                                {m.movement_type === 'opname' && m.qty_delta > 0 ? '+' : ''}
                                                {formatVolume(m.qty_delta)} {m.unit}
                                            </span>
                                        </td>
                                        <td className="max-w-[200px] truncate px-4 py-3.5 text-slate-500">
                                            {m.notes || '-'}
                                        </td>
                                        <td className="px-4 py-3.5 whitespace-nowrap text-slate-600">
                                            {m.creator_name}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <button
                                                type="button"
                                                title="Hapus mutasi"
                                                onClick={() => handleDeleteMovement(m)}
                                                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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
            )}

            {/* Modal: Stok Opname (Cek Fisik) */}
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
                                        Input sisa material fisik di proyek. Otomatis tersinkron ke Perusahaan / Kantor.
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
                                        <label className={FORM_LABEL_CLASS}>Lokasi Proyek (Terkunci)</label>
                                        <div className="flex h-10 items-center gap-2 rounded-[8px] border border-blue-200/70 bg-blue-50/70 px-3 text-[12.5px] font-semibold text-blue-800">
                                            <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                                            <span className="truncate">
                                                {projectCode} · {projectName}
                                            </span>
                                        </div>
                                    </div>
                                    <div>
                                        <label className={FORM_LABEL_CLASS}>
                                            Tanggal Opname <span className="text-rose-500">*</span>
                                        </label>
                                        <ConstructionDatePicker
                                            required
                                            value={opnameForm.data.movement_date}
                                            onChange={(val) => opnameForm.setData('movement_date', val)}
                                            className={FORM_DATE_CLASS}
                                        />
                                    </div>
                                </div>

                                {opnameFromRow ? (
                                    <div className="flex items-start justify-between gap-3 rounded-[10px] border border-emerald-200/80 bg-emerald-50/55 px-3.5 py-3">
                                        <div className="min-w-0">
                                            <p className="text-[10.5px] font-semibold tracking-wider text-emerald-700 uppercase">
                                                Material yang Sedang Dicek
                                            </p>
                                            <p className="mt-0.5 text-[13px] font-bold text-slate-900">
                                                {opnameForm.data.material_name}
                                            </p>
                                            <p className="mt-0.5 text-[11px] text-slate-500">
                                                {opnameFromRow.code} · {opnameFromRow.category || 'Material'} · Satuan:{' '}
                                                <strong>{opnameForm.data.unit}</strong>
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setOpnameFromRow(null)}
                                            className="shrink-0 rounded-[7px] border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50"
                                        >
                                            Ganti item
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Pilih Material dari Stok / Katalog <span className="text-rose-500">*</span>
                                            </label>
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
                                                                category: 'Material',
                                                                unit: 'pcs',
                                                                system_qty: 0,
                                                                actual_qty: 0,
                                                            }));
                                                            return;
                                                        }
                                                        if (val.startsWith('stk:')) {
                                                            const found = materialInventory.items.find((s) => s.key === val.slice(4));
                                                            if (found) {
                                                                const sysQty = Math.max(0, Number(found.current_qty ?? found.total_quantity ?? 0));
                                                                opnameForm.setData((prev) => ({
                                                                    ...prev,
                                                                    material_id: found.material_id ? String(found.material_id) : '',
                                                                    material_name: found.name,
                                                                    category: found.category || 'Material',
                                                                    unit: found.unit || 'pcs',
                                                                    system_qty: sysQty,
                                                                    actual_qty: sysQty,
                                                                }));
                                                            }
                                                        } else if (val.startsWith('mst:')) {
                                                            const found = materials.find((m) => String(m.id) === val.slice(4));
                                                            if (found) {
                                                                opnameForm.setData((prev) => ({
                                                                    ...prev,
                                                                    material_id: String(found.id),
                                                                    material_name: found.name,
                                                                    category: found.category || 'Material',
                                                                    unit: found.unit || 'pcs',
                                                                    system_qty: 0,
                                                                    actual_qty: 0,
                                                                }));
                                                            }
                                                        }
                                                    }}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    <option value="">— Pilih material untuk dicek —</option>
                                                    {materialInventory.items.length > 0 && (
                                                        <optgroup label="Stok di Proyek Ini">
                                                            {materialInventory.items.map((s) => (
                                                                <option key={s.key} value={`stk:${s.key}`}>
                                                                    {s.name} (Sistem: {formatVolume(s.current_qty ?? s.total_quantity)} {s.unit})
                                                                </option>
                                                            ))}
                                                        </optgroup>
                                                    )}
                                                    {materials.length > 0 && (
                                                        <optgroup label="Katalog Master Material">
                                                            {materials.map((m) => (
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
                                                    <label className={FORM_LABEL_CLASS}>
                                                        Nama Material <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={opnameForm.data.material_name}
                                                        onChange={(e) => opnameForm.setData('material_name', e.target.value)}
                                                        placeholder="Mis. Semen Tiga Roda 50kg"
                                                        className={FORM_CONTROL_CLASS}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>
                                                        Satuan <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={opnameForm.data.unit}
                                                        onChange={(e) => opnameForm.setData('unit', e.target.value)}
                                                        placeholder="sak / pcs / m³"
                                                        className={FORM_CONTROL_CLASS}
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
                                        <label className={FORM_LABEL_CLASS}>Stok Tercatat di Sistem</label>
                                        <div className="flex h-10 flex-col justify-center rounded-[8px] border border-slate-200/80 bg-slate-100/80 px-3.5">
                                            <p className="font-num text-[14px] font-bold leading-none text-slate-900">
                                                {formatVolume(opnameForm.data.system_qty)}{' '}
                                                <span className="text-[11px] font-semibold text-slate-500">{opnameForm.data.unit}</span>
                                            </p>
                                        </div>
                                        <p className="mt-1 text-[10.5px] text-slate-400">Otomatis dari pembelian &amp; mutasi</p>
                                    </div>
                                    <div>
                                        <label className={FORM_LABEL_CLASS}>
                                            Sisa Fisik di Lokasi (Belum Terpakai) <span className="text-rose-500">*</span>
                                        </label>
                                        <input
                                            type="number"
                                            min={0}
                                            step="0.01"
                                            required
                                            value={opnameForm.data.actual_qty}
                                            onChange={(e) => opnameForm.setData('actual_qty', Number(e.target.value))}
                                            className={cn(FORM_CONTROL_CLASS, 'font-num font-bold')}
                                        />
                                        <p className="mt-1 text-[10.5px] text-slate-400">
                                            Hitung fisik barang yang masih tersisa di proyek saat ini.
                                        </p>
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
                                                  ? `+${formatVolume(opnameDelta)} ${opnameForm.data.unit}`
                                                  : `${formatVolume(Math.abs(opnameDelta))} ${opnameForm.data.unit}`}
                                        </span>
                                    </div>
                                    {opnameDelta !== 0 && (
                                        <p className="mt-0.5 text-[11px] opacity-80">
                                            Sisa stok di proyek menjadi{' '}
                                            <strong>{formatVolume(opnameForm.data.actual_qty)} {opnameForm.data.unit}</strong>.
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className={FORM_LABEL_CLASS}>Catatan / Alasan</label>
                                    <textarea
                                        rows={2}
                                        value={opnameForm.data.notes}
                                        onChange={(e) => opnameForm.setData('notes', e.target.value)}
                                        placeholder="Mis. Terpakai pengecoran lantai 2, rusak, atau sesuai fisik"
                                        className="w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 py-2 text-[12.5px] text-slate-800 placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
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

            {/* Modal: Tarik Sisa ke Gudang Kantor / Studio */}
            {transferItem && (() => {
                const availQty = Math.max(0, Number(transferItem.current_qty ?? transferItem.total_quantity ?? 0));
                const qtyVal = Math.max(0, Number(transferForm.data.quantity || 0));
                const remainAfter = Math.max(0, Number((availQty - qtyVal).toFixed(2)));
                return (
                    <div
                        onClick={() => setTransferItem(null)}
                        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                    >
                        <form
                            onSubmit={submitTransfer}
                            onClick={(e) => e.stopPropagation()}
                            className="flex max-h-[92vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                        >
                            <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                                <div className="flex items-center gap-3">
                                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                        <Building2 className="h-4.5 w-4.5" />
                                    </span>
                                    <div>
                                        <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                            Tarik Sisa ke Gudang Kantor
                                        </h2>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Pindahkan sisa material yang tidak terpakai menjadi stok studio/kantor.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setTransferItem(null)}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 hover:text-slate-800"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                                <div className="space-y-3.5 rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-[10px] border border-blue-200/70 bg-blue-50/55 p-3 text-[11.5px]">
                                        <div className="min-w-0">
                                            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">Dari Proyek</p>
                                            <p className="truncate font-bold text-slate-900">{projectCode} · {projectName}</p>
                                        </div>
                                        <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" />
                                        <div className="min-w-0 text-right">
                                            <p className="text-[10px] font-semibold tracking-wider text-blue-700 uppercase">Tujuan</p>
                                            <p className="truncate font-bold text-blue-900">Gudang Kantor / Studio</p>
                                        </div>
                                    </div>

                                    <div className="rounded-[10px] border border-slate-200/80 bg-slate-50/75 px-3.5 py-2.5">
                                        <p className="text-[12.5px] font-bold text-slate-900">{transferItem.name}</p>
                                        <p className="mt-0.5 text-[11px] text-slate-500">
                                            Sisa tersedia di proyek:{' '}
                                            <strong className="font-num text-slate-800">
                                                {formatVolume(availQty)} {transferItem.unit}
                                            </strong>
                                        </p>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Tanggal Penarikan <span className="text-rose-500">*</span>
                                            </label>
                                            <ConstructionDatePicker
                                                required
                                                value={transferForm.data.movement_date}
                                                onChange={(val) => transferForm.setData('movement_date', val)}
                                                className={FORM_DATE_CLASS}
                                            />
                                        </div>
                                        <div>
                                            <div className="mb-1.5 flex items-center justify-between gap-2">
                                                <label className="text-[12px] font-semibold text-slate-700">
                                                    Jumlah Sisa yang Ditarik <span className="text-rose-500">*</span>
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => transferForm.setData('quantity', availQty)}
                                                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                                                >
                                                    Tarik Semua
                                                </button>
                                            </div>
                                            <input
                                                type="number"
                                                min="0.01"
                                                max={availQty}
                                                step="0.01"
                                                required
                                                value={transferForm.data.quantity}
                                                onChange={(e) => transferForm.setData('quantity', Number(e.target.value))}
                                                className={cn(FORM_CONTROL_CLASS, 'font-num font-bold')}
                                            />
                                        </div>
                                    </div>

                                    <div className="rounded-[8px] border border-blue-200/70 bg-blue-50/50 px-3.5 py-2.5 text-[11.5px] font-medium text-blue-900">
                                        Sisa di proyek menjadi{' '}
                                        <strong className="font-num">{formatVolume(remainAfter)} {transferItem.unit}</strong>{' '}
                                        · Gudang Kantor{' '}
                                        <strong className="font-num text-emerald-700">+{formatVolume(qtyVal)} {transferItem.unit}</strong>
                                    </div>

                                    <div>
                                        <label className={FORM_LABEL_CLASS}>Catatan</label>
                                        <textarea
                                            rows={2}
                                            value={transferForm.data.notes}
                                            onChange={(e) => transferForm.setData('notes', e.target.value)}
                                            placeholder="Mis. Sisa proyek selesai, dikembalikan ke gudang studio"
                                            className="w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 py-2 text-[12.5px] text-slate-800 placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                                <button
                                    type="button"
                                    onClick={() => setTransferItem(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={transferForm.processing || qtyVal <= 0 || qtyVal > availQty}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    Tarik ke Gudang Kantor
                                </button>
                            </div>
                        </form>
                    </div>
                );
            })()}

            {/* Modal Edit Item Material */}
            {editingItem && (
                <div
                    onClick={() => setEditingItem(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3.5">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Pencil className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                        {editingItem.import_id ? 'Edit Item Material' : 'Edit Kategori Material'}
                                    </h3>
                                    <p className="text-[11.5px] text-slate-500">
                                        {editingItem.import_id
                                            ? 'Lengkapi tanggal pembelian atau rapikan data item rekap impor.'
                                            : 'Item terhubung langsung ke nota di Pembelian Material.'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingItem(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitEdit} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 overflow-y-auto px-6 pb-4">
                                <datalist id="material-category-suggestions">
                                    {categories.map((cat) => (
                                        <option key={cat} value={cat} />
                                    ))}
                                </datalist>

                                {editingItem.import_id ? (
                                    <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                        <div className="flex items-start gap-2 rounded-[8px] border border-blue-200/70 bg-blue-50/70 px-3 py-2 text-[11px] leading-relaxed text-blue-800">
                                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                                            <span>
                                                Perubahan pada item rekap impor memperbarui daftar material proyek tanpa mengubah saldo kas atau nota pembelian.
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Kode Material</label>
                                                <input
                                                    type="text"
                                                    value={editForm.data.code}
                                                    onChange={(e) => editForm.setData('code', e.target.value)}
                                                    placeholder="ITM-001"
                                                    className={cn(FORM_CONTROL_CLASS, 'font-mono')}
                                                />
                                            </div>
                                            <div className="sm:col-span-2">
                                                <label className={FORM_LABEL_CLASS}>
                                                    Nama Material <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={editForm.data.name}
                                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                                    className={FORM_CONTROL_CLASS}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>
                                                    Kategori <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    list="material-category-suggestions"
                                                    value={editForm.data.category}
                                                    onChange={(e) => editForm.setData('category', e.target.value)}
                                                    placeholder="Pilih atau ketik kategori..."
                                                    className={FORM_CONTROL_CLASS}
                                                />
                                            </div>
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Tanggal Pembelian</label>
                                                <ConstructionDatePicker
                                                    value={editForm.data.purchase_date}
                                                    onChange={(val) => editForm.setData('purchase_date', val)}
                                                    placeholder="Pilih tanggal..."
                                                    className={FORM_DATE_CLASS}
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>
                                                    Total Volume <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0.01"
                                                    required
                                                    value={editForm.data.quantity}
                                                    onChange={(e) =>
                                                        editForm.setData('quantity', Number(e.target.value) || 0)
                                                    }
                                                    className={cn(FORM_CONTROL_CLASS, 'font-num')}
                                                />
                                            </div>
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>
                                                    Satuan <span className="text-rose-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={editForm.data.unit}
                                                    onChange={(e) => editForm.setData('unit', e.target.value)}
                                                    className={FORM_CONTROL_CLASS}
                                                />
                                            </div>
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>
                                                    Total Nilai <span className="text-rose-500">*</span>
                                                </label>
                                                <RupiahInput
                                                    min={0}
                                                    required
                                                    value={editForm.data.total_value}
                                                    onValueChange={(val) => editForm.setData('total_value', val)}
                                                    className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                                />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between rounded-[8px] border border-slate-200/70 bg-[#F8FAFC] px-3.5 py-2.5 text-[11.5px]">
                                            <span className="text-slate-500">Harga Rata-Rata (otomatis)</span>
                                            <strong className="font-num text-slate-900">
                                                {formatRp(computedAvgPrice)} / {editForm.data.unit || 'unit'}
                                            </strong>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                        <div className="flex items-start gap-2 rounded-[8px] border border-amber-200/75 bg-amber-50/70 px-3 py-2.5 text-[11px] leading-relaxed text-amber-900">
                                            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                                            <span>
                                                Volume, nominal, dan tanggal item ini terhubung langsung ke nota di menu <strong>Pembelian Material</strong> agar laporan keuangan tetap sinkron. Anda tetap dapat merapikan kategorinya di sini.
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-slate-200/70 bg-[#F8FAFC] p-3.5 text-[11.5px]">
                                            <div className="col-span-2">
                                                <p className="text-[10.5px] font-semibold text-slate-400">Nama Material</p>
                                                <p className="mt-0.5 font-semibold text-slate-900">{editingItem.name}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10.5px] font-semibold text-slate-400">Volume</p>
                                                <p className="font-num mt-0.5 font-semibold text-slate-800">
                                                    {formatVolume(editingItem.total_quantity)} {editingItem.unit}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[10.5px] font-semibold text-slate-400">Total Nilai</p>
                                                <p className="font-num mt-0.5 font-semibold text-slate-900">
                                                    {formatRp(editingItem.total_value)}
                                                </p>
                                            </div>
                                            <div className="col-span-2">
                                                <p className="text-[10.5px] font-semibold text-slate-400">Tanggal Pembelian</p>
                                                <p className="mt-0.5 font-medium text-slate-700">
                                                    {editingItem.last_purchase_date_formatted || '—'}
                                                </p>
                                            </div>
                                        </div>

                                        <div>
                                            <label className={FORM_LABEL_CLASS}>
                                                Kategori <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                list="material-category-suggestions"
                                                value={editForm.data.category}
                                                onChange={(e) => editForm.setData('category', e.target.value)}
                                                placeholder="Pilih atau ketik kategori..."
                                                className={FORM_CONTROL_CLASS}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="mx-6 mb-5 flex items-center justify-end gap-2 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <button
                                    type="button"
                                    onClick={() => setEditingItem(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-50"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    Simpan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Ekspor & Pratinjau Rekap Material */}
            <ProjectMaterialExportModal
                open={exportOpen}
                projectId={projectId}
                projectCode={projectCode}
                projectName={projectName}
                items={filteredItems}
                categoryFilter={categoryFilter}
                search={search}
                onClose={() => setExportOpen(false)}
            />
        </div>
    );
}
