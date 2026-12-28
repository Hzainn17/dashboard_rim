import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Clock,
    Plus,
    Search,
    Trash2,
    TrendingUp,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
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
    const [returnTarget, setReturnTarget] = useState<EquipmentRentalRow | null>(null);

    const createForm = useForm({
        equipment_id: '',
        equipment_name: '',
        supplier_id: '',
        vendor_name: '',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        rental_unit: 'day',
        quantity: 1,
        duration: 7,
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

    const estimatedTotal = Math.round(
        Number(createForm.data.quantity || 0) *
            Number(createForm.data.duration || 0) *
            Number(createForm.data.unit_rate || 0),
    );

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
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                            <Clock className="h-3.5 w-3.5" />
                        </span>
                        Jadwal Pengembalian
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
                    onClick={() => setCreateOpen(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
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
                        <select
                            value={vendorFilter}
                            onChange={(e) => setVendorFilter(e.target.value)}
                            aria-label="Filter vendor rental"
                            className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                        >
                            <option value="all">Semua Vendor</option>
                            {vendors.map((v) => (
                                <option key={v} value={v}>
                                    {v}
                                </option>
                            ))}
                        </select>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari alat, vendor..."
                                className="h-9 w-48 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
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
                                                <p>{r.start_date_formatted} — {r.end_date_formatted}</p>
                                                {r.returned_at_formatted && (
                                                    <p className="text-[10.5px] text-emerald-700">Kembali: {r.returned_at_formatted}</p>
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
                                                    {r.status === 'active' && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setReturnTarget(r);
                                                                returnForm.setData({ returned_at: todayIso, notes: '' });
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-semibold text-white hover:bg-emerald-700"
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
                                                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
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

            {/* MODAL: TAMBAH SEWA ALAT */}
            {createOpen && (
                <div onClick={() => setCreateOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Catat Sewa Alat Baru</h3>
                            <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                createForm.post(route('construction.projects.equipment.store', projectId), {
                                    preserveScroll: true,
                                    forceFormData: true,
                                    onSuccess: () => setCreateOpen(false),
                                });
                            }}
                            className="space-y-3.5 p-6"
                        >
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Alat *</label>
                                    <input
                                        type="text"
                                        required
                                        list="master-equipment-list"
                                        value={createForm.data.equipment_name}
                                        onChange={(e) => {
                                            const name = e.target.value;
                                            const found = masterEquipments.find((m) => m.name === name);
                                            createForm.setData((prev) => ({
                                                ...prev,
                                                equipment_name: name,
                                                equipment_id: found ? String(found.id) : '',
                                                unit_rate: found && prev.unit_rate === 0 ? found.default_daily_rate : prev.unit_rate,
                                            }));
                                        }}
                                        placeholder="Pilih / ketik nama alat..."
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                    <datalist id="master-equipment-list">
                                        {masterEquipments.map((m) => <option key={m.id} value={m.name} />)}
                                    </datalist>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Vendor Rental *</label>
                                    <input
                                        type="text"
                                        required
                                        list="equipment-vendors"
                                        value={createForm.data.vendor_name}
                                        onChange={(e) => {
                                            const name = e.target.value;
                                            const found = suppliers.find((s) => s.name === name);
                                            createForm.setData((prev) => ({
                                                ...prev,
                                                vendor_name: name,
                                                supplier_id: found ? String(found.id) : '',
                                            }));
                                        }}
                                        placeholder="Nama vendor rental..."
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                    <datalist id="equipment-vendors">
                                        {suppliers.map((s) => <option key={s.id} value={s.name} />)}
                                    </datalist>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Satuan</label>
                                    <select value={createForm.data.rental_unit} onChange={(e) => createForm.setData('rental_unit', e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2 text-xs">
                                        {Object.entries(RENTAL_UNIT_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Qty</label>
                                    <input type="number" min={0.5} step="0.5" required value={createForm.data.quantity} onChange={(e) => createForm.setData('quantity', Number(e.target.value || 1))} className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Durasi</label>
                                    <input type="number" min={0.5} step="0.5" required value={createForm.data.duration} onChange={(e) => createForm.setData('duration', Number(e.target.value || 1))} className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif</label>
                                    <RupiahInput min={0} required value={createForm.data.unit_rate} onValueChange={(val) => createForm.setData('unit_rate', val)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold" />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Mulai Sewa</label>
                                    <ConstructionDatePicker required value={createForm.data.start_date} onChange={(val) => createForm.setData('start_date', val)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs" />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Rencana Kembali</label>
                                    <ConstructionDatePicker required value={createForm.data.end_date} onChange={(val) => createForm.setData('end_date', val)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs" />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Pembayaran</label>
                                    <select value={createForm.data.payment_type} onChange={(e) => createForm.setData('payment_type', e.target.value as 'cash' | 'credit')} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs">
                                        <option value="cash">Lunas / Kas Keluar</option>
                                        <option value="credit">Tempo / Masuk Hutang</option>
                                    </select>
                                </div>
                                {createForm.data.payment_type === 'cash' ? (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Rekening / Kas</label>
                                        <select required value={createForm.data.account_id} onChange={(e) => createForm.setData('account_id', e.target.value)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs">
                                            {accounts.map((acc) => <option key={acc.id} value={acc.id}>{acc.code} · {acc.name}</option>)}
                                        </select>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Jatuh Tempo</label>
                                        <ConstructionDatePicker value={createForm.data.due_date} onChange={(val) => createForm.setData('due_date', val)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs" />
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-between rounded-xl bg-[#0F1D36] px-4 py-3 text-white">
                                <span className="text-xs text-slate-300">Estimasi Total Sewa</span>
                                <span className="font-num text-sm font-bold text-amber-300">{formatRp(estimatedTotal)}</span>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border px-4 py-2 text-xs">Batal</button>
                                <button type="submit" disabled={createForm.processing} className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white">Simpan Sewa</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: TANDAI KEMBALI */}
            {returnTarget && (
                <div onClick={() => setReturnTarget(null)} className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Pengembalian — {returnTarget.equipment_name}</h3>
                            <button type="button" onClick={() => setReturnTarget(null)} className="text-slate-400"><X className="h-4 w-4" /></button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                returnForm.patch(route('construction.projects.equipment.return', [projectId, returnTarget.id]), {
                                    preserveScroll: true,
                                    onSuccess: () => setReturnTarget(null),
                                });
                            }}
                            className="space-y-3 p-6"
                        >
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Tanggal Pengembalian</label>
                                <ConstructionDatePicker required value={returnForm.data.returned_at} onChange={(val) => returnForm.setData('returned_at', val)} className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Catatan Kondisi</label>
                                <input type="text" value={returnForm.data.notes} onChange={(e) => returnForm.setData('notes', e.target.value)} placeholder="Kondisi baik / lengkap" className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
                            </div>
                            <div className="flex justify-end gap-2 pt-2">
                                <button type="button" onClick={() => setReturnTarget(null)} className="rounded-xl border px-4 py-2 text-xs">Batal</button>
                                <button type="submit" className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white">Tandai Kembali</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
