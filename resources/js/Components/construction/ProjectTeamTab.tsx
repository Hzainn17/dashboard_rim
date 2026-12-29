import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowLeftRight,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Eye,
    FileText,
    HardHat,
    IdCard,
    Info,
    LogOut,
    PieChart,
    Plus,
    Receipt,
    Search,
    Trash2,
    TrendingUp,
    UserCheck,
    UserPlus,
    Users,
    Wallet,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import {
    EMPLOYMENT_TYPE_LABELS,
    formatRp,
    WORKER_ROLE_LABELS,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { MasterWorkerRow, ProjectWorkerRow } from './types';

interface ProjectTeamTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    canViewFinancials: boolean;
    projectWorkers: ProjectWorkerRow[];
    masterWorkers: MasterWorkerRow[];
    onBackToHub: () => void;
}

type TeamSubTab = 'team' | 'allocation' | 'recap';

const FORM_LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-slate-700';
const FORM_CONTROL_CLASS =
    'h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3.5 text-[12.5px] font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 transition hover:border-slate-300/80 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none';
const FORM_SELECT_CLASS = `${FORM_CONTROL_CLASS} appearance-none pr-9 cursor-pointer`;
const FORM_DISABLED_CLASS =
    'h-10 w-full truncate rounded-[8px] border border-slate-200/60 bg-[#EEF2F6]/85 px-3.5 text-[12.5px] font-medium text-slate-600 cursor-not-allowed';

const PTKP_LABELS: Record<string, string> = {
    'TK/0': 'TK/0 - Tidak Kawin, Tanpa Tanggungan',
    'TK/1': 'TK/1 - Tidak Kawin, 1 Tanggungan',
    'TK/2': 'TK/2 - Tidak Kawin, 2 Tanggungan',
    'TK/3': 'TK/3 - Tidak Kawin, 3 Tanggungan',
    'K/0': 'K/0 - Kawin, Tanpa Tanggungan',
    'K/1': 'K/1 - Kawin, 1 Tanggungan',
    'K/2': 'K/2 - Kawin, 2 Tanggungan',
    'K/3': 'K/3 - Kawin, 3 Tanggungan',
};

const ROLE_SEGMENT_COLORS = [
    { bar: 'from-amber-400 to-orange-500', dot: 'bg-orange-500' },
    { bar: 'from-emerald-400 to-emerald-500', dot: 'bg-emerald-500' },
    { bar: 'from-blue-400 to-blue-600', dot: 'bg-blue-500' },
    { bar: 'from-violet-400 to-violet-600', dot: 'bg-violet-500' },
    { bar: 'from-rose-400 to-rose-500', dot: 'bg-rose-500' },
    { bar: 'from-cyan-400 to-teal-500', dot: 'bg-teal-500' },
];

function getRoleBadgeClass(roleType: string): string {
    switch (roleType) {
        case 'tukang':
            return 'bg-emerald-50 text-emerald-700 border-emerald-200/70';
        case 'kenek':
            return 'bg-amber-50 text-amber-700 border-amber-200/70';
        case 'mandor':
            return 'bg-sky-50 text-sky-700 border-sky-200/70';
        case 'operator':
            return 'bg-violet-50 text-violet-700 border-violet-200/70';
        case 'pengawas':
        case 'arsitek':
            return 'bg-indigo-50 text-indigo-700 border-indigo-200/70';
        default:
            return 'bg-slate-100 text-slate-700 border-slate-200/70';
    }
}

function ProgressRing({ done, total }: { done: number; total: number }) {
    const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
    const r = 9;
    const circ = 2 * Math.PI * r;
    const dashOffset = circ - (pct / 100) * circ;
    return (
        <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r={r} fill="none" stroke="#E2E8F0" strokeWidth="2.5" />
            <circle
                cx="12"
                cy="12"
                r={r}
                fill="none"
                stroke="#10B981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
            />
        </svg>
    );
}

