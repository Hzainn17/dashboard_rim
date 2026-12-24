import * as React from 'react';
import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import {
    Banknote,
    ChevronDown,
    ChevronUp,
    Download,
    Plus,
    Trash2,
    Wallet,
    X,
} from 'lucide-react';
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
    todayIso: string;
    projectWorkers: ProjectWorkerRow[];
    workerAttendances: WorkerAttendanceRow[];
    workerAdvances: WorkerAdvanceRow[];
    wagePayrolls: WagePayrollRow[];
    accounts: SimpleAccountOption[];
}

interface PayrollDraftItem {
    worker_id: number;
    worker_name: string;
    role_label: string;
    days_worked: number;
    overtime_hours: number;
    base_wage: number;
    overtime_wage: number;
    bonus_amount: number;
    open_kasbon: number;
    kasbon_deduction: number;
    notes: string;
}

function shiftDate(iso: string, deltaDays: number): string {
    const d = new Date(`${iso}T12:00:00`);
    d.setDate(d.getDate() + deltaDays);
    return d.toISOString().slice(0, 10);
}

export function ProjectPayrollTab({
    projectId,
    todayIso,
    projectWorkers,
    workerAttendances,
    workerAdvances,
    wagePayrolls,
    accounts,
}: ProjectPayrollTabProps) {
    const [subView, setSubView] = useState<'payroll' | 'kasbon'>('payroll');
    const [expandedPayrollId, setExpandedPayrollId] = useState<number | null>(wagePayrolls[0]?.id ?? null);
    const [payrollModalOpen, setPayrollModalOpen] = useState(false);
    const [kasbonModalOpen, setKasbonModalOpen] = useState(false);

    const [periodStart, setPeriodStart] = useState(shiftDate(todayIso, -6));
    const [periodEnd, setPeriodEnd] = useState(todayIso);
    const [paymentDate, setPaymentDate] = useState(todayIso);
    const [accountId, setAccountId] = useState(accounts[0]?.id ? String(accounts[0].id) : '');
    const [payrollNotes, setPayrollNotes] = useState('');
    const [draftItems, setDraftItems] = useState<PayrollDraftItem[]>([]);
    const [submittingPayroll, setSubmittingPayroll] = useState(false);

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
    const totalGrossPaid = useMemo(
        () => wagePayrolls.reduce((s, p) => s + p.gross_total, 0),
        [wagePayrolls],
    );
    const totalNetCashOut = useMemo(
        () => wagePayrolls.reduce((s, p) => s + p.net_paid_total, 0),
        [wagePayrolls],
    );
    const totalKasbonDeducted = useMemo(
        () => wagePayrolls.reduce((s, p) => s + p.kasbon_deduction_total, 0),
        [wagePayrolls],
    );

    const buildDraftsFromRange = (startIso: string, endIso: string): PayrollDraftItem[] => {
        const grouped = new Map<
            number,
            { days: number; ot: number; baseWage: number; otWage: number; name: string }
        >();

        workerAttendances
            .filter((att) => att.attendance_date >= startIso && att.attendance_date <= endIso)
            .forEach((att) => {
                const cur = grouped.get(att.worker_id) ?? {
                    days: 0,
                    ot: 0,
                    baseWage: 0,
                    otWage: 0,
                    name: att.worker_name,
                };
                cur.days += att.day_fraction;
                cur.ot += att.overtime_hours;
                cur.baseWage += att.base_wage;
                cur.otWage += att.overtime_wage;
                grouped.set(att.worker_id, cur);
            });

        const pwMap = new Map(projectWorkers.map((pw) => [pw.worker_id, pw]));
        const workerIds = new Set<number>([...Array.from(grouped.keys()), ...projectWorkers.map((pw) => pw.worker_id)]);

        return Array.from(workerIds)
            .map((wid) => {
                const pw = pwMap.get(wid);
                const g = grouped.get(wid);
                const days = Math.round((g?.days ?? 0) * 100) / 100;
                const ot = Math.round((g?.ot ?? 0) * 100) / 100;
                const baseWage = g?.baseWage ?? 0;
                const otWage = g?.otWage ?? 0;
                const openKasbon = pw?.unpaid_kasbon ?? 0;
                const gross = baseWage + otWage;
                const suggestedDeduction = Math.min(openKasbon, gross);

                return {
                    worker_id: wid,
                    worker_name: pw?.name ?? g?.name ?? 'Pekerja',
                    role_label: pw?.role_in_project ?? 'Pekerja',
                    days_worked: days,
                    overtime_hours: ot,
                    base_wage: baseWage,
                    overtime_wage: otWage,
                    bonus_amount: 0,
                    open_kasbon: openKasbon,
                    kasbon_deduction: suggestedDeduction,
                    notes: '',
                };
            })
            .filter((item) => item.days_worked > 0 || item.base_wage > 0 || item.open_kasbon > 0);
    };

    const openPayrollModal = () => {
        const start = shiftDate(todayIso, -6);
        setPeriodStart(start);
        setPeriodEnd(todayIso);
        setPaymentDate(todayIso);
        setAccountId(accounts[0]?.id ? String(accounts[0].id) : '');
        setPayrollNotes('');
        setDraftItems(buildDraftsFromRange(start, todayIso));
        setPayrollModalOpen(true);
    };

    const updatePayrollRow = (idx: number, patch: Partial<PayrollDraftItem>) => {
        setDraftItems((prev) =>
            prev.map((row, i) => {
                if (i !== idx) return row;
                const updated = { ...row, ...patch };
                const gross = updated.base_wage + updated.overtime_wage + updated.bonus_amount;
                updated.kasbon_deduction = Math.max(0, Math.min(updated.kasbon_deduction, gross, updated.open_kasbon));
                return updated;
            }),
        );
    };

    const modalTotals = useMemo(() => {
        let gross = 0;
        let deduction = 0;
        draftItems.forEach((it) => {
            const g = Math.max(0, it.base_wage + it.overtime_wage + it.bonus_amount);
            const d = Math.min(Math.max(0, it.kasbon_deduction), g, it.open_kasbon);
            gross += g;
            deduction += d;
        });
        return { gross, deduction, net: Math.max(0, gross - deduction) };
    }, [draftItems]);

    const submitPayroll = (e: React.FormEvent) => {
        e.preventDefault();
        const itemsToSubmit = draftItems
            .filter((it) => it.base_wage + it.overtime_wage + it.bonus_amount > 0)
            .map((it) => ({
                worker_id: it.worker_id,
                days_worked: it.days_worked,
                overtime_hours: it.overtime_hours,
                base_wage: it.base_wage,
                overtime_wage: it.overtime_wage,
                bonus_amount: it.bonus_amount,
                kasbon_deduction: it.kasbon_deduction,
                notes: it.notes || null,
            }));

        if (itemsToSubmit.length === 0) return;

        setSubmittingPayroll(true);
        router.post(
            route('construction.projects.payrolls.store', projectId),
            {
                period_start: periodStart,
                period_end: periodEnd,
                payment_date: paymentDate,
                account_id: accountId,
                notes: payrollNotes || null,
                items: itemsToSubmit,
            },
            {
                preserveScroll: true,
                onSuccess: () => setPayrollModalOpen(false),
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
        <div className="space-y-4">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Total Upah Kotor</p>
                    <p className="font-num mt-1 text-xl font-bold text-slate-900">{formatCompactRp(totalGrossPaid)}</p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Potongan Kasbon</p>
                    <p className="font-num mt-1 text-xl font-bold text-rose-700">{formatCompactRp(totalKasbonDeducted)}</p>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-slate-500">Kas Keluar Upah (Neto)</p>
                    <p className="font-num mt-1 text-xl font-bold text-emerald-700">{formatCompactRp(totalNetCashOut)}</p>
                </div>
                <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 shadow-xs">
                    <p className="text-[11px] font-semibold text-amber-800">Saldo Kasbon Aktif</p>
                    <p className="font-num mt-1 text-xl font-bold text-amber-900">{formatCompactRp(totalOpenKasbon)}</p>
                </div>
            </div>

            {/* Sub-Tab & Action Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
                <div className="flex items-center gap-1 rounded-full bg-slate-100 p-1">
                    <button
                        type="button"
                        onClick={() => setSubView('payroll')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            subView === 'payroll'
                                ? 'bg-[#12203B] text-white'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Upah Mingguan ({wagePayrolls.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubView('kasbon')}
                        className={cn(
                            'rounded-full px-4 py-1.5 text-xs font-semibold transition',
                            subView === 'kasbon'
                                ? 'bg-[#12203B] text-white'
                                : 'text-slate-600 hover:text-slate-900',
                        )}
                    >
                        Kasbon Pekerja ({workerAdvances.length})
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setKasbonModalOpen(true)}
                        disabled={projectWorkers.length === 0 || accounts.length === 0}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
                    >
                        <Wallet className="h-3.5 w-3.5" />
                        Catat Kasbon
                    </button>
                    <button
                        type="button"
                        onClick={openPayrollModal}
                        disabled={accounts.length === 0}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158] disabled:opacity-40"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        Bayar Upah Mingguan
                    </button>
                </div>
            </div>

            {/* SUB-VIEW 1: PAYROLL HISTORY */}
            {subView === 'payroll' ? (
                <div className="space-y-3">
                    {wagePayrolls.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
                            <Banknote className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                            <p className="text-xs font-semibold text-slate-700">
                                Belum ada pembayaran upah mingguan
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                                Klik <strong>Bayar Upah Mingguan</strong> untuk menarik rekap otomatis dari Absensi &amp; memotong kasbon.
                            </p>
                        </div>
                    ) : (
                        wagePayrolls.map((pay) => {
                            const isOpen = expandedPayrollId === pay.id;
                            return (
                                <div
                                    key={pay.id}
                                    className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"
                                >
                                    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                                        <button
                                            type="button"
                                            onClick={() => setExpandedPayrollId(isOpen ? null : pay.id)}
                                            className="flex flex-1 items-center gap-3 text-left"
                                        >
                                            <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                                                {pay.ref_no}
                                            </span>
                                            <div>
                                                <p className="text-xs font-bold text-slate-900">
                                                    Periode {pay.period_label}
                                                </p>
                                                <p className="text-[11px] text-slate-500">
                                                    Dibayar {pay.payment_date_formatted} · {pay.account_name} · {pay.items.length} pekerja
                                                </p>
                                            </div>
                                            {isOpen ? (
                                                <ChevronUp className="ml-auto h-4 w-4 text-slate-400 sm:ml-2" />
                                            ) : (
                                                <ChevronDown className="ml-auto h-4 w-4 text-slate-400 sm:ml-2" />
                                            )}
                                        </button>

                                        <div className="flex flex-wrap items-center gap-3">
                                            <div className="text-right">
                                                <p className="text-[10px] font-semibold text-slate-400 uppercase">Neto Dibayar</p>
                                                <p className="font-num text-sm font-bold text-emerald-700">
                                                    {formatRp(pay.net_paid_total)}
                                                </p>
                                            </div>
                                            <a
                                                href={route('construction.projects.payrolls.pdf', [projectId, pay.id])}
                                                className="inline-flex h-8 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                                PDF Slip
                                            </a>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (
                                                        confirm(
                                                            `Batalkan ${pay.ref_no}? Mutasi kas gaji & potongan kasbon pekerja akan dikembalikan.`,
                                                        )
                                                    ) {
                                                        router.delete(
                                                            route('construction.projects.payrolls.destroy', [projectId, pay.id]),
                                                            { preserveScroll: true },
                                                        );
                                                    }
                                                }}
                                                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                                                title="Batalkan payroll"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    {isOpen && (
                                        <div className="border-t border-slate-100 bg-slate-50/40">
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="border-b border-slate-100 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                                        <tr>
                                                            <th className="px-5 py-2.5">Pekerja</th>
                                                            <th className="px-3 py-2.5 text-right">Hari</th>
                                                            <th className="px-3 py-2.5 text-right">Lembur</th>
                                                            <th className="px-3 py-2.5 text-right">Pokok</th>
                                                            <th className="px-3 py-2.5 text-right">Upah Lmb</th>
                                                            <th className="px-3 py-2.5 text-right">Bonus</th>
                                                            <th className="px-3 py-2.5 text-right">Pot. Kasbon</th>
                                                            <th className="px-5 py-2.5 text-right">Bersih</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 bg-white">
                                                        {pay.items.map((it) => (
                                                            <tr key={it.id}>
                                                                <td className="px-5 py-2.5">
                                                                    <p className="font-semibold text-slate-900">{it.worker_name}</p>
                                                                    <p className="text-[10.5px] text-slate-400">{it.role_label}</p>
                                                                </td>
                                                                <td className="font-num px-3 py-2.5 text-right">{it.days_worked}</td>
                                                                <td className="font-num px-3 py-2.5 text-right">{it.overtime_hours}j</td>
                                                                <td className="font-num px-3 py-2.5 text-right">{formatRp(it.base_wage)}</td>
                                                                <td className="font-num px-3 py-2.5 text-right">{formatRp(it.overtime_wage)}</td>
                                                                <td className="font-num px-3 py-2.5 text-right">{formatRp(it.bonus_amount)}</td>
                                                                <td className="font-num px-3 py-2.5 text-right font-semibold text-rose-600">
                                                                    {it.kasbon_deduction > 0 ? `-${formatRp(it.kasbon_deduction)}` : 'Rp 0'}
                                                                </td>
                                                                <td className="font-num px-5 py-2.5 text-right font-bold text-slate-900">
                                                                    {formatRp(it.net_wage)}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            ) : (
                /* SUB-VIEW 2: KASBON PEKERJA */
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Ref</th>
                                    <th className="px-4 py-3">Tanggal</th>
                                    <th className="px-4 py-3">Pekerja</th>
                                    <th className="px-4 py-3">Sumber Dana</th>
                                    <th className="px-4 py-3 text-right">Nominal</th>
                                    <th className="px-4 py-3 text-right">Sudah Dipotong</th>
                                    <th className="px-4 py-3 text-right">Sisa</th>
                                    <th className="px-4 py-3">Status</th>
                                    <th className="px-5 py-3 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {workerAdvances.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="px-5 py-10 text-center text-slate-400">
                                            Belum ada catatan kasbon pekerja pada proyek ini.
                                        </td>
                                    </tr>
                                ) : (
                                    workerAdvances.map((adv) => (
                                        <tr key={adv.id} className="hover:bg-slate-50/60">
                                            <td className="px-5 py-3 font-mono text-[11px] font-bold text-[#12203B]">
                                                {adv.ref_no}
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
                                            <td className="font-num px-4 py-3 text-right text-emerald-700">
                                                {formatRp(adv.repaid_amount)}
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
                                                        if (confirm(`Hapus kasbon ${adv.ref_no}? Mutasi kas terkait akan dibatalkan.`)) {
                                                            router.delete(
                                                                route('construction.projects.advances.destroy', [projectId, adv.id]),
                                                                { preserveScroll: true },
                                                            );
                                                        }
                                                    }}
                                                    title={
                                                        adv.repaid_amount > 0
                                                            ? 'Sudah terpotong di payroll'
                                                            : 'Hapus kasbon'
                                                    }
                                                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-30"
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
                            <button type="button" onClick={() => setKasbonModalOpen(false)} className="text-slate-400">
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
                                    <input
                                        type="date"
                                        required
                                        value={kasbonForm.data.advance_date}
                                        onChange={(e) => kasbonForm.setData('advance_date', e.target.value)}
                                        className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal (Rp) *</label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={kasbonForm.data.amount || ''}
                                        onChange={(e) => kasbonForm.setData('amount', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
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
                                Kasbon langsung memotong kas sebagai pos <strong>Kasbon Pekerja</strong> dan otomatis disarankan sebagai potongan saat gajian mingguan (tanpa double-counting).
                            </p>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setKasbonModalOpen(false)}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={kasbonForm.processing}
                                    className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158]"
                                >
                                    Cairkan Kasbon
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: BAYAR UPAH MINGGUAN */}
            {payrollModalOpen && (
                <div
                    onClick={() => setPayrollModalOpen(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Buat Pembayaran Upah Mingguan</h3>
                                <p className="text-[11px] text-slate-500">
                                    Otomatis menarik jam hadir &amp; lembur dari Absensi sesuai periode yang dipilih.
                                </p>
                            </div>
                            <button type="button" onClick={() => setPayrollModalOpen(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={submitPayroll} className="flex min-h-0 flex-1 flex-col">
                            <div className="space-y-4 overflow-y-auto p-6">
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Periode Mulai</label>
                                        <input
                                            type="date"
                                            required
                                            value={periodStart}
                                            onChange={(e) => {
                                                setPeriodStart(e.target.value);
                                                setDraftItems(buildDraftsFromRange(e.target.value, periodEnd));
                                            }}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Periode Selesai</label>
                                        <input
                                            type="date"
                                            required
                                            value={periodEnd}
                                            onChange={(e) => {
                                                setPeriodEnd(e.target.value);
                                                setDraftItems(buildDraftsFromRange(periodStart, e.target.value));
                                            }}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Tanggal Bayar</label>
                                        <input
                                            type="date"
                                            required
                                            value={paymentDate}
                                            onChange={(e) => setPaymentDate(e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Sumber Kas / Bank</label>
                                        <select
                                            required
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

                                <div className="overflow-x-auto rounded-xl border border-slate-200">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-100 bg-slate-50 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-3 py-2.5">Pekerja</th>
                                                <th className="px-2 py-2.5 text-right">Hari</th>
                                                <th className="px-2 py-2.5 text-right">Upah Pokok</th>
                                                <th className="px-2 py-2.5 text-right">Lembur</th>
                                                <th className="px-2 py-2.5 text-right">Bonus</th>
                                                <th className="px-2 py-2.5 text-right">Sisa Kasbon</th>
                                                <th className="px-2 py-2.5 text-right">Pot. Kasbon</th>
                                                <th className="px-3 py-2.5 text-right">Bersih</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {draftItems.length === 0 ? (
                                                <tr>
                                                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                                                        Tidak ada absensi atau kasbon pada periode ini.
                                                    </td>
                                                </tr>
                                            ) : (
                                                draftItems.map((row, idx) => {
                                                    const gross = row.base_wage + row.overtime_wage + row.bonus_amount;
                                                    const net = Math.max(0, gross - row.kasbon_deduction);
                                                    return (
                                                        <tr key={row.worker_id}>
                                                            <td className="px-3 py-2">
                                                                <p className="font-semibold text-slate-900">{row.worker_name}</p>
                                                                <p className="text-[10.5px] text-slate-400">{row.role_label}</p>
                                                            </td>
                                                            <td className="font-num px-2 py-2 text-right">{row.days_worked}</td>
                                                            <td className="px-2 py-2 text-right">
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    value={row.base_wage}
                                                                    onChange={(e) =>
                                                                        updatePayrollRow(idx, { base_wage: Number(e.target.value || 0) })
                                                                    }
                                                                    className="font-num h-8 w-24 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2 text-right">
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    value={row.overtime_wage}
                                                                    onChange={(e) =>
                                                                        updatePayrollRow(idx, { overtime_wage: Number(e.target.value || 0) })
                                                                    }
                                                                    className="font-num h-8 w-24 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                                />
                                                            </td>
                                                            <td className="px-2 py-2 text-right">
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    value={row.bonus_amount}
                                                                    onChange={(e) =>
                                                                        updatePayrollRow(idx, { bonus_amount: Number(e.target.value || 0) })
                                                                    }
                                                                    className="font-num h-8 w-24 rounded-lg border border-slate-200 px-2 text-right text-xs"
                                                                />
                                                            </td>
                                                            <td className="font-num px-2 py-2 text-right text-amber-800">
                                                                {formatRp(row.open_kasbon)}
                                                            </td>
                                                            <td className="px-2 py-2 text-right">
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    max={Math.min(gross, row.open_kasbon)}
                                                                    value={row.kasbon_deduction}
                                                                    onChange={(e) =>
                                                                        updatePayrollRow(idx, {
                                                                            kasbon_deduction: Number(e.target.value || 0),
                                                                        })
                                                                    }
                                                                    className="font-num h-8 w-24 rounded-lg border border-rose-200 px-2 text-right text-xs font-semibold text-rose-700"
                                                                />
                                                            </td>
                                                            <td className="font-num px-3 py-2 text-right font-bold text-emerald-700">
                                                                {formatRp(net)}
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Catatan Payroll</label>
                                    <input
                                        type="text"
                                        value={payrollNotes}
                                        onChange={(e) => setPayrollNotes(e.target.value)}
                                        placeholder="Opsional, misal: Pembayaran upah minggu ke-3"
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                                <div className="flex flex-wrap items-center gap-5 text-xs">
                                    <div>
                                        <span className="text-slate-500">Total Kotor:</span>{' '}
                                        <strong className="font-num text-slate-900">{formatRp(modalTotals.gross)}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-500">Potong Kasbon:</span>{' '}
                                        <strong className="font-num text-rose-700">-{formatRp(modalTotals.deduction)}</strong>
                                    </div>
                                    <div>
                                        <span className="text-slate-500">Kas Keluar (Neto):</span>{' '}
                                        <strong className="font-num text-sm text-emerald-700">{formatRp(modalTotals.net)}</strong>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setPayrollModalOpen(false)}
                                        className="rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submittingPayroll || modalTotals.gross <= 0}
                                        className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1B3158] disabled:opacity-50"
                                    >
                                        {submittingPayroll ? 'Memproses...' : 'Simpan & Catat ke Kas'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
