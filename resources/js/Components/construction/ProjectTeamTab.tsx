import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Edit3, HardHat, Phone, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { formatCompactRp, formatRp, WORKER_ROLE_LABELS } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { MasterWorkerRow, ProjectWorkerRow } from './types';

interface ProjectTeamTabProps {
    projectId: number;
    todayIso: string;
    canViewFinancials: boolean;
    projectWorkers: ProjectWorkerRow[];
    masterWorkers: MasterWorkerRow[];
}

export function ProjectTeamTab({
    projectId,
    todayIso,
    canViewFinancials,
    projectWorkers,
    masterWorkers,
}: ProjectTeamTabProps) {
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

    const openAddModal = () => {
        const first = availableMasterWorkers[0];
        const useCreateNew = !first;
        addForm.clearErrors();
        addForm.setData({
            create_new: useCreateNew,
            worker_id: first ? String(first.id) : '',
            name: '',
            role_type: 'tukang',
            specialty: '',
            phone: '',
            role_in_project: first ? (WORKER_ROLE_LABELS[first.role_type] ?? 'Tukang') : 'Tukang',
            daily_rate: first?.daily_rate ?? 175000,
            overtime_hourly_rate: first?.overtime_hourly_rate ?? 25000,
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

    const activeWorkers = projectWorkers.filter((pw) => pw.is_active);
    const totalDailyBurn = activeWorkers.reduce((s, pw) => s + pw.daily_rate, 0);
    const totalOpenKasbon = projectWorkers.reduce((s, pw) => s + pw.unpaid_kasbon, 0);

    return (
        <div className="space-y-4">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Total Kru Terdaftar</p>
                    <p className="font-num mt-1 text-xl font-bold text-slate-900">{projectWorkers.length} Org</p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Kru Aktif</p>
                    <p className="font-num mt-1 text-xl font-bold text-emerald-700">{activeWorkers.length} Org</p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Estimasi Upah / Hari</p>
                    <p className="font-num mt-1 text-xl font-bold text-slate-900">{formatCompactRp(totalDailyBurn)}</p>
                </div>
                {canViewFinancials && (
                    <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 shadow-xs">
                        <p className="text-[11px] font-semibold text-amber-800">Kasbon Belum Potong</p>
                        <p className="font-num mt-1 text-xl font-bold text-amber-900">{formatCompactRp(totalOpenKasbon)}</p>
                    </div>
                )}
            </div>

            {/* Table Card */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                    <div>
                        <h3 className="text-xs font-bold text-slate-900">Daftar Kru &amp; Tarif Proyek</h3>
                        <p className="text-[11px] text-slate-500">
                            Tarif di sini menjadi acuan otomatis saat mengisi Absensi Harian proyek.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openAddModal}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1B3158]"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Tambah Kru Proyek
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                            <tr>
                                <th className="px-5 py-3">Kode</th>
                                <th className="px-4 py-3">Nama Pekerja</th>
                                <th className="px-4 py-3">Peran Proyek</th>
                                <th className="px-4 py-3 text-right">Tarif Harian</th>
                                <th className="px-4 py-3 text-right">Lembur / Jam</th>
                                {canViewFinancials && <th className="px-4 py-3 text-right">Sisa Kasbon</th>}
                                <th className="px-4 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {projectWorkers.length === 0 ? (
                                <tr>
                                    <td colSpan={canViewFinancials ? 8 : 7} className="px-5 py-12 text-center">
                                        <HardHat className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                                        <p className="text-xs font-semibold text-slate-700">
                                            Belum ada tukang atau mandor di proyek ini
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            Klik <strong>Tambah Kru Proyek</strong> untuk memilih dari Master Pekerja atau membuat baru.
                                        </p>
                                    </td>
                                </tr>
                            ) : (
                                projectWorkers.map((pw) => (
                                    <tr key={pw.id} className="hover:bg-slate-50/70">
                                        <td className="px-5 py-3.5 font-mono text-[11px] font-bold text-[#12203B]">
                                            {pw.code}
                                        </td>
                                        <td className="px-4 py-3.5">
                                            <p className="font-semibold text-slate-900">{pw.name}</p>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                                <span>{pw.specialty || WORKER_ROLE_LABELS[pw.role_type] || pw.role_type}</span>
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
                                        <td className="font-num px-4 py-3.5 text-right font-bold text-slate-900">
                                            {formatRp(pw.daily_rate)}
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
                            {/* Mode Toggle */}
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
                                        onChange={(e) => addForm.setData('overtime_hourly_rate', Number(e.target.value || 0))}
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
                                        onChange={(e) => editForm.setData('overtime_hourly_rate', Number(e.target.value || 0))}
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
