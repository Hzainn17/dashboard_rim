import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Banknote,
    Calendar,
    Check,
    Clock,
    Database,
    Download,
    Eye,
    FileText,
    Pencil,
    Receipt,
    Search,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import {
    ProjectWorkerRow,
    SimpleAccountOption,
    WagePayrollRow,
    WorkerAdvanceRow,
    WorkerAttendanceRow,
} from './types';

interface ProjectPayrollTabProps {
    projectId: number;
    projectName: string;
    todayIso: string;
    projectWorkers: ProjectWorkerRow[];
    workerAttendances: WorkerAttendanceRow[];
    workerAdvances: WorkerAdvanceRow[];
    wagePayrolls: WagePayrollRow[];
    accounts: SimpleAccountOption[];
    onBackToHub: () => void;
}

type PayrollSubTab = 'weekly' | 'kasbon' | 'payout' | 'history';

interface PayoutDraftItem {
    selected: boolean;
    worker_id: number;
    worker_name: string;
    role_label: string;
    h: number;
    s: number;
    i: number;
    a: number;
    days_worked: number;
    overtime_hours: number;
    base_wage: number;
    overtime_wage: number;
    bonus_amount: number;
    pph21_amount: number;
    other_deduction: number;
    open_kasbon: number;
    kasbon_deduction: number;
    notes: string;
}

function shiftDate(iso: string, deltaDays: number): string {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
}

const CYCLE_LABELS: Record<string, string> = {
    weekly: 'Mingguan',
    biweekly: '2 Mingguan',
    monthly: 'Bulanan',
};