export function ProjectTeamTab({
    projectId,
    projectName,
    todayIso,
    canViewFinancials,
    projectWorkers,
    masterWorkers,
    onBackToHub,
}: ProjectTeamTabProps) {
    const [subTab, setSubTab] = useState<TeamSubTab>('team');
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [perPage, setPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [bulkDetaching, setBulkDetaching] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [assignMode, setAssignMode] = useState<'new' | 'existing'>('new');
    const [editing, setEditing] = useState<ProjectWorkerRow | null>(null);
    const [hoveredRole, setHoveredRole] = useState<string | null>(null);

    const assignedIds = useMemo(() => new Set(projectWorkers.map((pw) => pw.worker_id)), [projectWorkers]);
    const availableMasterWorkers = useMemo(
        () => masterWorkers.filter((w) => !assignedIds.has(w.id)),
        [masterWorkers, assignedIds],
    );

    const nextWorkerCode = useMemo(() => {
        let maxNum = 0;
        const scan = (code: string) => {
            const m = code.match(/WRK-(\d+)/i);
            if (m) {
                maxNum = Math.max(maxNum, Number(m[1]));
            }
        };
        masterWorkers.forEach((w) => scan(w.code));
        projectWorkers.forEach((pw) => scan(pw.code));
        return `WRK-${String(maxNum + 1).padStart(3, '0')}`;
    }, [masterWorkers, projectWorkers]);

    const addForm = useForm({
        create_new: true,
        worker_id: '',
        name: '',
        role_type: 'tukang',
        specialty: '',
        phone: '',
        pay_cycle: '' as '' | 'daily' | 'monthly',
        employment_type: 'harian' as 'harian' | 'tetap' | 'kontrak',
        bank_name: '',
        bank_account: '',
        ptkp_status: 'TK/0',
        role_in_project: 'Tukang',
        daily_rate: 150000,
        overtime_hourly_rate: 0,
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

    const openNewWorkerModal = () => {
        setAssignMode('new');
        addForm.clearErrors();
        addForm.setData({
            create_new: true,
            worker_id: '',
            name: '',
            role_type: 'tukang',
            specialty: '',
            phone: '',
            pay_cycle: '',
            employment_type: 'harian',
            bank_name: '',
            bank_account: '',
            ptkp_status: 'TK/0',
            role_in_project: 'Tukang',
            daily_rate: 150000,
            overtime_hourly_rate: 0,
            joined_at: todayIso,
            notes: '',
        });
        setAddOpen(true);
    };

    const openExistingAssignModal = (presetWorker: MasterWorkerRow) => {
        setAssignMode('existing');
        addForm.clearErrors();
        addForm.setData({
            create_new: false,
            worker_id: String(presetWorker.id),
            name: '',
            role_type: presetWorker.role_type,
            specialty: '',
            phone: '',
            pay_cycle: (presetWorker.pay_cycle === 'monthly' ? 'monthly' : 'daily'),
            employment_type: 'harian',
            bank_name: '',
            bank_account: '',
            ptkp_status: 'TK/0',
            role_in_project: WORKER_ROLE_LABELS[presetWorker.role_type] ?? 'Tukang',
            daily_rate: presetWorker.daily_rate,
            overtime_hourly_rate: presetWorker.overtime_hourly_rate,
            joined_at: todayIso,
            notes: '',
        });
        setAddOpen(true);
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
        if (assignMode === 'new' && !addForm.data.pay_cycle) {
            addForm.setError('pay_cycle', 'Tipe gaji wajib dipilih.');
            return;
        }
        addForm.transform((data) => ({
            ...data,
            create_new: assignMode === 'new',
            pay_cycle: data.pay_cycle || 'daily',
        }));
        addForm.post(route('construction.projects.team.store', projectId), {
            preserveScroll: true,
            onSuccess: () => setAddOpen(false),
        });
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing) {
            return;
        }
        editForm.put(route('construction.projects.team.update', [projectId, editing.id]), {
            preserveScroll: true,
            onSuccess: () => setEditing(null),
        });
    };

    const handleBulkDetach = () => {
        if (selectedIds.length === 0) return;
        if (!confirm(`Lepas ${selectedIds.length} pekerja yang dipilih dari proyek ${projectName}?`)) {
            return;
        }
        setBulkDetaching(true);
        router.post(
            route('construction.projects.team.bulk-destroy', projectId),
            { ids: selectedIds },
            {
                preserveScroll: true,
                onSuccess: () => setSelectedIds([]),
                onFinish: () => setBulkDetaching(false),
            },
        );
    };

    const activeWorkers = useMemo(() => projectWorkers.filter((pw) => pw.is_active), [projectWorkers]);
    const totalDailyBurn = useMemo(() => activeWorkers.reduce((s, pw) => s + pw.daily_rate, 0), [activeWorkers]);

    const filteredTeam = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return projectWorkers.filter((pw) => {
            if (roleFilter !== 'all' && pw.role_type !== roleFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
            return (
                pw.name.toLowerCase().includes(q) ||
                pw.code.toLowerCase().includes(q) ||
                pw.role_in_project.toLowerCase().includes(q)
            );
        });
    }, [projectWorkers, searchQuery, roleFilter]);

    const totalPages = Math.max(1, Math.ceil(filteredTeam.length / perPage));
    const currentPage = Math.min(page, totalPages);
    const pagedTeam = filteredTeam.slice((currentPage - 1) * perPage, currentPage * perPage);

    const allFilteredSelected =
        filteredTeam.length > 0 && filteredTeam.every((pw) => selectedIds.includes(pw.id));

    const toggleSelectAll = (checked: boolean) => {
        if (checked) {
            setSelectedIds(filteredTeam.map((pw) => pw.id));
        } else {
            setSelectedIds([]);
        }
    };

    const toggleSelectRow = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
    };

    const filteredAllocation = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return availableMasterWorkers.filter((w) => {
            if (roleFilter !== 'all' && w.role_type !== roleFilter) {
                return false;
            }
            if (!q) {
                return true;
            }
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
        const totalPeople = activeWorkers.length;
        return Array.from(map.values())
            .sort((a, b) => b.count - a.count || b.dailyCost - a.dailyCost)
            .map((r, idx) => ({
                ...r,
                pct: totalPeople > 0 ? Math.round((r.count / totalPeople) * 1000) / 10 : 0,
                colors: ROLE_SEGMENT_COLORS[idx % ROLE_SEGMENT_COLORS.length],
            }));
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

    // Required field counter for Gambar 1 modal (Nama Lengkap, Role Pekerjaan, Tipe Gaji)
    const addReqFilled =
        (addForm.data.name.trim() ? 1 : 0) +
        (addForm.data.role_type ? 1 : 0) +
        (addForm.data.pay_cycle ? 1 : 0);
    const addReqMissing = 3 - addReqFilled;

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
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tim Proyek</h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Anggota tim, penugasan, dan alokasi pekerja.
                    </p>
                </div>
            </div>

            {/* 3 Gradient-Tinted KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Users className="h-3.5 w-3.5" />
                            </span>
                            Total Headcount
                        </div>
                        <span className="rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            Real-time
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                        {activeWorkers.length}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Total personel teralokasi</p>
                </div>

                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Daily Payroll
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-amber-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            Budget-fit
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                        {canViewFinancials ? formatRp(totalDailyBurn) : `${activeWorkers.length} Kru`}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Total beban upah harian</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                            </span>
                            Status Tim
                        </div>
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            {activeWorkers.length > 0 ? 'Aktif' : 'Standby'}
                        </span>
                    </div>
                    <p className="mt-3 text-[26px] font-bold tracking-tight text-slate-900">
                        {activeWorkers.length > 0 ? 'Solid' : 'Siaga'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">Kesiapan operasional tim</p>
                </div>
            </div>

            {/* Toolbar Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    <button
                        type="button"
                        onClick={() => setSubTab('team')}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                            subTab === 'team'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        <Users className="h-3.5 w-3.5" />
                        Tim Proyek
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab('allocation')}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                            subTab === 'allocation'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        Alokasi Pekerja
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab('recap')}
                        className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition',
                            subTab === 'recap'
                                ? 'bg-white text-blue-600 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        <HardHat className="h-3.5 w-3.5" />
                        Rekap &amp; Dashboard
                    </button>
                </div>

                <button
                    type="button"
                    onClick={openNewWorkerModal}
                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-105"
                >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Pekerja Baru
                </button>
            </div>

            {/* TAB 1: TIM PROYEK */}
            {subTab === 'team' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <Users className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">Anggota Tim Terdaftar</h2>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                {projectName}
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <select
                                    value={roleFilter}
                                    onChange={(e) => {
                                        setRoleFilter(e.target.value);
                                        setPage(1);
                                        setSelectedIds([]);
                                    }}
                                    aria-label="Filter role pekerja"
                                    className="h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                >
                                    <option value="all">Semua Role</option>
                                    {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                        <option key={k} value={k}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setPage(1);
                                    }}
                                    placeholder="Cari nama..."
                                    className="h-9 w-48 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-700 outline-none focus:border-blue-400 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="w-11 px-5 py-3">
                                        <input
                                            type="checkbox"
                                            aria-label="Pilih semua pekerja"
                                            checked={allFilteredSelected}
                                            onChange={(e) => toggleSelectAll(e.target.checked)}
                                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500/20"
                                        />
                                    </th>
                                    <th className="px-3 py-3">Kode</th>
                                    <th className="px-4 py-3">Nama Pekerja</th>
                                    <th className="px-4 py-3">Role</th>
                                    <th className="px-4 py-3 text-right">Gaji</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pagedTeam.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-5 py-14 text-center">
                                            <HardHat className="mx-auto mb-2.5 h-9 w-9 text-slate-300" />
                                            <p className="text-xs font-semibold text-slate-600">
                                                Belum ada pekerja sesuai filter pada proyek ini
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    pagedTeam.map((pw) => {
                                        const isSelected = selectedIds.includes(pw.id);
                                        return (
                                            <tr
                                                key={pw.id}
                                                className={cn(
                                                    'transition',
                                                    isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/60',
                                                )}
                                            >
                                                <td className="px-5 py-3.5">
                                                    <input
                                                        type="checkbox"
                                                        aria-label={`Pilih ${pw.name}`}
                                                        checked={isSelected}
                                                        onChange={() => toggleSelectRow(pw.id)}
                                                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500/20"
                                                    />
                                                </td>
                                                <td className="px-3 py-3.5">
                                                    <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                        {pw.code}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <p className="font-semibold text-slate-900">{pw.name}</p>
                                                    {pw.unpaid_kasbon > 0 && canViewFinancials && (
                                                        <p className="mt-0.5 text-[10.5px] font-medium text-amber-700">
                                                            Kasbon aktif: {formatRp(pw.unpaid_kasbon)}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5">
                                                    <span
                                                        className={cn(
                                                            'inline-flex rounded-[6px] border px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                            getRoleBadgeClass(pw.role_type),
                                                        )}
                                                    >
                                                        {pw.role_in_project || WORKER_ROLE_LABELS[pw.role_type] || pw.role_type}
                                                    </span>
                                                </td>
                                                <td className="font-num px-4 py-3.5 text-right" title={formatRp(pw.daily_rate)}>
                                                    <p className="font-bold text-slate-900">{formatRp(pw.daily_rate)}</p>
                                                    <p className="text-[10.5px] text-slate-400">
                                                        /{pw.pay_cycle === 'monthly' ? 'bulan' : 'hari'}
                                                    </p>
                                                </td>
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(pw)}
                                                            title="Lihat & Edit Tarif/Peran"
                                                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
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
                                    className="h-8 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-semibold text-slate-700"
                                >
                                    <option value={10}>10</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                            <span>
                                Menampilkan {pagedTeam.length} dari {filteredTeam.length} data
                            </span>
                        </div>
                        <div className="inline-flex items-center gap-1">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="flex h-7 w-7 items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                            >
                                <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <span className="flex h-7 min-w-7 items-center justify-center rounded-[7px] bg-[#1D4ED8] px-2 text-xs font-bold text-white">
                                {currentPage}
                            </span>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="flex h-7 w-7 items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                            >
                                <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Floating Bottom Bulk-Detach Capsule (Gambar Ref 2) */}
            {subTab === 'team' && selectedIds.length > 0 && (
                <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-2.5 shadow-[0_12px_40px_-8px_rgba(15,23,42,0.22)]">
                    <div className="flex items-center gap-2">
                        <span className="font-num flex h-6 min-w-6 items-center justify-center rounded-full bg-[#1D4ED8] px-1.5 text-[11px] font-bold text-white">
                            {selectedIds.length}
                        </span>
                        <span className="text-xs font-bold text-slate-800">Telah Dipilih</span>
                    </div>
                    <span className="h-5 w-px bg-slate-200" />
                    <button
                        type="button"
                        disabled={bulkDetaching}
                        onClick={handleBulkDetach}
                        className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-rose-500 to-rose-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60"
                    >
                        <LogOut className="h-3.5 w-3.5" />
                        {bulkDetaching ? 'Melepas...' : 'Lepas dari Proyek'}
                    </button>
                    <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        aria-label="Batalkan pilihan"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}

            {/* TAB 2: ALOKASI PEKERJA */}
            {subTab === 'allocation' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                                <ArrowLeftRight className="h-4 w-4" />
                            </span>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Pool Pekerja Standby &amp; Lintas Proyek</h3>
                                <p className="text-[11px] text-slate-500">
                                    Mobilisasi cepat pekerja dari Master Data langsung ke {projectName}.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="relative">
                                <select
                                    value={roleFilter}
                                    onChange={(e) => setRoleFilter(e.target.value)}
                                    className="h-9 cursor-pointer appearance-none rounded-[8px] border border-slate-200 bg-slate-50 pr-8 pl-3 text-xs font-semibold text-slate-700"
                                >
                                    <option value="all">Semua Role</option>
                                    {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                        <option key={k} value={k}>
                                            {label}
                                        </option>
                                    ))}
                                </select>
                                <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            </div>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari pekerja..."
                                    className="h-9 w-48 rounded-[8px] border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs"
                                />
                            </div>
                        </div>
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
                                        <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                                            Semua pekerja aktif di Master Data sudah tergabung di proyek ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredAllocation.map((w) => (
                                        <tr key={w.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                    {w.code}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900">{w.name}</p>
                                                <p className="text-[11px] text-slate-400">{w.specialty || '-'}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-[6px] border px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        getRoleBadgeClass(w.role_type),
                                                    )}
                                                >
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
                                                        onClick={() => openExistingAssignModal(w)}
                                                        className="rounded-[8px] border border-slate-200 px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                                    >
                                                        Atur Tarif
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => quickMobilize(w)}
                                                        className="inline-flex items-center gap-1 rounded-[8px] bg-[#1D4ED8] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1E40AF]"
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

            {/* TAB 3: REKAP & DASHBOARD (Gambar Ref 3) */}
            {subTab === 'recap' && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Left: Komposisi Peran */}
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-8">
                        <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                                <PieChart className="h-4.5 w-4.5" />
                            </span>
                            <div>
                                <h3 className="text-[15px] font-bold text-slate-900">Komposisi Peran</h3>
                                <p className="text-[11.5px] text-slate-400">{projectName}</p>
                            </div>
                        </div>

                        {roleComposition.length === 0 ? (
                            <p className="py-12 text-center text-xs text-slate-400">
                                Belum ada data kru aktif pada proyek ini.
                            </p>
                        ) : (
                            <>
                                {/* Segmented Multi-Color Gradient Bar */}
                                <div className="mt-5 flex h-6 w-full overflow-hidden rounded-lg bg-slate-100">
                                    {roleComposition.map((r) => (
                                        <div
                                            key={r.role}
                                            onMouseEnter={() => setHoveredRole(r.role)}
                                            onMouseLeave={() => setHoveredRole(null)}
                                            style={{ width: `${r.pct}%` }}
                                            className={cn(
                                                'relative flex h-full cursor-pointer items-center justify-center bg-gradient-to-r text-[10.5px] font-bold text-white transition-all duration-200',
                                                r.colors.bar,
                                                hoveredRole && hoveredRole !== r.role ? 'opacity-45' : 'opacity-100',
                                            )}
                                            title={`${r.role}: ${r.count} Personel (${r.pct.toLocaleString('id-ID')}%) · ${formatRp(r.dailyCost)}/hari`}
                                        >
                                            {r.pct >= 10 && (
                                                <span className="font-num drop-shadow-2xs">
                                                    {r.pct.toLocaleString('id-ID')}%
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Role List Cards */}
                                <div className="mt-5 space-y-2.5">
                                    {roleComposition.map((r) => (
                                        <div
                                            key={r.role}
                                            onMouseEnter={() => setHoveredRole(r.role)}
                                            onMouseLeave={() => setHoveredRole(null)}
                                            className={cn(
                                                'flex items-center justify-between rounded-xl border px-4 py-3.5 transition',
                                                hoveredRole === r.role
                                                    ? 'border-blue-300 bg-blue-50/30'
                                                    : 'border-slate-200/75 bg-white hover:border-slate-300',
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className={cn('h-2.5 w-2.5 shrink-0 rounded-full', r.colors.dot)} />
                                                <div>
                                                    <p className="text-[13px] font-bold text-slate-900">{r.role}</p>
                                                    <p className="text-[11px] text-slate-400">{r.count} Personel</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-num text-[14px] font-bold text-slate-900">
                                                    {canViewFinancials ? formatRp(r.dailyCost) : `${r.pct.toLocaleString('id-ID')}%`}
                                                </p>
                                                <p className="text-[10.5px] text-slate-400">
                                                    {canViewFinancials ? 'Total' : 'Proporsi'}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>

                    {/* Right Column: Status Kontrak + Informasi Operasional */}
                    <div className="space-y-4 lg:col-span-4">
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <FileText className="h-4 w-4" />
                                </span>
                                <h3 className="text-[14px] font-bold text-slate-900">Status Kontrak</h3>
                            </div>

                            <div className="mt-4 space-y-2.5">
                                {contractBreakdown.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-slate-400">Belum ada kru aktif.</p>
                                ) : (
                                    contractBreakdown.map((cb) => (
                                        <div
                                            key={cb.label}
                                            className="flex items-center justify-between rounded-xl border border-slate-200/75 bg-white px-3.5 py-3"
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-blue-600">
                                                    <IdCard className="h-3.5 w-3.5" />
                                                </span>
                                                <span className="text-xs font-semibold text-slate-800">{cb.label}</span>
                                            </div>
                                            <span className="font-num rounded-[7px] bg-violet-50 px-2.5 py-1 text-[11px] font-bold text-violet-700">
                                                {cb.count} Orang
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                            <div className="flex items-center gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                                    <Info className="h-4 w-4" />
                                </span>
                                <h3 className="text-[14px] font-bold text-slate-900">Informasi Operasional</h3>
                            </div>

                            <div className="mt-4 rounded-xl border border-sky-200/80 bg-[#EBF5FF] p-4">
                                <div className="flex items-start gap-2.5">
                                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                                    <div>
                                        <p className="text-xs font-bold text-sky-800">Sinkronisasi Payroll Aktif</p>
                                        <p className="mt-1 text-[11px] leading-relaxed text-sky-700/90">
                                            Perubahan status dan role akan langsung memengaruhi perhitungan beban payroll harian. Pastikan data kehadiran telah divalidasi sebelum melakukan pencairan upah proyek.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ===================== MODAL: TAMBAH PEKERJA BARU KE PROYEK (Gambar Ref 1) ===================== */}
            {addOpen && (
                <div
                    onClick={() => setAddOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <UserPlus className="h-4.5 w-4.5" />
                                </span>
                                <div>
                                    <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                        {assignMode === 'new' ? 'Tambah Pekerja Baru ke Proyek' : 'Atur Tarif & Penugasan Kru'}
                                    </h3>
                                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                                        {assignMode === 'new'
                                            ? `Data pekerja akan tersimpan di Master Data dan otomatis dialokasikan ke proyek ${projectName}.`
                                            : `Sesuaikan peran dan tarif pekerja untuk proyek ${projectName}.`}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setAddOpen(false)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] text-slate-400 transition hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitAdd} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                                {assignMode === 'new' ? (
                                    <>
                                        {/* Card 1: Identitas Pekerja */}
                                        <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                            <div className="flex items-center justify-between">
                                                <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                                    <IdCard className="h-4 w-4 text-violet-500" />
                                                    Identitas Pekerja
                                                </span>
                                                <span
                                                    className={cn(
                                                        'rounded-[6px] px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        addReqMissing === 0
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-violet-50 text-violet-700',
                                                    )}
                                                >
                                                    {addReqMissing === 0 ? 'Lengkap' : `${addReqMissing} wajib diisi`}
                                                </span>
                                            </div>

                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Kode / ID (Otomatis)</label>
                                                <input
                                                    type="text"
                                                    disabled
                                                    value={nextWorkerCode}
                                                    className={cn(FORM_DISABLED_CLASS, 'font-mono text-slate-700')}
                                                />
                                                <p className="mt-1 text-[10.5px] text-slate-400">
                                                    Format diatur di Pengaturan Master Data
                                                </p>
                                            </div>

                                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>
                                                        Nama Lengkap <span className="text-rose-500">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={addForm.data.name}
                                                        onChange={(e) => addForm.setData('name', e.target.value)}
                                                        placeholder="Contoh: Ahmad Subarjo"
                                                        className={FORM_CONTROL_CLASS}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>Penempatan Proyek</label>
                                                    <input
                                                        type="text"
                                                        disabled
                                                        value={projectName}
                                                        className={FORM_DISABLED_CLASS}
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>
                                                        Role Pekerjaan <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <select
                                                            required
                                                            value={addForm.data.role_type}
                                                            onChange={(e) => {
                                                                const rt = e.target.value;
                                                                addForm.setData((prev) => ({
                                                                    ...prev,
                                                                    role_type: rt,
                                                                    role_in_project: WORKER_ROLE_LABELS[rt] ?? rt,
                                                                }));
                                                            }}
                                                            className={FORM_SELECT_CLASS}
                                                        >
                                                            {Object.entries(WORKER_ROLE_LABELS).map(([k, label]) => (
                                                                <option key={k} value={k}>
                                                                    {label}
                                                                </option>
                                                            ))}
                                                        </select>
                                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>
                                                        Tipe Gaji <span className="text-rose-500">*</span>
                                                    </label>
                                                    <div className="relative">
                                                        <select
                                                            required
                                                            value={addForm.data.pay_cycle}
                                                            onChange={(e) => {
                                                                addForm.clearErrors('pay_cycle');
                                                                addForm.setData('pay_cycle', e.target.value as '' | 'daily' | 'monthly');
                                                            }}
                                                            className={FORM_SELECT_CLASS}
                                                        >
                                                            <option value="">Pilih tipe gaji...</option>
                                                            <option value="daily">Mingguan (berdasarkan kehadiran)</option>
                                                            <option value="monthly">Bulanan (tetap)</option>
                                                        </select>
                                                        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                    </div>
                                                    {addForm.errors.pay_cycle && (
                                                        <p className="mt-1 text-[10.5px] font-medium text-rose-600">
                                                            {addForm.errors.pay_cycle}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {addForm.data.pay_cycle !== '' && (
                                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                    <div>
                                                        <label className={FORM_LABEL_CLASS}>
                                                            {addForm.data.pay_cycle === 'monthly'
                                                                ? 'Gaji Bulanan (Rp)'
                                                                : 'Tarif Upah Harian (Rp)'}
                                                        </label>
                                                        <RupiahInput
                                                            min={0}
                                                            value={addForm.data.daily_rate}
                                                            onValueChange={(val) => addForm.setData('daily_rate', val)}
                                                            className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className={FORM_LABEL_CLASS}>Tarif Lembur / Jam (Rp)</label>
                                                        <RupiahInput
                                                            min={0}
                                                            value={addForm.data.overtime_hourly_rate}
                                                            onValueChange={(val) => addForm.setData('overtime_hourly_rate', val)}
                                                            className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Status Kontrak</label>
                                                <div className="relative">
                                                    <select
                                                        value={addForm.data.employment_type}
                                                        onChange={(e) =>
                                                            addForm.setData('employment_type', e.target.value as 'harian' | 'tetap' | 'kontrak')
                                                        }
                                                        className={FORM_SELECT_CLASS}
                                                    >
                                                        <option value="harian">Pekerja Tidak Tetap</option>
                                                        <option value="tetap">Pekerja Tetap</option>
                                                        <option value="kontrak">Kontrak Proyek</option>
                                                    </select>
                                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Card 2: Informasi Payroll & Pajak */}
                                        <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                            <div className="flex items-center justify-between">
                                                <span className="inline-flex items-center gap-2 text-[13px] font-bold text-slate-800">
                                                    <Receipt className="h-4 w-4 text-emerald-600" />
                                                    Informasi Payroll &amp; Pajak
                                                </span>
                                                <span className="rounded-[6px] bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-500">
                                                    Opsional
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>Nama Bank</label>
                                                    <input
                                                        type="text"
                                                        value={addForm.data.bank_name}
                                                        onChange={(e) => addForm.setData('bank_name', e.target.value)}
                                                        placeholder="Contoh: BCA / Mandiri"
                                                        className={FORM_CONTROL_CLASS}
                                                    />
                                                </div>
                                                <div>
                                                    <label className={FORM_LABEL_CLASS}>Nomor Rekening</label>
                                                    <input
                                                        type="text"
                                                        value={addForm.data.bank_account}
                                                        onChange={(e) => addForm.setData('bank_account', e.target.value)}
                                                        placeholder="Masukkan nomor rekening"
                                                        className={FORM_CONTROL_CLASS}
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className={cn(FORM_LABEL_CLASS, 'inline-flex items-center gap-1')}>
                                                    Status PTKP (Kewajiban Pajak)
                                                    <Info className="h-3.5 w-3.5 text-slate-400" />
                                                </label>
                                                <div className="relative">
                                                    <select
                                                        value={addForm.data.ptkp_status}
                                                        onChange={(e) => addForm.setData('ptkp_status', e.target.value)}
                                                        className={FORM_SELECT_CLASS}
                                                    >
                                                        {Object.entries(PTKP_LABELS).map(([code, label]) => (
                                                            <option key={code} value={code}>
                                                                {label}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>Pilih Pekerja *</label>
                                            <div className="relative">
                                                <select
                                                    required
                                                    value={addForm.data.worker_id}
                                                    onChange={(e) => {
                                                        const found = masterWorkers.find((w) => String(w.id) === e.target.value);
                                                        addForm.setData((prev) => ({
                                                            ...prev,
                                                            worker_id: e.target.value,
                                                            role_in_project: found ? (WORKER_ROLE_LABELS[found.role_type] ?? 'Tukang') : prev.role_in_project,
                                                            daily_rate: found ? found.daily_rate : prev.daily_rate,
                                                            overtime_hourly_rate: found ? found.overtime_hourly_rate : prev.overtime_hourly_rate,
                                                        }));
                                                    }}
                                                    className={FORM_SELECT_CLASS}
                                                >
                                                    {availableMasterWorkers.map((w) => (
                                                        <option key={w.id} value={w.id}>
                                                            {w.code} · {w.name} ({WORKER_ROLE_LABELS[w.role_type] ?? w.role_type})
                                                        </option>
                                                    ))}
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Peran di Proyek</label>
                                                <input
                                                    type="text"
                                                    value={addForm.data.role_in_project}
                                                    onChange={(e) => addForm.setData('role_in_project', e.target.value)}
                                                    className={FORM_CONTROL_CLASS}
                                                />
                                            </div>
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Tanggal Masuk</label>
                                                <ConstructionDatePicker
                                                    value={addForm.data.joined_at}
                                                    onChange={(val) => addForm.setData('joined_at', val)}
                                                    className={FORM_CONTROL_CLASS}
                                                />
                                            </div>
                                        </div>
                                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Tarif Harian Proyek</label>
                                                <RupiahInput
                                                    min={0}
                                                    value={addForm.data.daily_rate}
                                                    onValueChange={(val) => addForm.setData('daily_rate', val)}
                                                    className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                                />
                                            </div>
                                            <div>
                                                <label className={FORM_LABEL_CLASS}>Tarif Lembur / Jam</label>
                                                <RupiahInput
                                                    min={0}
                                                    value={addForm.data.overtime_hourly_rate}
                                                    onValueChange={(val) => addForm.setData('overtime_hourly_rate', val)}
                                                    className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="mx-6 mt-1 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                {assignMode === 'new' ? (
                                    <div className="flex items-center gap-2.5 text-[12px] font-medium text-slate-600">
                                        <ProgressRing done={addReqFilled} total={3} />
                                        <span>
                                            <strong className="text-slate-900">{addReqFilled} dari 3</strong> isian wajib terisi
                                        </span>
                                    </div>
                                ) : (
                                    <span className="text-[11.5px] text-slate-500">Alokasi kru dari Master Data</span>
                                )}
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setAddOpen(false)}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                                    >
                                        <X className="h-3.5 w-3.5 text-rose-500" />
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={addForm.processing}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60"
                                    >
                                        {assignMode === 'new' ? 'Daftarkan & Tempatkan' : 'Simpan Penugasan'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: EDIT TARIF & PERAN KRU */}
            {editing && (
                <div
                    onClick={() => setEditing(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-center justify-between px-6 pt-5 pb-4">
                            <h3 className="text-[16px] font-semibold tracking-tight text-slate-900">
                                Edit Kru — {editing.name}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setEditing(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitEdit}>
                            <div className="px-6 pb-4">
                                <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    <div>
                                        <label className={FORM_LABEL_CLASS}>Peran di Proyek</label>
                                        <input
                                            type="text"
                                            value={editForm.data.role_in_project}
                                            onChange={(e) => editForm.setData('role_in_project', e.target.value)}
                                            className={FORM_CONTROL_CLASS}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>Tarif Harian</label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={editForm.data.daily_rate}
                                                onValueChange={(val) => editForm.setData('daily_rate', val)}
                                                className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                            />
                                        </div>
                                        <div>
                                            <label className={FORM_LABEL_CLASS}>Lembur / Jam</label>
                                            <RupiahInput
                                                min={0}
                                                value={editForm.data.overtime_hourly_rate}
                                                onValueChange={(val) => editForm.setData('overtime_hourly_rate', val)}
                                                className={cn(FORM_CONTROL_CLASS, 'font-semibold text-slate-900')}
                                            />
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between rounded-[8px] border border-slate-200/70 bg-[#EEF2F6]/70 px-3.5 py-2.5">
                                        <span className="text-xs font-semibold text-slate-700">Status Aktif di Proyek</span>
                                        <input
                                            type="checkbox"
                                            checked={editForm.data.is_active}
                                            onChange={(e) => editForm.setData('is_active', e.target.checked)}
                                            className="h-4 w-4 rounded border-slate-300 text-blue-600"
                                        />
                                    </div>
                                    <div>
                                        <label className={FORM_LABEL_CLASS}>Catatan</label>
                                        <input
                                            type="text"
                                            value={editForm.data.notes}
                                            onChange={(e) => editForm.setData('notes', e.target.value)}
                                            className={FORM_CONTROL_CLASS}
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="mx-6 mb-5 flex items-center justify-end gap-2 rounded-[12px] border border-slate-200/75 bg-white/85 px-4 py-2.5 shadow-2xs">
                                <button
                                    type="button"
                                    onClick={() => setEditing(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={editForm.processing}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                                >
                                    <Check className="h-3.5 w-3.5" />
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
