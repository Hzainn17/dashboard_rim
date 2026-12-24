import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Database, Wrench } from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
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
            headerActions={
                <Link
                    href={route('construction.master-data.index')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                >
                    <Database className="h-3.5 w-3.5" />
                    Kelola Master Alat
                </Link>
            }
        >
            <Head title="Inventaris Alat — Perusahaan / Kantor" />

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
                            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500 text-white">
                                <Wrench className="h-4 w-4" />
                            </span>
                            Inventaris Alat
                        </h1>
                        <p className="mt-0.5 text-xs text-slate-500">
                            Alat milik perusahaan &amp; sewa: posisi tiap alat &amp; log keluar-masuk lintas proyek.
                        </p>
                    </div>

                    <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 text-xs shadow-xs">
                        <button
                            type="button"
                            onClick={() => setTab('rentals')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'rentals' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Log Sewa &amp; Penempatan ({rentals.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setTab('master')}
                            className={cn(
                                'rounded-full px-3.5 py-1.5 font-semibold transition',
                                tab === 'master' ? 'bg-[#12203B] text-white' : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            Master Alat ({equipments.length})
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Master Alat</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">{summary.master_count}</p>
                        <p className="mt-1 text-[11px] text-slate-500">{summary.owned_count} milik sendiri</p>
                    </div>
                    <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Sedang Disewa / Aktif</p>
                        <p className="font-num mt-1 text-xl font-bold text-sky-700">{summary.active_rentals_count}</p>
                    </div>
                    <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Lewat Jadwal Kembali</p>
                        <p className="font-num mt-1 text-xl font-bold text-rose-700">{summary.overdue_rentals_count}</p>
                    </div>
                    <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Nilai Sewa Aktif</p>
                        <p className="font-num mt-1 text-xl font-bold text-amber-700">
                            {formatCompactRp(summary.active_total_cost)}
                        </p>
                    </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {tab === 'rentals' ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Alat</th>
                                        <th className="px-4 py-3">Vendor</th>
                                        <th className="px-4 py-3">Proyek</th>
                                        <th className="px-4 py-3">Periode</th>
                                        <th className="px-4 py-3 text-right">Biaya</th>
                                        <th className="px-4 py-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredRentals.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada data sewa atau penempatan alat.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredRentals.map((r) => (
                                            <tr key={r.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">{r.ref_no}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">
                                                    {r.equipment_name}{' '}
                                                    <span className="font-normal text-slate-500">
                                                        ({r.quantity} × {r.duration} {r.rental_unit_label})
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{r.vendor_name}</td>
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={route('construction.projects.show', r.project_id)}
                                                        className="font-semibold text-[#12203B] hover:underline"
                                                    >
                                                        {r.project_code} · {r.project_name}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">
                                                    {r.start_date_formatted} – {r.end_date_formatted}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(r.total_cost)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            r.is_overdue
                                                                ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                                                : r.status === 'returned'
                                                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                                  : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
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
                                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Kode</th>
                                        <th className="px-4 py-3">Nama Alat</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3">Kepemilikan</th>
                                        <th className="px-4 py-3 text-right">Tarif Harian</th>
                                        <th className="px-4 py-3 text-center">Riwayat Sewa</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredEquipments.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                                                Belum ada data master alat.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredEquipments.map((eq) => (
                                            <tr key={eq.id} className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 font-mono font-semibold text-slate-700">{eq.code}</td>
                                                <td className="px-4 py-3 font-semibold text-slate-900">{eq.name}</td>
                                                <td className="px-4 py-3 text-slate-600">{eq.category}</td>
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            eq.ownership_type === 'owned'
                                                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                                : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
                                                        )}
                                                    >
                                                        {eq.ownership_label}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3 text-right font-semibold text-slate-800">
                                                    {formatRp(eq.default_daily_rate)} / {eq.unit}
                                                </td>
                                                <td className="px-4 py-3 text-center font-semibold text-slate-700">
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