export function ProjectPayrollTab({
    projectId,
    projectName,
    todayIso,
    projectWorkers,
    workerAttendances,
    workerAdvances,
    wagePayrolls,
    accounts,
    onBackToHub,
}: ProjectPayrollTabProps) {
    const [subTab, setSubTab] = useState<PayrollSubTab>('weekly');
    const [periodStart, setPeriodStart] = useState(shiftDate(todayIso, -6));
    const [periodEnd, setPeriodEnd] = useState(todayIso);
    const [paymentDate, setPaymentDate] = useState(todayIso);
    const [cycleType, setCycleType] = useState('weekly');
    const [accountId, setAccountId] = useState(accounts[0]?.id ? String(accounts[0].id) : '');
    const [payrollNotes, setPayrollNotes] = useState('');
    const [kasbonSearch, setKasbonSearch] = useState('');
    const [kasbonModalOpen, setKasbonModalOpen] = useState(false);
    const [detailPayrollId, setDetailPayrollId] = useState<number | null>(null);
    const [editingItem, setEditingItem] = useState<WagePayrollRow['items'][number] | null>(null);
    const [submittingPayroll, setSubmittingPayroll] = useState(false);

    const detailPayroll = useMemo(
        () => wagePayrolls.find((p) => p.id === detailPayrollId) ?? null,
        [wagePayrolls, detailPayrollId],
    );

    const itemEditForm = useForm({
        days_worked: 0,
        overtime_hours: 0,
        base_wage: 0,
        overtime_wage: 0,
        bonus_amount: 0,
        pph21_amount: 0,
        other_deduction: 0,
        notes: '',
    });

    const openEditPayrollItem = (item: WagePayrollRow['items'][number]) => {
        itemEditForm.clearErrors();
        itemEditForm.setData({
            days_worked: Number(item.days_worked || 0),
            overtime_hours: Number(item.overtime_hours || 0),
            base_wage: Number(item.base_wage || 0),
            overtime_wage: Number(item.overtime_wage || 0),
            bonus_amount: Number(item.bonus_amount || 0),
            pph21_amount: Number(item.pph21_amount ?? 0),
            other_deduction: Number(item.other_deduction ?? 0),
            notes: item.notes ?? '',
        });
        setEditingItem(item);
    };

    const submitEditPayrollItem = (e: React.FormEvent) => {
        e.preventDefault();
        if (!detailPayroll || !editingItem) return;
        itemEditForm.put(
            route('construction.projects.payrolls.items.update', [projectId, detailPayroll.id, editingItem.id]),
            {
                preserveScroll: true,
                onSuccess: () => setEditingItem(null),
            },
        );
    };

    const editItemGross =
        (Number(itemEditForm.data.base_wage) || 0) +
        (Number(itemEditForm.data.overtime_wage) || 0) +
        (Number(itemEditForm.data.bonus_amount) || 0);
    const editItemNet =
        editItemGross -
        (Number(itemEditForm.data.pph21_amount) || 0) -
        (Number(itemEditForm.data.other_deduction) || 0) -
        (editingItem ? Number(editingItem.kasbon_deduction || 0) : 0);

    const buildDrafts = (startIso: string, endIso: string): PayoutDraftItem[] => {
        const grouped = new Map<
            number,
            { h: number; s: number; i: number; a: number; days: number; ot: number; baseWage: number; otWage: number; ded: number; name: string }
        >();

        workerAttendances
            .filter((att) => att.attendance_date >= startIso && att.attendance_date <= endIso)
            .forEach((att) => {
                const cur = grouped.get(att.worker_id) ?? {
                    h: 0,
                    s: 0,
                    i: 0,
                    a: 0,
                    days: 0,
                    ot: 0,
                    baseWage: 0,
                    otWage: 0,
                    ded: 0,
                    name: att.worker_name,
                };
                if (att.status === 'present' || att.status === 'half_day') {
                    cur.h++;
                } else if (att.status === 'sick') {
                    cur.s++;
                } else if (att.status === 'permit') {
                    cur.i++;
                } else {
                    cur.a++;
                }
                cur.days += att.day_fraction;
                cur.ot += att.overtime_hours;
                cur.baseWage += att.base_wage;
                cur.otWage += att.overtime_wage;
                cur.ded += att.deduction_amount ?? 0;
                grouped.set(att.worker_id, cur);
            });

        const pwMap = new Map(projectWorkers.map((pw) => [pw.worker_id, pw]));
        const workerIds = new Set<number>([...Array.from(grouped.keys()), ...projectWorkers.map((pw) => pw.worker_id)]);

        return Array.from(workerIds)
            .map((wid) => {
                const pw = pwMap.get(wid);
                const g = grouped.get(wid);
                const baseWage = g?.baseWage ?? 0;
                const otWage = g?.otWage ?? 0;
                const otherDed = g?.ded ?? 0;
                const openKasbon = pw?.unpaid_kasbon ?? 0;
                const availForKasbon = Math.max(0, baseWage + otWage - otherDed);
                const suggestedKasbon = Math.min(openKasbon, availForKasbon);

                return {
                    selected: baseWage + otWage > 0,
                    worker_id: wid,
                    worker_name: pw?.name ?? g?.name ?? 'Pekerja',
                    role_label: pw?.role_in_project ?? 'Pekerja',
                    h: g?.h ?? 0,
                    s: g?.s ?? 0,
                    i: g?.i ?? 0,
                    a: g?.a ?? 0,
                    days_worked: Math.round((g?.days ?? 0) * 100) / 100,
                    overtime_hours: Math.round((g?.ot ?? 0) * 100) / 100,
                    base_wage: baseWage,
                    overtime_wage: otWage,
                    bonus_amount: 0,
                    pph21_amount: 0,
                    other_deduction: otherDed,
                    open_kasbon: openKasbon,
                    kasbon_deduction: suggestedKasbon,
                    notes: '',
                };
            })
            .filter((item) => item.h + item.s + item.i + item.a > 0 || item.open_kasbon > 0 || item.base_wage > 0);
    };

    const [draftItems, setDraftItems] = useState<PayoutDraftItem[]>(() => buildDrafts(periodStart, periodEnd));

    const refreshRange = (startIso: string, endIso: string) => {
        setPeriodStart(startIso);
        setPeriodEnd(endIso);
        setDraftItems(buildDrafts(startIso, endIso));
    };

    const updateDraftItem = (idx: number, patch: Partial<PayoutDraftItem>) => {
        setDraftItems((prev) =>
            prev.map((row, i) => {
                if (i !== idx) {
                    return row;
                }
                const next = { ...row, ...patch };
                const gross = next.base_wage + next.overtime_wage + next.bonus_amount;
                next.pph21_amount = Math.max(0, Math.min(next.pph21_amount, gross));
                next.other_deduction = Math.max(0, Math.min(next.other_deduction, Math.max(0, gross - next.pph21_amount)));
                const afterTax = Math.max(0, gross - next.pph21_amount - next.other_deduction);
                next.kasbon_deduction = Math.max(0, Math.min(next.kasbon_deduction, afterTax, next.open_kasbon));
                return next;
            }),
        );
    };

    const kasbonForm = useForm({
        worker_id: projectWorkers[0]?.worker_id ? String(projectWorkers[0].worker_id) : '',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        advance_date: todayIso,
        amount: 0,
        notes: '',
    });

    const totalOpenKasbon = useMemo(
        () => workerAdvances.reduce((s, a) => s + a.remaining_amount, 0),
        [workerAdvances],
    );
    const totalOvertimePaid = useMemo(
        () => draftItems.reduce((s, d) => s + d.overtime_wage, 0),
        [draftItems],
    );
    const totalNetHistory = useMemo(
        () => wagePayrolls.reduce((s, p) => s + p.net_paid_total, 0),
        [wagePayrolls],
    );

    const payoutSummary = useMemo(() => {
        let gross = 0;
        let deductions = 0;
        let net = 0;
        let selectedCount = 0;
        draftItems.forEach((it) => {
            if (!it.selected) {
                return;
            }
            const g = it.base_wage + it.overtime_wage + it.bonus_amount;
            if (g <= 0) {
                return;
            }
            selectedCount++;
            const d = it.pph21_amount + it.other_deduction + it.kasbon_deduction;
            gross += g;
            deductions += d;
            net += Math.max(0, g - d);
        });
        return { gross, deductions, net, selectedCount };
    }, [draftItems]);

    const weeklySummary = useMemo(() => {
        return draftItems.reduce(
            (acc, d) => ({
                base: acc.base + d.base_wage,
                ot: acc.ot + d.overtime_wage,
                ded: acc.ded + d.other_deduction,
                total: acc.total + Math.max(0, d.base_wage + d.overtime_wage - d.other_deduction),
            }),
            { base: 0, ot: 0, ded: 0, total: 0 },
        );
    }, [draftItems]);

    const filteredKasbon = useMemo(() => {
        const q = kasbonSearch.trim().toLowerCase();
        if (!q) {
            return workerAdvances;
        }
        return workerAdvances.filter(
            (a) =>
                a.worker_name.toLowerCase().includes(q) ||
                a.ref_no.toLowerCase().includes(q) ||
                (a.notes || '').toLowerCase().includes(q),
        );
    }, [workerAdvances, kasbonSearch]);

    const submitPayout = () => {
        const items = draftItems
            .filter((it) => it.selected && it.base_wage + it.overtime_wage + it.bonus_amount > 0)
            .map((it) => ({
                worker_id: it.worker_id,
                days_worked: it.days_worked,
                overtime_hours: it.overtime_hours,
                base_wage: it.base_wage,
                overtime_wage: it.overtime_wage,
                bonus_amount: it.bonus_amount,
                pph21_amount: it.pph21_amount,
                other_deduction: it.other_deduction,
                kasbon_deduction: it.kasbon_deduction,
                notes: it.notes || null,
            }));

        if (items.length === 0 || !accountId) {
            return;
        }

        setSubmittingPayroll(true);
        router.post(
            route('construction.projects.payrolls.store', projectId),
            {
                period_start: periodStart,
                period_end: periodEnd,
                payment_date: paymentDate,
                cycle_type: cycleType,
                account_id: accountId,
                notes: payrollNotes || null,
                items,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setPayrollNotes('');
                    setSubTab('history');
                },
                onFinish: () => setSubmittingPayroll(false),
            },
        );
    };

    const submitKasbon = (e: React.FormEvent) => {
        e.preventDefault();
        kasbonForm.post(route('construction.projects.advances.store', projectId), {
            preserveScroll: true,
            onSuccess: () => {
                setKasbonModalOpen(false);
                kasbonForm.setData({
                    worker_id: projectWorkers[0]?.worker_id ? String(projectWorkers[0].worker_id) : '',
                    account_id: accounts[0]?.id ? String(accounts[0].id) : '',
                    advance_date: todayIso,
                    amount: 0,
                    notes: '',
                });
            },
        });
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
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Upah Pekerja</h1>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-[13px]">
                        Upah, lembur, kasbon, dan pencairan gaji pekerja.
                    </p>
                </div>
            </div>

            {/* 4 Gradient-Tinted KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-rose-200/70 bg-gradient-to-b from-rose-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-100 text-rose-500">
                                <FileText className="h-3.5 w-3.5" />
                            </span>
                            Tunggakan Upah
                        </div>
                        <span className="rounded-full border border-rose-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Accrual
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(weeklySummary.total)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Kewajiban upah belum cair</p>
                </div>

                <div className="rounded-2xl border border-amber-200/70 bg-gradient-to-b from-amber-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                                <Wallet className="h-3.5 w-3.5" />
                            </span>
                            Saldo Kasbon
                        </div>
                        <span className="rounded-full border border-amber-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Ledger
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(totalOpenKasbon)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Total pinjaman tim aktif</p>
                </div>

                <div className="rounded-2xl border border-sky-200/70 bg-gradient-to-b from-sky-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                                <Clock className="h-3.5 w-3.5" />
                            </span>
                            Biaya Lembur
                        </div>
                        <span className="rounded-full border border-sky-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Operational
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(totalOvertimePaid)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Akumulasi biaya tambahan</p>
                </div>

                <div className="rounded-2xl border border-emerald-200/70 bg-gradient-to-b from-emerald-50/90 via-white to-white p-5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
                                <Banknote className="h-3.5 w-3.5" />
                            </span>
                            Siap Cair (Net)
                        </div>
                        <span className="rounded-full border border-emerald-200/80 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Ready
                        </span>
                    </div>
                    <p className="font-num mt-3 text-[22px] font-bold tracking-tight text-slate-900">
                        {formatRp(subTab === 'history' ? totalNetHistory : payoutSummary.net)}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">Estimasi dana bersih</p>
                </div>
            </div>

            {/* 4-Tab Bar + Catat Kasbon */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                    {(
                        [
                            { id: 'weekly', label: 'Rekap Mingguan' },
                            { id: 'kasbon', label: 'Kasbon' },
                            { id: 'payout', label: 'Penggajian' },
                            { id: 'history', label: 'Riwayat' },
                        ] as Array<{ id: PayrollSubTab; label: string }>
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setSubTab(t.id);
                                if (t.id === 'payout' || t.id === 'weekly') {
                                    setDraftItems(buildDrafts(periodStart, periodEnd));
                                }
                            }}
                            className={cn(
                                'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                                subTab === t.id
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900',
                            )}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    onClick={() => setKasbonModalOpen(true)}
                    disabled={projectWorkers.length === 0 || accounts.length === 0}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 text-xs font-semibold text-amber-800 shadow-2xs transition hover:bg-amber-100 disabled:opacity-40"
                >
                    <Wallet className="h-3.5 w-3.5" />
                    + Catat Kasbon
                </button>
            </div>

            {/* TAB 1: REKAP MINGGUAN */}
            {subTab === 'weekly' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <Calendar className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-bold text-slate-900">
                                Rekapitulasi Kehadiran Mingguan
                            </h2>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                {projectName}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex flex-wrap items-center gap-1.5">
                                <ConstructionDatePicker
                                    compact
                                    value={periodStart}
                                    onChange={(val) => refreshRange(val, periodEnd)}
                                    ariaLabel="Mulai periode mingguan"
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700"
                                />
                                <span className="text-xs text-slate-400">–</span>
                                <ConstructionDatePicker
                                    compact
                                    value={periodEnd}
                                    onChange={(val) => refreshRange(periodStart, val)}
                                    ariaLabel="Akhir periode mingguan"
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => setSubTab('payout')}
                                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                            >
                                Lanjut Penggajian <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Nama Pekerja</th>
                                    <th className="px-3 py-3">Role</th>
                                    <th className="px-3 py-3">Rekap Kehadiran</th>
                                    <th className="px-3 py-3 text-right">Gaji Pokok</th>
                                    <th className="px-3 py-3 text-right">Lembur</th>
                                    <th className="px-3 py-3 text-right">Potongan</th>
                                    <th className="px-5 py-3 text-right">Total Upah</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {draftItems.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-5 py-20 text-center">
                                            <Database className="mx-auto h-9 w-9 text-slate-300" />
                                            <p className="mt-3 text-sm font-bold text-slate-700">Tidak Ada Data</p>
                                            <p className="mx-auto mt-1 max-w-xs text-xs text-slate-400">
                                                Tidak ditemukan data kehadiran pekerja pada proyek dan periode terpilih.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    draftItems.map((d) => (
                                        <tr key={d.worker_id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3 font-semibold text-slate-900">{d.worker_name}</td>
                                            <td className="px-3 py-3 text-slate-500">{d.role_label}</td>
                                            <td className="px-3 py-3">
                                                <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                                                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-700">H:{d.h}</span>
                                                    <span className="rounded bg-violet-50 px-1.5 py-0.5 text-violet-700">S:{d.s}</span>
                                                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-700">I:{d.i}</span>
                                                    <span className="rounded bg-rose-50 px-1.5 py-0.5 text-rose-700">A:{d.a}</span>
                                                </div>
                                            </td>
                                            <td className="font-num px-3 py-3 text-right">{formatRp(d.base_wage)}</td>
                                            <td className="font-num px-3 py-3 text-right">{formatRp(d.overtime_wage)}</td>
                                            <td className="font-num px-3 py-3 text-right text-rose-600">
                                                {d.other_deduction > 0 ? `-${formatRp(d.other_deduction)}` : 'Rp 0'}
                                            </td>
                                            <td className="font-num px-5 py-3 text-right font-bold text-slate-900">
                                                {formatRp(Math.max(0, d.base_wage + d.overtime_wage - d.other_deduction))}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            {draftItems.length > 0 && (
                                <tfoot>
                                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <td colSpan={3} className="px-5 py-3">TOTAL PERIODE</td>
                                        <td className="font-num px-3 py-3 text-right">{formatRp(weeklySummary.base)}</td>
                                        <td className="font-num px-3 py-3 text-right">{formatRp(weeklySummary.ot)}</td>
                                        <td className="font-num px-3 py-3 text-right text-rose-700">
                                            {weeklySummary.ded > 0 ? `-${formatRp(weeklySummary.ded)}` : 'Rp 0'}
                                        </td>
                                        <td className="font-num px-5 py-3 text-right text-sm text-[#0F3278]">
                                            {formatRp(weeklySummary.total)}
                                        </td>
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: KASBON */}
            {subTab === 'kasbon' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                                <Wallet className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-bold text-slate-900">Buku Kasbon Pekerja</h3>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                                {workerAdvances.length} Catatan
                            </span>
                        </div>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={kasbonSearch}
                                onChange={(e) => setKasbonSearch(e.target.value)}
                                placeholder="Cari nama atau kode..."
                                className="h-9 w-52 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs outline-none focus:border-blue-400 focus:bg-white"
                            />
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Kode</th>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Nama Pekerja</th>
                                    <th className="px-4 py-3">Sumber Dana</th>
                                    <th className="px-4 py-3 text-right">Nominal</th>
                                    <th className="px-4 py-3 text-right">Sisa Kasbon</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredKasbon.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-5 py-16 text-center">
                                            <Database className="mx-auto h-9 w-9 text-slate-300" />
                                            <p className="mt-3 text-sm font-bold text-slate-700">Tidak Ada Data</p>
                                            <p className="mt-1 text-xs text-slate-400">Belum ada catatan kasbon pekerja pada proyek ini.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredKasbon.map((adv) => (
                                        <tr key={adv.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                                                    {adv.ref_no}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{adv.advance_date_formatted}</td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900">{adv.worker_name}</p>
                                                {adv.notes && <p className="text-[11px] text-slate-400">{adv.notes}</p>}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{adv.account_name}</td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                {formatRp(adv.amount)}
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-amber-800">
                                                {formatRp(adv.remaining_amount)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={cn(
                                                        'rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                        adv.status === 'settled'
                                                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                            : adv.status === 'partial'
                                                              ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                                                              : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
                                                    )}
                                                >
                                                    {adv.status === 'settled'
                                                        ? 'Lunas'
                                                        : adv.status === 'partial'
                                                          ? 'Sebagian'
                                                          : 'Aktif'}
                                                </span>
                                            </td>
                                            <td className="px-5 py-3 text-right">
                                                <button
                                                    type="button"
                                                    disabled={adv.repaid_amount > 0}
                                                    onClick={() => {
                                                        if (confirm(`Hapus kasbon ${adv.ref_no}?`)) {
                                                            router.delete(
                                                                route('construction.projects.advances.destroy', [projectId, adv.id]),
                                                                { preserveScroll: true },
                                                            );
                                                        }
                                                    }}
                                                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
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

            {/* TAB 3: PENGGAJIAN (INLINE BATCH WORKSTATION) */}
            {subTab === 'payout' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="grid grid-cols-1 gap-3 border-b border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2 lg:grid-cols-5">
                        <div>
                            <label className="text-[10.5px] font-bold text-slate-500 uppercase">Siklus</label>
                            <select
                                value={cycleType}
                                onChange={(e) => setCycleType(e.target.value)}
                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold"
                            >
                                <option value="weekly">Mingguan</option>
                                <option value="biweekly">2 Mingguan</option>
                                <option value="monthly">Bulanan</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-[10.5px] font-bold text-slate-500 uppercase">Periode Mulai</label>
                            <ConstructionDatePicker
                                value={periodStart}
                                onChange={(val) => refreshRange(val, periodEnd)}
                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                            />
                        </div>
                        <div>
                            <label className="text-[10.5px] font-bold text-slate-500 uppercase">Periode Akhir</label>
                            <ConstructionDatePicker
                                value={periodEnd}
                                onChange={(val) => refreshRange(periodStart, val)}
                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                            />
                        </div>
                        <div>
                            <label className="text-[10.5px] font-bold text-slate-500 uppercase">Tanggal Bayar</label>
                            <ConstructionDatePicker
                                value={paymentDate}
                                onChange={setPaymentDate}
                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                            />
                        </div>
                        <div>
                            <label className="text-[10.5px] font-bold text-slate-500 uppercase">Sumber Dana</label>
                            <select
                                value={accountId}
                                onChange={(e) => setAccountId(e.target.value)}
                                className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                            >
                                {accounts.map((acc) => (
                                    <option key={acc.id} value={acc.id}>
                                        {acc.code} · {acc.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="w-10 px-4 py-3">
                                        <input
                                            type="checkbox"
                                            checked={draftItems.length > 0 && draftItems.every((d) => d.selected)}
                                            onChange={(e) =>
                                                setDraftItems((prev) =>
                                                    prev.map((d) => ({ ...d, selected: e.target.checked })),
                                                )
                                            }
                                            className="rounded border-slate-300 text-blue-600"
                                        />
                                    </th>
                                    <th className="px-3 py-3">Nama Pekerja (H/S/I/A)</th>
                                    <th className="px-2 py-3 text-right">Pokok</th>
                                    <th className="px-2 py-3 text-right">Lembur</th>
                                    <th className="px-2 py-3 text-right">Bonus</th>
                                    <th className="px-2 py-3 text-right">PPh 21</th>
                                    <th className="px-2 py-3 text-right">Pot. Lain</th>
                                    <th className="px-2 py-3 text-right">Pot. Kasbon</th>
                                    <th className="px-4 py-3 text-right">Total Gaji</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {draftItems.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="px-5 py-16 text-center">
                                            <Database className="mx-auto h-9 w-9 text-slate-300" />
                                            <p className="mt-3 text-sm font-bold text-slate-700">Tidak Ada Data</p>
                                            <p className="mt-1 text-xs text-slate-400">Tidak ada data absensi atau kasbon pada periode ini.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    draftItems.map((row, idx) => {
                                        const gross = row.base_wage + row.overtime_wage + row.bonus_amount;
                                        const net = Math.max(0, gross - row.pph21_amount - row.other_deduction - row.kasbon_deduction);
                                        return (
                                            <tr key={row.worker_id} className={cn(!row.selected && 'opacity-50')}>
                                                <td className="px-4 py-2.5">
                                                    <input
                                                        type="checkbox"
                                                        checked={row.selected}
                                                        onChange={(e) =>
                                                            updateDraftItem(idx, { selected: e.target.checked })
                                                        }
                                                        className="rounded border-slate-300 text-blue-600"
                                                    />
                                                </td>
                                                <td className="px-3 py-2.5">
                                                    <p className="font-semibold text-slate-900">{row.worker_name}</p>
                                                    <p className="text-[10px] text-slate-400">
                                                        {row.role_label} · H:{row.h} S:{row.s} I:{row.i} A:{row.a}
                                                    </p>
                                                </td>
                                                <td className="px-2 py-2.5 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        value={row.base_wage}
                                                        onValueChange={(val) =>
                                                            updateDraftItem(idx, { base_wage: val })
                                                        }
                                                        className="h-8 w-28 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                    />
                                                </td>
                                                <td className="px-2 py-2.5 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        value={row.overtime_wage}
                                                        onValueChange={(val) =>
                                                            updateDraftItem(idx, { overtime_wage: val })
                                                        }
                                                        className="h-8 w-28 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                    />
                                                </td>
                                                <td className="px-2 py-2.5 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        value={row.bonus_amount}
                                                        onValueChange={(val) =>
                                                            updateDraftItem(idx, { bonus_amount: val })
                                                        }
                                                        className="h-8 w-28 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                    />
                                                </td>
                                                <td className="px-2 py-2.5 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        value={row.pph21_amount}
                                                        onValueChange={(val) =>
                                                            updateDraftItem(idx, { pph21_amount: val })
                                                        }
                                                        className="h-8 w-28 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                    />
                                                </td>
                                                <td className="px-2 py-2.5 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        value={row.other_deduction}
                                                        onValueChange={(val) =>
                                                            updateDraftItem(idx, { other_deduction: val })
                                                        }
                                                        className="h-8 w-28 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                    />
                                                </td>
                                                <td className="px-2 py-2.5 text-right">
                                                    <RupiahInput
                                                        min={0}
                                                        max={row.open_kasbon}
                                                        value={row.kasbon_deduction}
                                                        onValueChange={(val) =>
                                                            updateDraftItem(idx, { kasbon_deduction: val })
                                                        }
                                                        title={`Sisa kasbon: ${formatRp(row.open_kasbon)}`}
                                                        className="h-8 w-28 rounded-lg border border-rose-200 px-2 text-right text-xs font-semibold text-rose-700"
                                                    />
                                                </td>
                                                <td className="font-num px-4 py-2.5 text-right font-bold text-emerald-700">
                                                    {formatRp(net)}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/40 p-4 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-1 flex-wrap items-center gap-4 text-xs">
                            <input
                                type="text"
                                value={payrollNotes}
                                onChange={(e) => setPayrollNotes(e.target.value)}
                                placeholder="Catatan pencairan (opsional)..."
                                className="h-9 w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3.5 text-xs"
                            />
                            <span>
                                Total Upah: <strong className="font-num">{formatRp(payoutSummary.gross)}</strong>
                            </span>
                            <span className="text-rose-700">
                                Potongan: <strong className="font-num">-{formatRp(payoutSummary.deductions)}</strong>
                            </span>
                            <span className="text-emerald-800">
                                Pencairan Bersih ({payoutSummary.selectedCount} org):{' '}
                                <strong className="font-num text-sm">{formatRp(payoutSummary.net)}</strong>
                            </span>
                        </div>
                        <button
                            type="button"
                            disabled={submittingPayroll || payoutSummary.selectedCount === 0 || !accountId}
                            onClick={submitPayout}
                            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-6 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                        >
                            <Banknote className="h-4 w-4" />
                            {submittingPayroll ? 'Memproses...' : 'Cairkan & Catat ke Kas'}
                        </button>
                    </div>
                </div>
            )}

            {/* TAB 4: RIWAYAT */}
            {subTab === 'history' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                    <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 px-5 py-4">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                            <FileText className="h-4 w-4" />
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">Riwayat Pembayaran Upah</h3>
                        <span className="rounded-lg bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                            {wagePayrolls.length} Voucher
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Voucher</th>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Periode</th>
                                    <th className="px-4 py-3 text-right">Upah Kotor</th>
                                    <th className="px-4 py-3 text-right">PPh 21 / Lain</th>
                                    <th className="px-4 py-3 text-right">Pot. Kasbon</th>
                                    <th className="px-4 py-3 text-right">Upah Bersih</th>
                                    <th className="px-4 py-3">Rekening</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {wagePayrolls.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="px-5 py-16 text-center">
                                            <Database className="mx-auto h-9 w-9 text-slate-300" />
                                            <p className="mt-3 text-sm font-bold text-slate-700">Tidak Ada Data</p>
                                            <p className="mt-1 text-xs text-slate-400">Belum ada riwayat pembayaran upah pada proyek ini.</p>
                                        </td>
                                    </tr>
                                ) : (
                                    wagePayrolls.map((pay) => (
                                        <tr key={pay.id} className="transition hover:bg-slate-50/60">
                                            <td className="px-5 py-3">
                                                <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-[#12203B]">
                                                    {pay.ref_no}
                                                </span>
                                                <p className="mt-0.5 text-[10.5px] text-slate-400">
                                                    {CYCLE_LABELS[pay.cycle_type] ?? 'Mingguan'} · {pay.items.length} org
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-slate-700">{pay.payment_date_formatted}</td>
                                            <td className="px-4 py-3 text-slate-600">{pay.period_label}</td>
                                            <td className="font-num px-4 py-3 text-right">{formatRp(pay.gross_total)}</td>
                                            <td className="font-num px-4 py-3 text-right text-slate-600">
                                                {formatRp((pay.pph21_total ?? 0) + (pay.other_deduction_total ?? 0))}
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-semibold text-rose-600">
                                                {pay.kasbon_deduction_total > 0 ? `-${formatRp(pay.kasbon_deduction_total)}` : 'Rp 0'}
                                            </td>
                                            <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                                {formatRp(pay.net_paid_total)}
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{pay.account_name}</td>
                                            <td className="px-5 py-3 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetailPayrollId(pay.id)}
                                                        title="Lihat Rincian"
                                                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </button>
                                                    <a
                                                        href={route('construction.projects.payrolls.pdf', [projectId, pay.id])}
                                                        title="Unduh Slip PDF"
                                                        className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50"
                                                    >
                                                        <Download className="h-3.5 w-3.5" />
                                                    </a>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (
                                                                confirm(
                                                                    `Batalkan ${pay.ref_no}? Mutasi kas & potongan kasbon akan dikembalikan.`,
                                                                )
                                                            ) {
                                                                router.delete(
                                                                    route('construction.projects.payrolls.destroy', [projectId, pay.id]),
                                                                    { preserveScroll: true },
                                                                );
                                                            }
                                                        }}
                                                        title="Batalkan payroll"
                                                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                            {wagePayrolls.length > 0 && (
                                <tfoot>
                                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                                        <td colSpan={6} className="px-5 py-3">
                                            Total {wagePayrolls.length} pembayaran upah
                                        </td>
                                        <td className="font-num px-4 py-3 text-right text-sm text-emerald-700">
                                            {formatRp(totalNetHistory)}
                                        </td>
                                        <td colSpan={2} />
                                    </tr>
                                </tfoot>
                            )}
                        </table>
                    </div>
                </div>
            )}

            {/* MODAL: DETAIL VOUCHER PAYROLL (Redesigned + Edit per Pekerja) */}
            {detailPayroll && (
                <div
                    onClick={() => setDetailPayrollId(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-emerald-600 shadow-2xs">
                                    <Banknote className="h-5 w-5" />
                                </span>
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h3 className="text-[17px] font-semibold tracking-tight text-slate-900">
                                            Rincian Pembayaran Gaji
                                        </h3>
                                        <span className="rounded-[6px] border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#0F3278]">
                                            {detailPayroll.ref_no}
                                        </span>
                                    </div>
                                    <p className="mt-0.5 text-[11.5px] text-slate-500">
                                        Periode {detailPayroll.period_label} &middot; Dibayar {detailPayroll.payment_date_formatted} &middot; {detailPayroll.account_name}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailPayrollId(null)}
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border border-slate-200/80 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 space-y-3.5 overflow-y-auto px-6 pb-4">
                            {/* 4 Gradient KPI Cards */}
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                <div className="rounded-[12px] border border-slate-200/80 bg-white p-3.5 shadow-2xs">
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                        <Wallet className="h-3.5 w-3.5 text-blue-500" />
                                        Upah Kotor
                                    </div>
                                    <p className="font-num mt-1.5 text-base font-bold text-slate-900">
                                        {formatRp(detailPayroll.gross_total)}
                                    </p>
                                </div>
                                <div className="rounded-[12px] border border-slate-200/80 bg-white p-3.5 shadow-2xs">
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                                        <Receipt className="h-3.5 w-3.5 text-amber-500" />
                                        PPh 21 &amp; Lain
                                    </div>
                                    <p className="font-num mt-1.5 text-base font-bold text-slate-700">
                                        {formatRp((detailPayroll.pph21_total ?? 0) + (detailPayroll.other_deduction_total ?? 0))}
                                    </p>
                                </div>
                                <div className="rounded-[12px] border border-rose-200/75 bg-gradient-to-b from-rose-50/80 to-white p-3.5 shadow-2xs">
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-rose-600 uppercase">
                                        Pot. Kasbon
                                    </div>
                                    <p className="font-num mt-1.5 text-base font-bold text-rose-700">
                                        {detailPayroll.kasbon_deduction_total > 0
                                            ? `-${formatRp(detailPayroll.kasbon_deduction_total)}`
                                            : 'Rp 0'}
                                    </p>
                                </div>
                                <div className="rounded-[12px] border border-emerald-200/80 bg-gradient-to-b from-emerald-50/85 to-white p-3.5 shadow-2xs">
                                    <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-emerald-700 uppercase">
                                        Upah Bersih
                                    </div>
                                    <p className="font-num mt-1.5 text-base font-bold text-emerald-900">
                                        {formatRp(detailPayroll.net_paid_total)}
                                    </p>
                                </div>
                            </div>

                            {/* Worker Breakdown Table */}
                            <div className="overflow-hidden rounded-[14px] border border-slate-200/75 bg-white shadow-2xs">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                                    <h4 className="text-[12.5px] font-bold text-slate-800">
                                        Rincian Slip per Pekerja ({detailPayroll.items.length})
                                    </h4>
                                    <span className="text-[11px] text-slate-400">
                                        Klik ikon pensil untuk menyesuaikan nominal per orang
                                    </span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-[#F4F6F9] text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-5 py-2.5">Pekerja</th>
                                                <th className="px-3 py-2.5 text-right">Pokok</th>
                                                <th className="px-3 py-2.5 text-right">Lembur</th>
                                                <th className="px-3 py-2.5 text-right">Bonus</th>
                                                <th className="px-3 py-2.5 text-right">PPh/Lain</th>
                                                <th className="px-3 py-2.5 text-right">Kasbon</th>
                                                <th className="px-3 py-2.5 text-right">Bersih</th>
                                                <th className="px-4 py-2.5 text-center">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {detailPayroll.items.map((it) => {
                                                const initial = (it.worker_name || 'P').trim().charAt(0).toUpperCase();
                                                return (
                                                    <tr key={it.id} className="transition hover:bg-slate-50/70">
                                                        <td className="px-5 py-3">
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-50 text-[11px] font-bold text-blue-700 ring-1 ring-sky-100">
                                                                    {initial}
                                                                </span>
                                                                <div>
                                                                    <p className="font-semibold text-slate-900">{it.worker_name}</p>
                                                                    <p className="mt-0.5 text-[10.5px] text-slate-400">
                                                                        {it.role_label} &middot; {it.days_worked} hr &middot; {it.overtime_hours}j lmb
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right whitespace-nowrap text-slate-700">
                                                            {formatRp(it.base_wage)}
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right whitespace-nowrap text-slate-600">
                                                            {formatRp(it.overtime_wage)}
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right whitespace-nowrap text-emerald-700">
                                                            {formatRp(it.bonus_amount)}
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right whitespace-nowrap text-slate-600">
                                                            {formatRp((it.pph21_amount ?? 0) + (it.other_deduction ?? 0))}
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right whitespace-nowrap text-rose-600">
                                                            {it.kasbon_deduction > 0 ? `-${formatRp(it.kasbon_deduction)}` : 'Rp 0'}
                                                        </td>
                                                        <td className="font-num px-3 py-3 text-right font-bold whitespace-nowrap text-slate-900">
                                                            {formatRp(it.net_wage)}
                                                        </td>
                                                        <td className="px-4 py-3 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditPayrollItem(it)}
                                                                title={`Edit gaji ${it.worker_name}`}
                                                                className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] border border-slate-200 bg-white text-slate-500 transition hover:border-blue-300 hover:text-blue-600"
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="mx-6 mt-1 mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-slate-200/75 bg-white/90 px-4 py-2.5 shadow-2xs">
                            <span className="text-[11.5px] font-medium text-slate-500">
                                Total <strong className="text-slate-800">{detailPayroll.items.length} pekerja</strong> &middot; Bersih{' '}
                                <strong className="font-num text-emerald-700">{formatRp(detailPayroll.net_paid_total)}</strong>
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setDetailPayrollId(null)}
                                    className="h-9 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Tutup
                                </button>
                                <a
                                    href={route('construction.projects.payrolls.pdf', [projectId, detailPayroll.id])}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    Unduh PDF Slip
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: EDIT RINCIAN GAJI PER PEKERJA */}
            {detailPayroll && editingItem && (
                <div
                    onClick={() => setEditingItem(null)}
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-[#EDF1F7] shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-4">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Pencil className="h-4 w-4" />
                                </span>
                                <div>
                                    <h3 className="text-[16px] font-semibold tracking-tight text-slate-900">
                                        Edit Gaji — {editingItem.worker_name}
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        {detailPayroll.ref_no} &middot; {editingItem.role_label}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setEditingItem(null)}
                                className="flex h-8 w-8 items-center justify-center rounded-[8px] text-slate-400 hover:bg-white hover:text-slate-700"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitEditPayrollItem} className="flex min-h-0 flex-1 flex-col">
                            <div className="flex-1 overflow-y-auto px-6 pb-4">
                                <div className="space-y-4 rounded-[14px] border border-slate-200/75 bg-white p-5 shadow-2xs">
                                    {itemEditForm.errors.base_wage && (
                                        <div className="rounded-[8px] border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-700">
                                            {itemEditForm.errors.base_wage}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-3.5">
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Hari Hadir</label>
                                            <input
                                                type="number"
                                                step="0.5"
                                                min="0"
                                                required
                                                value={itemEditForm.data.days_worked}
                                                onChange={(e) => itemEditForm.setData('days_worked', Number(e.target.value) || 0)}
                                                className="font-num h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3 text-[12.5px] font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Jam Lembur</label>
                                            <input
                                                type="number"
                                                step="0.5"
                                                min="0"
                                                required
                                                value={itemEditForm.data.overtime_hours}
                                                onChange={(e) => itemEditForm.setData('overtime_hours', Number(e.target.value) || 0)}
                                                className="font-num h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3 text-[12.5px] font-medium text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3.5">
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Upah Pokok</label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={itemEditForm.data.base_wage}
                                                onValueChange={(val) => itemEditForm.setData('base_wage', val)}
                                                className="h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3 text-[12.5px] font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Upah Lembur</label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={itemEditForm.data.overtime_wage}
                                                onValueChange={(val) => itemEditForm.setData('overtime_wage', val)}
                                                className="h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3 text-[12.5px] font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-3">
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Bonus</label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={itemEditForm.data.bonus_amount}
                                                onValueChange={(val) => itemEditForm.setData('bonus_amount', val)}
                                                className="h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-2.5 text-[12px] font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">PPh 21</label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={itemEditForm.data.pph21_amount}
                                                onValueChange={(val) => itemEditForm.setData('pph21_amount', val)}
                                                className="h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-2.5 text-[12px] font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Pot. Lain</label>
                                            <RupiahInput
                                                min={0}
                                                required
                                                value={itemEditForm.data.other_deduction}
                                                onValueChange={(val) => itemEditForm.setData('other_deduction', val)}
                                                className="h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-2.5 text-[12px] font-semibold text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-[12px] font-semibold text-slate-700">Catatan (Opsional)</label>
                                        <input
                                            type="text"
                                            value={itemEditForm.data.notes}
                                            onChange={(e) => itemEditForm.setData('notes', e.target.value)}
                                            placeholder="Catatan penyesuaian upah..."
                                            className="h-10 w-full rounded-[8px] border border-slate-200/75 bg-[#EEF2F6] px-3 text-[12px] text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
                                        <span className="text-slate-600">
                                            Kotor: <strong className="font-num text-slate-900">{formatRp(editItemGross)}</strong>
                                            {editingItem.kasbon_deduction > 0 && (
                                                <span className="ml-2 text-rose-600">
                                                    Kasbon: -{formatRp(editingItem.kasbon_deduction)}
                                                </span>
                                            )}
                                        </span>
                                        <span className="font-num font-bold text-emerald-800">
                                            Bersih: {formatRp(Math.max(0, editItemNet))}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="mx-6 mb-5 flex items-center justify-end gap-2 rounded-[12px] border border-slate-200/75 bg-white/90 px-4 py-2.5 shadow-2xs">
                                <button
                                    type="button"
                                    onClick={() => setEditingItem(null)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    <X className="h-3.5 w-3.5 text-rose-500" />
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={itemEditForm.processing}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 text-xs font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-60"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    Simpan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: CATAT KASBON */}
            {kasbonModalOpen && (
                <div
                    onClick={() => setKasbonModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <h3 className="text-sm font-bold text-slate-900">Catat Kasbon Pekerja</h3>
                            <button type="button" onClick={() => setKasbonModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form onSubmit={submitKasbon} className="space-y-3.5 p-6">
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Pekerja *</label>
                                <select
                                    required
                                    value={kasbonForm.data.worker_id}
                                    onChange={(e) => kasbonForm.setData('worker_id', e.target.value)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                >
                                    {projectWorkers.map((pw) => (
                                        <option key={pw.worker_id} value={pw.worker_id}>
                                            {pw.code} · {pw.name} ({pw.role_in_project})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal *</label>
                                    <ConstructionDatePicker
                                        required
                                        value={kasbonForm.data.advance_date}
                                        onChange={(val) => kasbonForm.setData('advance_date', val)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal *</label>
                                    <RupiahInput
                                        min={1}
                                        required
                                        value={kasbonForm.data.amount}
                                        onValueChange={(val) => kasbonForm.setData('amount', val)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Sumber Kas / Bank *</label>
                                <select
                                    required
                                    value={kasbonForm.data.account_id}
                                    onChange={(e) => kasbonForm.setData('account_id', e.target.value)}
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                                >
                                    {accounts.map((acc) => (
                                        <option key={acc.id} value={acc.id}>
                                            {acc.code} · {acc.name} ({formatCompactRp(acc.balance)})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Keterangan</label>
                                <input
                                    type="text"
                                    value={kasbonForm.data.notes}
                                    onChange={(e) => kasbonForm.setData('notes', e.target.value)}
                                    placeholder="Keperluan mendesak / uang makan..."
                                    className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                                Kasbon langsung memotong kas sebagai pos <strong>Kasbon Pekerja</strong> dan otomatis disarankan sebagai potongan FIFO saat penggajian.
                            </p>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setKasbonModalOpen(false)}
                                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={kasbonForm.processing}
                                    className="rounded-xl bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-5 py-2 text-xs font-semibold text-white"
                                >
                                    Cairkan Kasbon
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
