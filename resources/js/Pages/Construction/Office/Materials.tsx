import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowLeft,
    Boxes,
    Database,
    Package,
    Search,
    ShoppingBasket,
    Store,
    Wallet,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface Props extends PageProps {
    summary: {
        office_spend_total: number;
        office_item_types: number;
        project_spend_total: number;
        master_materials_count: number;
    };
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

export default function OfficeMaterials({
    summary,
    officeStock,
    officeReceipts,
    masterMaterials,
}: Props) {
    const [tab, setTab] = useState<'stock' | 'receipts' | 'master'>('stock');
    const [searchQuery, setSearchQuery] = useState('');

    const q = searchQuery.trim().toLowerCase();

    const filteredStock = useMemo(() => {
        if (!q) return officeStock;
        return officeStock.filter(
            (s) =>
                s.material_name.toLowerCase().includes(q) ||
                s.material_code.toLowerCase().includes(q) ||
                s.category.toLowerCase().includes(q),
        );
    }, [officeStock, q]);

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

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari material, kode, kategori, atau supplier..."
        >
            <Head title="Stok Material — Perusahaan / Kantor" />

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
                                Stok Material
                            </h1>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                                Material Gudang Kantor &amp; penerimaan barang tanpa alokasi proyek.
                            </p>
                        </div>
                    </div>

                    <Link
                        href={route('construction.purchases.index')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                    >
                        <ShoppingBasket className="h-3.5 w-3.5" />
                        Input Pembelian
                    </Link>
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
                        <p className="mt-0.5 text-[11px] text-slate-400">Pembelian tanpa proyek</p>
                    </div>

                    <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Package className="h-3.5 w-3.5" />
                            </span>
                            Jenis Item Kantor
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.office_item_types}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">SKU tercatat di kantor</p>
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
                        <p className="mt-0.5 text-[11px] text-slate-400">Teralokasi ke proyek</p>
                    </div>

                    <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Database className="h-3.5 w-3.5" />
                            </span>
                            Master Katalog Material
                        </div>
                        <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                            {summary.master_materials_count}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">Item siap dipakai di POS</p>
                    </div>
                </div>

                {/* Soft Pill Tab Switcher */}
                <div>
                    <div className="inline-flex items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                        <button
                            type="button"
                            onClick={() => setTab('stock')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'stock'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Rekap Stok ({officeStock.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('receipts')}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                tab === 'receipts'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Nota Kantor ({officeReceipts.length})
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
                            Katalog ({masterMaterials.length})
                        </button>
                    </div>
                </div>

                {/* Table Card */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <Boxes className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'stock'
                                    ? 'Rekap Stok Gudang Kantor'
                                    : tab === 'receipts'
                                      ? 'Nota Pembelian Kantor'
                                      : 'Katalog Master Material'}
                            </h2>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari material, kode, supplier..."
                                className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>

                    {tab === 'stock' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Material</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3 text-right">Volume Masuk</th>
                                        <th className="px-4 py-3 text-right">Harga Rata-rata</th>
                                        <th className="px-4 py-3 text-right">Total Nilai</th>
                                        <th className="px-5 py-3">Pembelian Terakhir</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStock.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center">
                                                <Boxes className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Stok Gudang Kantor Kosong</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Belum ada penerimaan material tanpa alokasi proyek.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredStock.map((item, idx) => (
                                            <tr key={`${item.material_name}-${idx}`} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <p className="font-semibold text-slate-900">{item.material_name}</p>
                                                    <p className="font-mono text-[10.5px] text-slate-400">{item.material_code}</p>
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-600">{item.category}</td>
                                                <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-800">
                                                    {item.total_qty} {item.unit}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right text-slate-600">
                                                    {formatRp(item.avg_unit_price)}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right font-bold text-violet-700">
                                                    {formatRp(item.total_spend)}
                                                </td>
                                                <td className="px-5 py-3.5 text-slate-600">{item.last_purchase_formatted}</td>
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
                                        <th className="px-4 py-3">No Nota</th>
                                        <th className="px-4 py-3 text-center">Item</th>
                                        <th className="px-4 py-3">Metode</th>
                                        <th className="px-5 py-3 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredReceipts.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <Store className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Nota Kantor</p>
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
                                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                                    {r.purchase_date_formatted}
                                                </td>
                                                <td className="px-4 py-3.5 font-semibold text-slate-900">{r.supplier_name}</td>
                                                <td className="px-4 py-3.5 text-slate-600">{r.invoice_number}</td>
                                                <td className="px-4 py-3.5 text-center font-semibold text-slate-700">
                                                    {r.items_count}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            r.payment_type === 'credit'
                                                                ? 'bg-amber-50 text-amber-700'
                                                                : 'bg-emerald-50 text-emerald-700',
                                                        )}
                                                    >
                                                        {r.payment_type === 'credit' ? 'Kredit' : 'Tunai'}
                                                    </span>
                                                </td>
                                                <td className="font-num px-5 py-3.5 text-right font-bold text-slate-900">
                                                    {formatRp(r.total_amount)}
                                                </td>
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
                                        <th className="px-5 py-3 text-right">Harga Standar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredMaster.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-16 text-center">
                                                <Database className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Master Material</p>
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
                                                <td className="font-num px-5 py-3.5 text-right font-semibold text-slate-900">
                                                    {formatRp(m.default_price)}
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
        </ConstructionShell>
    );
}
