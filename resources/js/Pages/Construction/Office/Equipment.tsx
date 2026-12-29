import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Database,
    Search,
    Wallet,
    Wrench,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatRp } from '@/lib/construction';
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
    rental_unit_label: string;
    total_cost: number;
    start_date_formatted: string;
    end_date_formatted: string;
    is_overdue: boolean;
    status: string;
    status_label: string;
}

interface Props extends PageProps {
    summary: {
        master_count: number;
        owned_count: number;
        active_rentals_count: number;
        overdue_rentals_count: number;
        active_total_cost: number;
    };
    equipments: EquipmentItem[];
    rentals: RentalItem[];
}

export default function OfficeEquipment({ summary, equipments, rentals }: Props) {
    const [tab, setTab] = useState<'rentals' | 'master'>('rentals');
    const [searchQuery, setSearchQuery] = useState('');

    const q = searchQuery.trim().toLowerCase();

    const filteredRentals = useMemo(() => {
        if (!q) return rentals;
        return rentals.filter(
            (r) =>
                r.equipment_name.toLowerCase().includes(q) ||
                r.vendor_name.toLowerCase().includes(q) ||
                r.project_code.toLowerCase().includes(q) ||
                r.project_name.toLowerCase().includes(q) ||
                r.ref_no.toLowerCase().includes(q),
        );
    }, [rentals, q]);

    const filteredEquipments = useMemo(() => {
        if (!q) return equipments;
        return equipments.filter(
            (eq) =>
                eq.code.toLowerCase().includes(q) ||
                eq.name.toLowerCase().includes(q) ||
                eq.category.toLowerCase().includes(q),
        );
    }, [equipments, q]);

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

                    <Link
                        href={route('construction.master-data.index')}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                    >
                        <Database className="h-3.5 w-3.5" />
                        Kelola Master Alat
                    </Link>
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
                            {summary.active_rentals_count}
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
                            {summary.overdue_rentals_count}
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
                            {formatRp(summary.active_total_cost)}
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
                            Log Sewa &amp; Penempatan ({rentals.length})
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
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <Wrench className="h-4 w-4" />
                            </span>
                            <h2 className="text-[14px] font-bold text-slate-900">
                                {tab === 'rentals' ? 'Log Sewa & Penempatan Alat' : 'Daftar Master Alat'}
                            </h2>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari alat, vendor, proyek..."
                                className="h-9 w-56 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                            />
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
                                        <th className="px-5 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRentals.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-16 text-center">
                                                <Wrench className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Log Sewa Alat</p>
                                                <p className="mt-1 text-xs text-slate-400">
                                                    Data sewa dan penempatan alat lintas proyek akan tampil di sini.
                                                </p>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredRentals.map((r) => (
                                            <tr key={r.id} className="transition hover:bg-slate-50/60">
                                                <td className="px-5 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {r.ref_no}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{r.equipment_name}</p>
                                                    <p className="text-[11px] text-slate-400">
                                                        {r.quantity} × {r.duration} {r.rental_unit_label}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3.5 text-slate-600">{r.vendor_name}</td>
                                                <td className="px-4 py-3.5">
                                                    <Link
                                                        href={route('construction.projects.show', r.project_id)}
                                                        className="group inline-flex flex-wrap items-center gap-1.5"
                                                    >
                                                        <span className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-slate-600">
                                                            {r.project_code}
                                                        </span>
                                                        <span className="font-semibold text-slate-800 group-hover:text-blue-600 group-hover:underline">
                                                            {r.project_name}
                                                        </span>
                                                    </Link>
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                                                    {r.start_date_formatted} – {r.end_date_formatted}
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                                    {formatRp(r.total_cost)}
                                                </td>
                                                <td className="px-5 py-3.5">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            r.is_overdue
                                                                ? 'bg-rose-50 text-rose-700'
                                                                : r.status === 'returned'
                                                                  ? 'bg-emerald-50 text-emerald-700'
                                                                  : 'bg-sky-50 text-sky-700',
                                                        )}
                                                    >
                                                        {r.is_overdue ? 'Telat Kembali' : r.status_label}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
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
                                        <th className="px-4 py-3 text-right">Tarif Harian</th>
                                        <th className="px-5 py-3 text-center">Riwayat Sewa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredEquipments.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-5 py-16 text-center">
                                                <Database className="mx-auto mb-2.5 h-9 w-9 text-slate-200" />
                                                <p className="text-sm font-bold text-slate-700">Belum Ada Master Alat</p>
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
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            eq.ownership_type === 'owned'
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-sky-50 text-sky-700',
                                                        )}
                                                    >
                                                        {eq.ownership_label}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right font-semibold text-slate-800">
                                                    {formatRp(eq.default_daily_rate)} / {eq.unit}
                                                </td>
                                                <td className="px-5 py-3.5 text-center font-semibold text-slate-700">
                                                    {eq.rentals_count}×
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
