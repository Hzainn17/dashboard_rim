import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ShoppingBasket, Store } from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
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
            headerActions={
                <Link
                    href={route('construction.purchases.index')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                >
                    <ShoppingBasket className="h-3.5 w-3.5" />
                    Input Pembelian
                </Link>
            }
        >
            <Head title="Stok Material — Perusahaan / Kantor" />

            <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <Link
                            href={route('construction.office.index')}
                            className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 shadow-2xs transition hover:border-slate-300 hover:text-slate-900"
                        >
                            <ArrowLeft className="h-3 w-3" />
                            Perusahaan / Kantor
                        </Link>
                        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-violet-600 text-white">
                                <Store className="h-4 w-4" />
                            </span>
                            Stok Material (Gudang Kantor)
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Material Gudang Kantor &amp; penerimaan barang kiriman nota tanpa alokasi proyek.
                        </p>
                    </div>

                    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                        <button
                            type="button"
                            onClick={() => setTab('stock')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'stock' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Rekap Stok ({officeStock.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('receipts')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'receipts' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Nota Kantor ({officeReceipts.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('master')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'master' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Katalog ({masterMaterials.length})
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-violet-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Belanja Gudang Kantor</p>
                        <p className="font-num mt-1 text-xl font-bold text-violet-700">
                            {formatCompactRp(summary.office_spend_total)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Jenis Item Kantor</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">{summary.office_item_types}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Belanja Langsung Proyek</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {formatCompactRp(summary.project_spend_total)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Master Katalog Material</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">{summary.master_materials_count}</p>
                    </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {tab === 'stock' && (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Material</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3 text-right">Volume Masuk</th>
                                        <th className="px-4 py-3 text-right">Harga Rata-rata</th>
                                        <th className="px-4 py-3 text-right">Total Nilai</th>
                                        <th className="px-4 py-3">Pembelian Terakhir</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredStock.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada penerimaan material tanpa proyek (Gudang Kantor).
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredStock.map((item, idx) => (
                                            <tr key={`${item.material_name}-${idx}`} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3">
                                                    <p className="font-semibold text-slate-900">{item.material_name}</p>
                                                    <p className="font-mono text-[10.5px] text-slate-400">{item.material_code}</p>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{item.category}</td>
                                                <td className="font-num px-4 py-3 text-right font-semibold text-slate-800">
                                                    {item.total_qty} {item.unit}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">
                                                    {formatRp(item.avg_unit_price)}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-violet-700">
                                                    {formatRp(item.total_spend)}
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{item.last_purchase_formatted}</td>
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
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Supplier</th>
                                        <th className="px-4 py-3">No Nota</th>
                                        <th className="px-4 py-3 text-center">Item</th>
                                        <th className="px-4 py-3">Metode</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredReceipts.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada nota pembelian tanpa proyek.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredReceipts.map((r) => (
                                            <tr key={r.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">{r.ref_no}</td>
                                                <td className="px-4 py-3 text-slate-600">{r.purchase_date_formatted}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{r.supplier_name}</td>
                                                <td className="px-4 py-3 text-slate-600">{r.invoice_number}</td>
                                                <td className="px-4 py-3 text-center text-slate-700">{r.items_count}</td>
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold',
                                                            r.payment_type === 'credit'
                                                                ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                                                                : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
                                                        )}
                                                    >
                                                        {r.payment_type === 'credit' ? 'Kredit' : 'Tunai'}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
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
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">Nama Material</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3">Satuan</th>
                                        <th className="px-4 py-3 text-right">Harga Standar</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredMaster.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada data master material.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredMaster.map((m) => (
                                            <tr key={m.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">{m.code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                                                <td className="px-4 py-3 text-slate-600">{m.category}</td>
                                                <td className="px-4 py-3 text-slate-600">{m.unit}</td>
                                                <td className="font-num px-4 py-3 text-right font-semibold text-slate-900">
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
