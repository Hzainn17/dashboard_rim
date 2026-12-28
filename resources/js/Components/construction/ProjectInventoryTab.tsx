import * as React from 'react';
import { useMemo, useState } from 'react';
import {
    ArrowLeft,
    Box,
    Download,
    Layers,
    PackageCheck,
    Search,
    ShoppingCart,
    Wallet,
} from 'lucide-react';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';

interface MaterialInventoryItem {
    key: string;
    code: string;
    name: string;
    category: string;
    unit: string;
    total_quantity: number;
    avg_unit_price: number;
    total_value: number;
    transactions_count: number;
}

interface ProjectInventoryTabProps {
    projectCode: string;
    projectName: string;
    materialInventory: {
        items: MaterialInventoryItem[];
        total_spend: number;
        item_types_count: number;
        categories_count: number;
        total_volume: number;
        unpaid_material_debt: number;
    };
    onBackToHub: () => void;
}

const CATEGORY_BADGE_STYLES = [
    'bg-amber-50 text-amber-700 border-amber-200/70',
    'bg-pink-50 text-pink-700 border-pink-200/70',
    'bg-sky-50 text-sky-700 border-sky-200/70',
    'bg-emerald-50 text-emerald-700 border-emerald-200/70',
    'bg-rose-50 text-rose-700 border-rose-200/70',
    'bg-violet-50 text-violet-700 border-violet-200/70',
    'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    'bg-teal-50 text-teal-700 border-teal-200/70',
];

function getCategoryStyle(category: string): string {
    let hash = 0;
    for (let i = 0; i < category.length; i++) {
        hash = (hash * 31 + category.charCodeAt(i)) % CATEGORY_BADGE_STYLES.length;
    }
    return CATEGORY_BADGE_STYLES[Math.abs(hash)];
}

export function ProjectInventoryTab({
    projectCode,
    projectName,
    materialInventory,
    onBackToHub,
}: ProjectInventoryTabProps) {
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [search, setSearch] = useState('');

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
        return materialInventory.items.filter((it) => {
            if (categoryFilter !== 'all' && it.category !== categoryFilter) {
                return false;
            }
            if (q) {
                const hay = `${it.name} ${it.code} ${it.category} ${it.unit}`.toLowerCase();
                if (!hay.includes(q)) {
                    return false;
                }
            }
            return true;
        });
    }, [materialInventory.items, categoryFilter, search]);

    const handleExportCsv = () => {
        const headers = ['Kode', 'Material / Item', 'Kategori', 'Total Volume', 'Satuan', 'Harga Rata-Rata', 'Total Nilai'];
        const rows = filteredItems.map((it) => [
            it.code,
            it.name,
            it.category,
            String(it.total_quantity),
            it.unit,
            String(it.avg_unit_price),
            String(it.total_value),
        ]);
        const escapeCell = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
        const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Material-Proyek-${projectCode}.csv`;
        link.click();
        URL.revokeObjectURL(url);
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
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Material Proyek
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Rekap material dari pembelian proyek.
                    </p>
                </div>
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
                                <PackageCheck className="h-3.5 w-3.5" />
                            </span>
                            Total Item Masuk
                        </div>
                        <span className="rounded-full border border-rose-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {materialInventory.total_volume.toLocaleString('id-ID')}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Total volume semua material</p>
                </div>
            </div>

            {/* Daftar Inventaris Proyek Card */}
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
                        <select
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            aria-label="Filter kategori material"
                            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                        >
                            <option value="all">Semua Kategori</option>
                            {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari material..."
                                className="h-9 w-52 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleExportCsv}
                            disabled={filteredItems.length === 0}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-45"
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
                                <th className="px-5 py-3">Material / Item</th>
                                <th className="px-4 py-3">Kategori</th>
                                <th className="px-4 py-3 text-right">Total Volume</th>
                                <th className="px-4 py-3 text-right">Harga Rata-Rata</th>
                                <th className="px-5 py-3 text-right">Total Nilai</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-5 py-12 text-center text-slate-400">
                                        {materialInventory.items.length === 0
                                            ? 'Material otomatis teragregasi di sini setiap kali Anda mencatat Pembelian Material.'
                                            : 'Tidak ada material yang sesuai dengan filter.'}
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.map((it) => (
                                    <tr key={it.key} className="transition hover:bg-slate-50/60">
                                        <td className="px-5 py-3">
                                            <p className="font-semibold text-slate-900">{it.name}</p>
                                            <p className="mt-0.5 font-mono text-[10.5px] text-slate-400">
                                                {it.code}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span
                                                className={cn(
                                                    'inline-flex rounded-md border px-2 py-0.5 text-[10.5px] font-semibold',
                                                    getCategoryStyle(it.category || 'Lainnya'),
                                                )}
                                            >
                                                {it.category || 'Lainnya'}
                                            </span>
                                        </td>
                                        <td className="font-num px-4 py-3 text-right font-semibold text-slate-800">
                                            {it.total_quantity.toLocaleString('id-ID')}{' '}
                                            <span className="text-[10.5px] font-medium text-slate-500 uppercase">
                                                {it.unit}
                                            </span>
                                        </td>
                                        <td className="font-num px-4 py-3 text-right font-semibold text-slate-800">
                                            {formatRp(it.avg_unit_price)}
                                        </td>
                                        <td className="font-num px-5 py-3 text-right font-bold text-slate-900">
                                            {formatRp(it.total_value)}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
