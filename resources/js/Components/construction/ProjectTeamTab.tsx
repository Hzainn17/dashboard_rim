import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    Edit3,
    HardHat,
    Phone,
    Plus,
    Search,
    Trash2,
    UserCheck,
    UserPlus,
    X,
} from 'lucide-react';
import {
    EMPLOYMENT_TYPE_LABELS,
    formatCompactRp,
    formatRp,
    PAY_CYCLE_LABELS,
    WORKER_ROLE_LABELS,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { MasterWorkerRow, ProjectWorkerRow } from './types';

interface ProjectTeamTabProps {
    projectId: number;
    todayIso: string;
    canViewFinancials: boolean;
    projectWorkers: ProjectWorkerRow[];
    masterWorkers: MasterWorkerRow[];
}

type TeamSubTab = 'team' | 'allocation' | 'recap';

export function ProjectTeamTab({
    projectId,
    todayIso,
    canViewFinancials,
    projectWorkers,
    masterWorkers,
}: ProjectTeamTabProps) {
    const [subTab, setSubTab] = useState<TeamSubTab>('team');
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [addOpen, setAddOpen] = useState(false);
    const [editing, setEditing] = useState<ProjectWorkerRow | null>(null);

    const assignedIds = useMemo(() => new Set(projectWorkers.map((pw) => pw.worker_id)), [projectWorkers]);
    const availableMasterWorkers = useMemo(
        () => masterWorkers.filter((w) => !assignedIds.has(w.id)),
        [masterWorkers, assignedIds],
    );

    const addForm = useForm({
        create_new: availableMasterWorkers.length === 0,
        worker_id: availableMasterWorkers[0]?.id ? String(availableMasterWorkers[0].id) : '',
        name: '',
        role_type: 'tukang',
        specialty: '',
        phone: '',
        role_in_project: availableMasterWorkers[0]
            ? (WORKER_ROLE_LABELS[availableMasterWorkers[0].role_type] ?? 'Tukang')
            : 'Tukang',
        daily_rate: availableMasterWorkers[0]?.daily_rate ?? 175000,
        overtime_hourly_rate: availableMasterWorkers[0]?.overtime_hourly_rate ?? 25000,
        joined_at: todayIso,
        notes: '',
    });

    const editForm = useForm({
        role_in_project: '',
        daily_rate: 0,
        overtime_hourly_rate: 0,
        joined_at: '',
        is_active: true,
        notes: '',
    });

    const openAddModal = (presetWorker?: MasterWorkerRow) => {
        const target = presetWorker ?? availableMasterWorkers[0];
        addForm.clearErrors();
        addForm.setData({
            create_new: !target,
            worker_id: target ? String(target.id) : '',
            name: '',
            role_type: 'tukang',
            specialty: '',
            phone: '',
            role_in_project: target ? (WORKER_ROLE_LABELS[target.role_type] ?? 'Tukang') : 'Tukang',
            daily_rate: target?.daily_rate ?? 175000,
            overtime_hourly_rate: target?.overtime_hourly_rate ?? 25000,
            joined_at: todayIso,
            notes: '',
        });
        setAddOpen(true);
    };

    const handleSelectMasterWorker = (idStr: string) => {
        const found = masterWorkers.find((w) => String(w.id) === idStr);
        addForm.setData((prev) => ({
            ...prev,
            worker_id: idStr,
            role_in_project: found ? (WORKER_ROLE_LABELS[found.role_type] ?? 'Tukang') : prev.role_in_project,
            daily_rate: found ? found.daily_rate : prev.daily_rate,
            overtime_hourly_rate: found ? found.overtime_hourly_rate : prev.overtime_hourly_rate,
        }));
    };

    const openEditModal = (pw: ProjectWorkerRow) => {
        setEditing(pw);
        editForm.clearErrors();
        editForm.setData({
            role_in_project: pw.role_in_project,
            daily_rate: pw.daily_rate,
            overtime_hourly_rate: pw.overtime_hourly_rate,
            joined_at: pw.joined_at ?? '',
            is_active: pw.is_active,
            notes: pw.notes ?? '',
        });
    };

    const quickMobilize = (w: MasterWorkerRow) => {
        router.post(
            route('construction.projects.team.store', projectId),
            {
                worker_id: w.id,
                role_in_project: WORKER_ROLE_LABELS[w.role_type] ?? 'Tukang',
                daily_rate: w.daily_rate,
                overtime_hourly_rate: w.overtime_hourly_rate,
                joined_at: todayIso,
            },
            { preserveScroll: true },
        );
    };

    const submitAdd = (e: React.FormEvent) => {
        e.preventDefault();
        addForm.post(route('construction.projects.team.store', projectId), {
            preserveScroll: true,
            onSuccess: () => setAddOpen(false),
        });
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing) return;
        editForm.put(route('construction.projects.team.update', [projectId, editing.id]), {
            preserveScroll: true,
            onSuccess: () => setEditing(null),
        });
    };

    const activeWorkers = useMemo(() => projectWorkers.filter((pw) => pw.is_active), [projectWorkers]);
    const totalDailyBurn = useMemo(() => activeWorkers.reduce((s, pw) => s + pw.daily_rate, 0), [activeWorkers]);
    const totalOpenKasbon = useMemo(() => projectWorkers.reduce((s, pw) => s + pw.unpaid_kasbon, 0), [projectWorkers]);

    const filteredTeam = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return projectWorkers.filter((pw) => {
            if (roleFilter !== 'all' && pw.role_type !== roleFilter) return false;
            if (!q) return true;
            return (
                pw.name.toLowerCase().includes(q) ||
                pw.code.toLowerCase().includes(q) ||
                pw.role_in_project.toLowerCase().includes(q)
            );
        });
    }, [projectWorkers, searchQuery, roleFilter]);

    const filteredAllocation = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return availableMasterWorkers.filter((w) => {
            if (roleFilter !== 'all' && w.role_type !== roleFilter) return false;
            if (!q) return true;
            return (
                w.name.toLowerCase().includes(q) ||
                w.code.toLowerCase().includes(q) ||
                (w.specialty || '').toLowerCase().includes(q)
            );
        });
    }, [availableMasterWorkers, searchQuery, roleFilter]);

    const roleComposition = useMemo(() => {
        const map = new Map<string, { role: string; count: number; dailyCost: number }>();
        activeWorkers.forEach((pw) => {
            const label = WORKER_ROLE_LABELS[pw.role_type] ?? pw.role_in_project ?? 'Lainnya';
            const cur = map.get(label) ?? { role: label, count: 0, dailyCost: 0 };
            cur.count++;
            cur.dailyCost += pw.daily_rate;
            map.set(label, cur);
        });
        return Array.from(map.values()).sort((a, b) => b.dailyCost - a.dailyCost);
    }, [activeWorkers]);

    const contractBreakdown = useMemo(() => {
        const map = new Map<string, number>();
        activeWorkers.forEach((pw) => {
            const key = pw.employment_type || 'harian';
            map.set(key, (map.get(key) ?? 0) + 1);
        });
        return Array.from(map.entries()).map(([key, count]) => ({
            label: EMPLOYMENT_TYPE_LABELS[key] ?? key,
            count,
        }));
    }, [activeWorkers]);

    return (
        <div className="space-y-4">
            {/* 3 Holsite Summary Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-slate-500">Total Headcount</p>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-1.5 text-2xl font-bold text-slate-900">{activeWorkers.length} Orang</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                        {projectWorkers.length} terdaftar · {availableMasterWorkers.length} tersedia di master
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-slate-500">Daily Payroll</p>
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                            Budget-fit
                        </span>
                    </div>
                    <p className="font-num mt-1.5 text-2xl font-bold text-slate-900">{formatCompactRp(totalDailyBurn)}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Estimasi beban upah per hari penuh</p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[11px] font-semibold text-slate-500">
                            {canViewFinancials ? 'Kasbon Belum Potong' : 'Status Tim'}
                        </p>
                        <span
                            className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                activeWorkers.length > 0
                                    ? 'bg-amber-50 text-amber-800'
                                    : 'bg-slate-100 text-slate-500',
                            )}
                        >
                            {activeWorkers.length > 0 ? 'Aktif / Solid' : 'Belum Ada Kru'}
                        </span>
                    </div>
                    <p className="font-num mt-1.5 text-2xl font-bold text-slate-900">
                        {canViewFinancials ? formatCompactRp(totalOpenKasbon) : `${activeWorkers.length} Kru`}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                        {canViewFinancials ? 'Otomatis disarankan saat penggajian' : 'Sinkron dengan absensi harian'}
                    </p>
                </div>
            </div>

            {/* 3-Tab Switcher + Controls */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-1 rounded-full bg-slate-100 p-1">
                    {(
                        [
                            { id: 'team', label: `Tim Proyek (${projectWorkers.length})` },
                            { id: 'allocation', label: `Alokasi Pekerja (${availableMasterWorkers.length})` },
                            { id: 'recap', label: 'Rekap & Dashboard' },
                        ] as Array<{ id: TeamSubTab; label: string }>
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setSubTab(t.id)}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                subTab === t.id
                                    ? 'bg-[#12203B] text-white'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {subTab !== 'recap' && (
                        <>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari pekerja..."
                                    className="h-9 w-44 rounded-full border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-[#1B3158] focus:bg-white"
                                />
                            </div>
                            <select
                                value={roleFilter}
                                onChange={(e) => setRoleFilter(e.target.value)}
                                className="h-9 rounded-full border border-slate-200 bg-white px-3 text-xs"
                            >
                                <option value="all">Semua Role</option>
                                {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                    <option key={k} value={k}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </>
                    )}
                    <button
                        type="button"
                        onClick={() => openAddModal()}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Tambah Pekerja Baru
                    </button>
                </div>
            </div>

            {/* TAB 1: TIM PROYEK */}
            {subTab === 'team' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Kode</th>
                                    <th className="px-4 py-3">Nama Pekerja</th>
                                    <th className="px-4 py-3">Role / Peran</th>
                                    <th className="px-4 py-3 text-right">Gaji Proyek</th>
                                    <th className="px-4 py-3 text-right">Lembur / Jam</th>
                                    {canViewFinancials && <th className="px-4 py-3 text-right">Sisa Kasbon</th>}
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredTeam.length === 0 ? (
                                    <tr>
                                        <td colSpan={canViewFinancials ? 8 : 7} className="px-5 py-12 text-center">
                                            <HardHat className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                                            <p className="text-xs font-semibold text-slate-700">
                                                Belum ada pekerja sesuai filter pada proyek ini
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredTeam.map((pw) => (
                                        <tr key={pw.id} className="hover:bg-slate-50/70">
                                            <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                {pw.code}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="font-semibold text-slate-900">{pw.name}</p>
                                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                                    <span>{pw.specialty || WORKER_ROLE_LABELS[pw.role_type] || pw.role_type}</span>
                                                    {pw.ptkp_status && <span>· PTKP {pw.ptkp_status}</span>}
                                                    {pw.phone && (
                                                        <span className="inline-flex items-center gap-1">
                                                            <Phone className="h-3 w-3" />
                                                            {pw.phone}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                                                    {pw.role_in_project}
                                                </span>
                                            </td>
                                            <td className="font-num px-4 py-3.5 text-right">
                                                <p className="font-bold text-slate-900">{formatRp(pw.daily_rate)}</p>
                                                <p className="text-[10px] text-slate-400">
                                                    {PAY_CYCLE_LABELS[pw.pay_cycle ?? 'daily'] ?? 'Per Hari'}
                                                </p>
                                            </td>
                                            <td className="font-num px-4 py-3.5 text-right text-slate-700">
                                                {formatRp(pw.overtime_hourly_rate)}
                                            </td>
                                            {canViewFinancials && (
                                                <td className="font-num px-4 py-3.5 text-right">
                                                    {pw.unpaid_kasbon > 0 ? (
                                                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
                                                            {formatRp(pw.unpaid_kasbon)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">Rp 0</span>
                                                    )}
                                                </td>
                                            )}
                                            <td className="px-4 py-3.5">
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        pw.is_active
                                                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                            : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
                                                    )}
                                                >
                                                    {pw.is_active ? 'Aktif' : 'Nonaktif'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(pw)}
                                                        title="Edit Tarif & Peran"
                                                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                    >
                                                        <Edit3 className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (confirm(`Keluarkan ${pw.name} dari daftar kru proyek ini?`)) {
                                                                router.delete(
                                                                    route('construction.projects.team.destroy', [projectId, pw.id]),
                                                                    { preserveScroll: true },
                                                                );
                                                            }
                                                        }}
                                                        title="Keluarkan dari proyek"
                                                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: ALOKASI PEKERJA (MOBILISASI CEPAT) */}
            {subTab === 'allocation' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="border-b border-slate-100 px-5 py-3.5">
                        <h3 className="text-xs font-bold text-slate-900">Pool Pekerja Standby &amp; Lintas Proyek</h3>
                        <p className="text-[11px] text-slate-500">
                            Mobilisasi cepat pekerja dari Master Data langsung ke proyek ini dengan tarif standar atau penyesuaian khusus.
                        </p>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Kode</th>
                                    <th className="px-4 py-3">Nama Pekerja</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3">Status Saat Ini</th>
                                    <th className="px-4 py-3 text-right">Gaji Standar</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredAllocation.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                                            Semua pekerja aktif di Master Data sudah tergabung di proyek ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredAllocation.map((w) => (
                                        <tr key={w.id} className="hover:bg-slate-50/70">
                                            <td className="px-5 py-3 font-mono text-[11px] font-bold text-[#12203B]">
                                                {w.code}
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900">{w.name}</p>
                                                <p className="text-[11px] text-slate-400">{w.specialty || '-'}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-orange-800">
                                                    {WORKER_ROLE_LABELS[w.role_type] ?? w.role_type}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                {w.active_project_codes && w.active_project_codes.length > 0 ? (
                                                    <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-blue-700">
                                                        Di {w.active_project_codes.join(', ')}
                                                    </span>
                                                ) : (
                                                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-700">
                                                        Standby / Siap
                                                    </span>
                                                )}
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                {formatRp(w.daily_rate)}
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openAddModal(w)}
                                                        className="rounded-full border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Atur Tarif
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => quickMobilize(w)}
                                                        className="inline-flex items-center gap-1 rounded-full bg-[#12203B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1B3158]"
                                                    >
                                                        <UserCheck className="h-3 w-3" />
                                                        Mobilisasi
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 3: REKAP & DASHBOARD KOMPOSISI */}
            {subTab === 'recap' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-2">
                        <h3 className="text-xs font-bold text-slate-900">Komposisi Peran &amp; Beban Upah Harian</h3>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                            Persentase jumlah orang dan proporsi biaya harian berdasarkan jabatan.
                        </p>
                        <div className="mt-4 space-y-3.5">
                            {roleComposition.length === 0 ? (
                                <p className="py-6 text-center text-xs text-slate-400">Belum ada data kru aktif.</p>
                            ) : (
                                roleComposition.map((r) => {
                                    const sharePct =
                                        totalDailyBurn > 0 ? Math.round((r.dailyCost / totalDailyBurn) * 100) : 0;
                                    return (
                                        <div key={r.role} className="space-y-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <div>
                                                    <strong className="text-slate-900">{r.role}</strong>
                                                    <span className="ml-2 text-slate-400">{r.count} orang</span>
                                                </div>
                                                <div className="font-num text-right">
                                                    <strong className="text-slate-900">{formatRp(r.dailyCost)}/hr</strong>
                                                    <span className="ml-2 text-[11px] text-slate-500">({sharePct}%)</span>
                                                </div>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                                <div
                                                    className="h-full rounded-full bg-[#1B3158]"
                                                    style={{ width: `${Math.max(4, sharePct)}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <h3 className="text-xs font-bold text-slate-900">Status Kontrak Kru</h3>
                            <div className="mt-3 space-y-2">
                                {contractBreakdown.length === 0 ? (
                                    <p className="text-xs text-slate-400">Belum ada kru aktif.</p>
                                ) : (
                                    contractBreakdown.map((cb) => (
                                        <div
                                            key={cb.label}
                                            className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                                        >
                                            <span className="font-medium text-slate-700">{cb.label}</span>
                                            <span className="font-num font-bold text-slate-900">{cb.count} org</span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 text-xs text-emerald-900">
                            <p className="font-bold">Sinkronisasi Payroll Aktif</p>
                            <p className="mt-1 text-[11px] leading-relaxed text-emerald-800">
                                Setiap perubahan tarif harian atau lembur di sini langsung berlaku pada input absensi berikutnya tanpa mengubah riwayat upah yang sudah dibayar.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: TAMBAH KRU PROYEK */}
            {addOpen && (
                <div
                    onClick={() => setAddOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                                <UserPlus className="h-4 w-4 text-[#C97A1A]" />
                                Tambah Kru ke Proyek
                            </h3>
                            <button type="button" onClick={() => setAddOpen(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitAdd} className="space-y-3.5 p-6">
                            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                                <button
                                    type="button"
                                    disabled={availableMasterWorkers.length === 0}
                                    onClick={() => addForm.setData('create_new', false)}
                                    className={cn(
                                        'rounded-lg py-1.5 text-xs font-semibold transition',
                                        !addForm.data.create_new
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800 disabled:opacity-40',
                                    )}
                                >
                                    Pilih dari Master ({availableMasterWorkers.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => addForm.setData('create_new', true)}
                                    className={cn(
                                        'rounded-lg py-1.5 text-xs font-semibold transition',
                                        addForm.data.create_new
                                            ? 'bg-white text-slate-900 shadow-xs'
                                            : 'text-slate-500 hover:text-slate-800',
                                    )}
                                >
                                    + Buat Pekerja Baru
                                </button>
                            </div>

                            {!addForm.data.create_new ? (
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Pilih Pekerja *</label>
                                    <select
                                        required
                                        value={addForm.data.worker_id}
                                        onChange={(e) => handleSelectMasterWorker(e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                    >
                                        {availableMasterWorkers.map((w) => (
                                            <option key={w.id} value={w.id}>
                                                {w.code} · {w.name} ({WORKER_ROLE_LABELS[w.role_type] ?? w.role_type}) — {formatRp(w.daily_rate)}/hr
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Nama Lengkap *</label>
                                        <input
                                            type="text"
                                            required
                                            value={addForm.data.name}
                                            onChange={(e) => addForm.setData('name', e.target.value)}
                                            placeholder="Contoh: Pak Asep Suryana"
                                            className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-xs font-semibold text-slate-700">Jabatan *</label>
                                            <select
                                                value={addForm.data.role_type}
                                                onChange={(e) => {
                                                    const rt = e.target.value;
                                                    addForm.setData((prev) => ({
                                                        ...prev,
                                                        role_type: rt,
                                                        role_in_project: WORKER_ROLE_LABELS[rt] ?? rt,
                                                    }));
                                                }}
                                                className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                            >
                                                {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                                    <option key={k} value={k}>
                                                        {label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div>
                                            <label className="text-xs font-semibold text-slate-700">No. HP / WA</label>
                                            <input
                                                type="text"
                                                value={addForm.data.phone}
                                                onChange={(e) => addForm.setData('phone', e.target.value)}
                                                placeholder="08xxxxxxxxxx"
                                                className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Peran di Proyek Ini</label>
                                    <input
                                        type="text"
                                        value={addForm.data.role_in_project}
                                        onChange={(e) => addForm.setData('role_in_project', e.target.value)}
                                        placeholder="Misal: Tukang Keramik"
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal Masuk</label>
                                    <input
                                        type="date"
                                        value={addForm.data.joined_at}
                                        onChange={(e) => addForm.setData('joined_at', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif Harian Proyek (Rp) *</label>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        value={addForm.data.daily_rate}
                                        onChange={(e) => addForm.setData('daily_rate', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif Lembur / Jam (Rp)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={addForm.data.overtime_hourly_rate}
                                        onChange={(e) =>
                                            addForm.setData('overtime_hourly_rate', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setAddOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={addForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    Simpan ke Tim Proyek
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: EDIT TARIF & PERAN KRU */}
            {editing && (
                <div
                    onClick={() => setEditing(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Edit Kru — {editing.name}</h3>
                            <button type="button" onClick={() => setEditing(null)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitEdit} className="space-y-3.5 p-6">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Peran di Proyek</label>
                                <input
                                    type="text"
                                    value={editForm.data.role_in_project}
                                    onChange={(e) => editForm.setData('role_in_project', e.target.value)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tarif Harian (Rp)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        required
                                        value={editForm.data.daily_rate}
                                        onChange={(e) => editForm.setData('daily_rate', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Lembur / Jam (Rp)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={editForm.data.overtime_hourly_rate}
                                        onChange={(e) =>
                                            editForm.setData('overtime_hourly_rate', Number(e.target.value || 0))
                                        }
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                                <span className="text-xs font-semibold text-slate-700">Status Aktif di Proyek</span>
                                <input
                                    type="checkbox"
                                    checked={editForm.data.is_active}
                                    onChange={(e) => editForm.setData('is_active', e.target.checked)}
                                    className="h-4 w-4 rounded border-slate-300 text-[#12203B]"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Catatan</label>
                                <input
                                    type="text"
                                    value={editForm.data.notes}
                                    onChange={(e) => editForm.setData('notes', e.target.value)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => setEditing(null)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    Simpan Perubahan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
