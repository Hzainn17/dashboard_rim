import * as React from 'react';
import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    BarChart3,
    Download,
    Filter,
    HardHat,
    Landmark,
    Receipt,
    ShoppingBasket,
    TrendingUp,
} from 'lucide-react';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp, PROJECT_STATUS_META } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface Props extends PageProps {
    filters: {
        start_date: string;
        end_date: string;
        pph_rate: number;
    };
    pnlCompany: {
        client_income: number;
        other_income: number;
        total_revenue: number;
        total_expense: number;
        gross_profit: number;
        pph_rate: number;
        pph_final_estimate: number;
        net_profit: number;
        expense_categories: Array<{ key: string; label: string; amount: number }>;
        previous: {
            revenue: number;
            expense: number;
            net_profit: number;
        };
    };
    pnlProjects: Array<{
        id: number;
        code: string;
        name: string;
        client_name: string;
        status: string;
        progress_percent: number;
        contract_value: number;
        client_paid: number;
        client_receivable: number;
        total_expenses: number;
        unpaid_payables: number;
        est_margin: number;
        margin_pct: number;
        health: string;
    }>;
    cashAndBank: {
        cashflow12m: Array<{
            month_key: string;
            label: string;
            inflow: number;
            outflow: number;
            net: number;
            status: string;
        }>;
        total_cash: number;
        bank_cash: number;
        petty_cash: number;
        company_virtual_balance: number;
        accounts: Array<{
            id: number;
            code: string;
            name: string;
            account_type: string;
            bank_name: string | null;
            balance: number;
            allocations: Array<{ key: string; code: string; label: string; balance: number }>;
        }>;
    };
    receivablesAndPayables: {
        receivablesByProject: Array<{
            id: number;
            code: string;
            name: string;
            client_name: string;
            contract_value: number;
            client_paid: number;
            client_receivable: number;
            retention_percent: number;
            retention_amount: number;
            overdue_terms_count: number;
            billing_percent: number;
        }>;
        payableAging: {
            current_0_30: number;
            days_31_60: number;
            days_61_90: number;
            over_90: number;
            total_unpaid: number;
        };
        unpaidPayables: Array<{
            id: number;
            ref_no: string;
            project_code: string;
            project_name: string;
            counterparty_name: string;
            category: string;
            due_date_formatted: string;
            is_overdue: boolean;
            age_days: number;
            total_amount: number;
            remaining_amount: number;
        }>;
    };
    purchasesAndEquipment: {
        total_purchases: number;
        purchases_count: number;
        purchasesByCategory: Array<{ category: string; total: number; items_count: number }>;
        topSuppliers: Array<{
            supplier_name: string;
            total: number;
            invoices_count: number;
            credit_count: number;
        }>;
        equipmentRentals: Array<{
            id: number;
            ref_no: string;
            project_code: string;
            project_name: string;
            equipment_name: string;
            vendor_name: string;
            total_cost: number;
            start_date_formatted: string;
            end_date_formatted: string;
            status: string;
        }>;
    };
    workforceAndSubcontracts: {
        payrollByProject: Array<{
            project_id: number;
            project_code: string;
            project_name: string;
            runs_count: number;
            gross_total: number;
            kasbon_deduction_total: number;
            net_paid_total: number;
        }>;
        total_payroll_net: number;
        openAdvances: Array<{
            id: number;
            ref_no: string;
            project_code: string;
            worker_name: string;
            advance_date_formatted: string;
            amount: number;
            repaid_amount: number;
            remaining_amount: number;
        }>;
        total_open_advances: number;
        subcontracts: Array<{
            id: number;
            ref_no: string;
            project_id: number;
            project_code: string;
            project_name: string;
            vendor_name: string;
            scope_title: string;
            contract_value: number;
            progress_percent: number;
            paid_total: number;
            remaining_amount: number;
            status: string;
        }>;
    };
}

type ReportTab = 'pnl' | 'cash' | 'ar_ap' | 'purchases' | 'workforce';

const TAB_TO_CSV_TYPE: Record<ReportTab, string> = {
    pnl: 'pnl_projects',
    cash: 'pnl_projects',
    ar_ap: 'aging_payables',
    purchases: 'purchases',
    workforce: 'payroll',
};

export default function ConstructionReportsIndex({
    filters,
    pnlCompany,
    pnlProjects,
    cashAndBank,
    receivablesAndPayables,
    purchasesAndEquipment,
    workforceAndSubcontracts,
}: Props) {
    const [tab, setTab] = useState<ReportTab>('pnl');
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);
    const [pphRate, setPphRate] = useState(String(filters.pph_rate));

    const applyFilters = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('construction.reports.index'),
            { start_date: startDate, end_date: endDate, pph_rate: pphRate },
            { preserveScroll: true, preserveState: true },
        );
    };

    const csvUrl = route('construction.reports.csv', {
        type: TAB_TO_CSV_TYPE[tab],
        start_date: filters.start_date,
        end_date: filters.end_date,
    });

    const maxCashflowVal = Math.max(
        1,
        ...cashAndBank.cashflow12m.flatMap((c) => [c.inflow, c.outflow]),
    );

    const tabs: Array<{ key: ReportTab; label: string; icon: typeof TrendingUp }> = [
        { key: 'pnl', label: 'Untung Rugi', icon: TrendingUp },
        { key: 'cash', label: 'Kas & Bank', icon: Landmark },
        { key: 'ar_ap', label: 'Piutang & Hutang', icon: Receipt },
        { key: 'purchases', label: 'Belanja & Alat', icon: ShoppingBasket },
        { key: 'workforce', label: 'Tenaga Kerja', icon: HardHat },
    ];

    const deltaLabel = (current: number, prev: number) => {
        if (prev === 0) {
            return current === 0 ? '0% vs periode lalu' : 'Baru di periode ini';
        }
        const pct = Math.round(((current - prev) / Math.abs(prev)) * 100);
        return `${pct >= 0 ? '+' : ''}${pct}% vs periode lalu`;
    };

    return (
        <ConstructionShell
            activeNav="reports"
            headerActions={
                <a
                    href={csvUrl}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14]"
                >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                </a>
            }
        >
            <Head title="Laporan & Analisis — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Header & Date Filter */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                    <div>
                        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#12203B]/5 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#12203B]">
                            <BarChart3 className="h-3 w-3" />
                            Analitik Lintas Proyek
                        </div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Laporan &amp; Analisis Perusahaan
                        </h1>
                        <p className="text-xs text-slate-500">
                            Rekapitulasi laba rugi, arus kas, aging piutang &amp; hutang, belanja material, alat, serta tenaga kerja.
                        </p>
                    </div>

                    <form
                        onSubmit={applyFilters}
                        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
                    >
                        <ConstructionDatePicker
                            compact
                            value={startDate}
                            onChange={setStartDate}
                            ariaLabel="Tanggal mulai laporan"
                            className="h-8 rounded-lg border-slate-200 px-2.5 text-xs text-slate-700"
                        />
                        <span className="text-xs text-slate-400">s/d</span>
                        <ConstructionDatePicker
                            compact
                            value={endDate}
                            onChange={setEndDate}
                            ariaLabel="Tanggal akhir laporan"
                            className="h-8 rounded-lg border-slate-200 px-2.5 text-xs text-slate-700"
                        />
                        <select
                            value={pphRate}
                            onChange={(e) => setPphRate(e.target.value)}
                            className="rounded-lg border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
                            title="Tarif PPh Final 4(2)"
                        >
                            <option value="0">PPh 4(2) 0% (Non-PPh)</option>
                            <option value="1.75">PPh 4(2) 1.75%</option>
                            <option value="2">PPh 4(2) 2.00%</option>
                            <option value="2.65">PPh 4(2) 2.65%</option>
                            <option value="3">PPh 4(2) 3.00%</option>
                            <option value="4">PPh 4(2) 4.00%</option>
                        </select>
                        <button
                            type="submit"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12203B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B3158]"
                        >
                            <Filter className="h-3.5 w-3.5" />
                            Terapkan
                        </button>
                    </form>
                </div>

                {/* 5 Holsite Category Tabs */}
                <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
                    {tabs.map((t) => {
                        const Icon = t.icon;
                        const active = tab === t.key;
                        return (
                            <button
                                key={t.key}
                                type="button"
                                onClick={() => setTab(t.key)}
                                className={cn(
                                    'inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition',
                                    active
                                        ? 'bg-[#12203B] text-white shadow-sm'
                                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                                )}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {t.label}
                            </button>
                        );
                    })}
                </div>

                {/* Tab 1: Untung Rugi */}
                {tab === 'pnl' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                            <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Pendapatan</p>
                                <p className="font-num mt-1 text-lg font-bold text-emerald-700">
                                    {formatCompactRp(pnlCompany.total_revenue)}
                                </p>
                                <p className="mt-1 text-[10.5px] text-slate-500">
                                    {deltaLabel(pnlCompany.total_revenue, pnlCompany.previous.revenue)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Total Biaya</p>
                                <p className="font-num mt-1 text-lg font-bold text-rose-700">
                                    {formatCompactRp(pnlCompany.total_expense)}
                                </p>
                                <p className="mt-1 text-[10.5px] text-slate-500">
                                    {deltaLabel(pnlCompany.total_expense, pnlCompany.previous.expense)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Laba Kotor</p>
                                <p className="font-num mt-1 text-lg font-bold text-slate-900">
                                    {formatCompactRp(pnlCompany.gross_profit)}
                                </p>
                                <p className="mt-1 text-[10.5px] text-slate-500">Sebelum PPh Final</p>
                            </div>
                            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">
                                    Est. PPh 4(2) ({pnlCompany.pph_rate}%)
                                </p>
                                <p className="font-num mt-1 text-lg font-bold text-amber-700">
                                    {formatCompactRp(pnlCompany.pph_final_estimate)}
                                </p>
                                <p className="mt-1 text-[10.5px] text-slate-500">Estimasi pajak jasa konstruksi</p>
                            </div>
                            <div className="rounded-2xl border border-[#12203B] bg-[#12203B] p-4 text-white shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-300">Laba Bersih</p>
                                <p className="font-num mt-1 text-lg font-bold text-amber-300">
                                    {formatCompactRp(pnlCompany.net_profit)}
                                </p>
                                <p className="mt-1 text-[10.5px] text-slate-300">
                                    {deltaLabel(pnlCompany.net_profit, pnlCompany.previous.net_profit)}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                            {/* Biaya per Kategori */}
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                                <h2 className="text-sm font-bold text-slate-900">Rincian Biaya per Kategori</h2>
                                <p className="mb-4 text-xs text-slate-500">
                                    Periode {filters.start_date} s/d {filters.end_date}
                                </p>
                                <div className="space-y-3">
                                    {pnlCompany.expense_categories.map((cat) => {
                                        const pct =
                                            pnlCompany.total_expense > 0
                                                ? Math.round((cat.amount / pnlCompany.total_expense) * 100)
                                                : 0;
                                        return (
                                            <div key={cat.key}>
                                                <div className="mb-1 flex items-center justify-between text-xs">
                                                    <span className="font-medium text-slate-700">{cat.label}</span>
                                                    <span className="font-num font-bold text-slate-900">
                                                        {formatRp(cat.amount)}{' '}
                                                        <span className="font-normal text-slate-400">({pct}%)</span>
                                                    </span>
                                                </div>
                                                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full bg-[#12203B]"
                                                        style={{ width: `${Math.min(100, pct)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Laba Rugi & Margin Per Proyek */}
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm lg:col-span-2">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900">Laba Rugi &amp; Margin Per Proyek</h2>
                                        <p className="text-xs text-slate-500">
                                            Est. Margin = Nilai Kontrak − Biaya Terealisasi − Hutang Belum Lunas
                                        </p>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-4 py-3 text-right">Kontrak</th>
                                                <th className="px-4 py-3 text-right">Biaya + Hutang</th>
                                                <th className="px-4 py-3 text-right">Est. Margin</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {pnlProjects.length === 0 ? (
                                                <tr>
                                                    <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                                                        Belum ada proyek konstruksi.
                                                    </td>
                                                </tr>
                                            ) : (
                                                pnlProjects.map((p) => {
                                                    const st = PROJECT_STATUS_META[p.status] ?? PROJECT_STATUS_META.ongoing;
                                                    return (
                                                        <tr key={p.id} className="hover:bg-slate-50/70">
                                                            <td className="px-4 py-3">
                                                                <Link
                                                                    href={route('construction.projects.show', p.id)}
                                                                    className="font-semibold text-[#12203B] hover:underline"
                                                                >
                                                                    {p.code} · {p.name}
                                                                </Link>
                                                                <p className="text-[11px] text-slate-400">{p.client_name}</p>
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[10.5px] font-semibold', st.badgeClass)}>
                                                                    {st.label}
                                                                </span>
                                                            </td>
                                                            <td className="font-num px-4 py-3 text-right text-slate-700">
                                                                {formatRp(p.contract_value)}
                                                            </td>
                                                            <td className="font-num px-4 py-3 text-right text-slate-700">
                                                                {formatRp(p.total_expenses + p.unpaid_payables)}
                                                            </td>
                                                            <td className="font-num px-4 py-3 text-right">
                                                                <span
                                                                    className={cn(
                                                                        'font-bold',
                                                                        p.est_margin < 0
                                                                            ? 'text-rose-700'
                                                                            : p.margin_pct < 15
                                                                              ? 'text-amber-700'
                                                                              : 'text-emerald-700',
                                                                    )}
                                                                >
                                                                    {formatRp(p.est_margin)}
                                                                </span>
                                                                <span className="ml-1 text-[10.5px] text-slate-400">
                                                                    ({p.margin_pct}%)
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab 2: Kas & Bank */}
                {tab === 'cash' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500">Total Kas &amp; Bank</p>
                                <p className="font-num mt-1 text-xl font-bold text-slate-900">{formatRp(cashAndBank.total_cash)}</p>
                            </div>
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500">Saldo Bank</p>
                                <p className="font-num mt-1 text-xl font-bold text-sky-700">{formatRp(cashAndBank.bank_cash)}</p>
                            </div>
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500">Kas Kecil / Tunai</p>
                                <p className="font-num mt-1 text-xl font-bold text-amber-700">{formatRp(cashAndBank.petty_cash)}</p>
                            </div>
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500">Alokasi Dana CMPNY</p>
                                <p className="font-num mt-1 text-xl font-bold text-emerald-700">
                                    {formatRp(cashAndBank.company_virtual_balance)}
                                </p>
                            </div>
                        </div>

                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <h2 className="text-sm font-bold text-slate-900">Arus Kas 12 Bulan Terakhir</h2>
                            <p className="mb-4 text-xs text-slate-500">Perbandingan kas masuk (hijau) vs kas keluar (merah).</p>
                            <div className="space-y-2.5">
                                {cashAndBank.cashflow12m.map((m) => (
                                    <div key={m.month_key} className="grid grid-cols-12 items-center gap-3 text-xs">
                                        <span className="col-span-3 font-semibold text-slate-700 sm:col-span-2">{m.label}</span>
                                        <div className="col-span-5 space-y-1 sm:col-span-7">
                                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                                <div
                                                    className="h-full rounded-full bg-emerald-500"
                                                    style={{ width: `${Math.round((m.inflow / maxCashflowVal) * 100)}%` }}
                                                />
                                            </div>
                                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                                <div
                                                    className="h-full rounded-full bg-rose-400"
                                                    style={{ width: `${Math.round((m.outflow / maxCashflowVal) * 100)}%` }}
                                                />
                                            </div>
                                        </div>
                                        <span
                                            className={cn(
                                                'font-num col-span-4 text-right font-bold sm:col-span-3',
                                                m.net >= 0 ? 'text-emerald-700' : 'text-rose-700',
                                            )}
                                        >
                                            {m.net >= 0 ? '+' : ''}
                                            {formatCompactRp(m.net)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {cashAndBank.accounts.map((acc) => (
                                <div key={acc.id} className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <p className="font-mono text-[10.5px] font-bold text-slate-400">{acc.code}</p>
                                            <p className="text-sm font-bold text-slate-900">{acc.name}</p>
                                        </div>
                                        <p className="font-num text-base font-bold text-[#12203B]">{formatRp(acc.balance)}</p>
                                    </div>
                                    {acc.allocations.length > 0 && (
                                        <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-[11px]">
                                            {acc.allocations.map((al) => (
                                                <div key={al.key} className="flex justify-between">
                                                    <span className="text-slate-500">
                                                        {al.code} · {al.label}
                                                    </span>
                                                    <span className="font-num font-semibold text-slate-700">{formatRp(al.balance)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Tab 3: Piutang & Hutang */}
                {tab === 'ar_ap' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
                            <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">0–30 Hari</p>
                                <p className="font-num mt-1 text-base font-bold text-emerald-700">
                                    {formatCompactRp(receivablesAndPayables.payableAging.current_0_30)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">31–60 Hari</p>
                                <p className="font-num mt-1 text-base font-bold text-amber-700">
                                    {formatCompactRp(receivablesAndPayables.payableAging.days_31_60)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-orange-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">61–90 Hari</p>
                                <p className="font-num mt-1 text-base font-bold text-orange-700">
                                    {formatCompactRp(receivablesAndPayables.payableAging.days_61_90)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">&gt; 90 Hari</p>
                                <p className="font-num mt-1 text-base font-bold text-rose-700">
                                    {formatCompactRp(receivablesAndPayables.payableAging.over_90)}
                                </p>
                            </div>
                            <div className="col-span-2 rounded-2xl border border-[#12203B] bg-[#12203B] p-4 text-white shadow-sm xl:col-span-1">
                                <p className="text-[11px] font-semibold text-slate-300">Total Hutang</p>
                                <p className="font-num mt-1 text-base font-bold text-amber-300">
                                    {formatCompactRp(receivablesAndPayables.payableAging.total_unpaid)}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                    <h2 className="text-sm font-bold text-slate-900">Aging Hutang Usaha</h2>
                                    <Link
                                        href={route('construction.debts.index')}
                                        className="text-xs font-semibold text-[#12203B] hover:underline"
                                    >
                                        Kelola →
                                    </Link>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Pihak</th>
                                                <th className="px-4 py-3">Jatuh Tempo</th>
                                                <th className="px-4 py-3 text-right">Sisa</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {receivablesAndPayables.unpaidPayables.length === 0 ? (
                                                <tr>
                                                    <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                                                        Tidak ada hutang berjalan.
                                                    </td>
                                                </tr>
                                            ) : (
                                                receivablesAndPayables.unpaidPayables.map((d) => (
                                                    <tr key={d.id} className="hover:bg-slate-50/70">
                                                        <td className="px-4 py-3">
                                                            <p className="font-semibold text-slate-900">{d.counterparty_name}</p>
                                                            <p className="text-[11px] text-slate-400">{d.project_code} · {d.ref_no}</p>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span className={cn('font-semibold', d.is_overdue ? 'text-rose-600' : 'text-slate-600')}>
                                                                {d.due_date_formatted}
                                                            </span>
                                                        </td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-rose-700">
                                                            {formatRp(d.remaining_amount)}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                    <h2 className="text-sm font-bold text-slate-900">Piutang Klien &amp; Retensi</h2>
                                    <a
                                        href={route('construction.reports.csv', {
                                            type: 'aging_receivables',
                                            start_date: filters.start_date,
                                            end_date: filters.end_date,
                                        })}
                                        className="text-xs font-semibold text-[#12203B] hover:underline"
                                    >
                                        CSV ↓
                                    </a>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3 text-right">Retensi</th>
                                                <th className="px-4 py-3 text-right">Piutang</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {receivablesAndPayables.receivablesByProject.length === 0 ? (
                                                <tr>
                                                    <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                                                        Belum ada proyek.
                                                    </td>
                                                </tr>
                                            ) : (
                                                receivablesAndPayables.receivablesByProject.map((r) => (
                                                    <tr key={r.id} className="hover:bg-slate-50/70">
                                                        <td className="px-4 py-3">
                                                            <Link
                                                                href={route('construction.projects.show', r.id)}
                                                                className="font-semibold text-[#12203B] hover:underline"
                                                            >
                                                                {r.code} · {r.name}
                                                            </Link>
                                                            <p className="text-[11px] text-slate-400">
                                                                Masuk {r.billing_percent}%
                                                                {r.overdue_terms_count > 0 && (
                                                                    <span className="ml-1.5 font-semibold text-rose-600">
                                                                        · {r.overdue_terms_count} termin lewat target
                                                                    </span>
                                                                )}
                                                            </p>
                                                        </td>
                                                        <td className="font-num px-4 py-3 text-right text-amber-700">
                                                            {formatRp(r.retention_amount)}
                                                        </td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-sky-700">
                                                            {formatRp(r.client_receivable)}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab 4: Belanja & Alat */}
                {tab === 'purchases' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                                <h2 className="text-sm font-bold text-slate-900">Rekap Pembelian per Kategori</h2>
                                <p className="mb-4 text-xs text-slate-500">
                                    Total {formatRp(purchasesAndEquipment.total_purchases)} dari {purchasesAndEquipment.purchases_count} nota.
                                </p>
                                <div className="space-y-2.5 text-xs">
                                    {purchasesAndEquipment.purchasesByCategory.length === 0 ? (
                                        <p className="py-6 text-center text-slate-400">Belum ada transaksi pembelian di periode ini.</p>
                                    ) : (
                                        purchasesAndEquipment.purchasesByCategory.map((c) => (
                                            <div key={c.category} className="flex items-center justify-between border-b border-slate-100 pb-2">
                                                <span className="font-medium text-slate-700">
                                                    {c.category} <span className="text-slate-400">({c.items_count} item)</span>
                                                </span>
                                                <span className="font-num font-bold text-slate-900">{formatRp(c.total)}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                                <h2 className="text-sm font-bold text-slate-900">Top Supplier</h2>
                                <p className="mb-4 text-xs text-slate-500">Pemasok dengan nilai belanja terbesar pada periode ini.</p>
                                <div className="space-y-2.5 text-xs">
                                    {purchasesAndEquipment.topSuppliers.length === 0 ? (
                                        <p className="py-6 text-center text-slate-400">Belum ada data supplier.</p>
                                    ) : (
                                        purchasesAndEquipment.topSuppliers.map((s) => (
                                            <div key={s.supplier_name} className="flex items-center justify-between border-b border-slate-100 pb-2">
                                                <div>
                                                    <p className="font-semibold text-slate-800">{s.supplier_name}</p>
                                                    <p className="text-[10.5px] text-slate-400">
                                                        {s.invoices_count} nota ({s.credit_count} kredit)
                                                    </p>
                                                </div>
                                                <span className="font-num font-bold text-[#12203B]">{formatRp(s.total)}</span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                            <div className="border-b border-slate-100 px-5 py-4">
                                <h2 className="text-sm font-bold text-slate-900">Rekap Sewa Alat Lintas Proyek</h2>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Alat</th>
                                            <th className="px-4 py-3">Vendor</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Periode</th>
                                            <th className="px-4 py-3 text-right">Biaya</th>
                                            <th className="px-4 py-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {purchasesAndEquipment.equipmentRentals.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                                    Belum ada data sewa alat.
                                                </td>
                                            </tr>
                                        ) : (
                                            purchasesAndEquipment.equipmentRentals.map((r) => (
                                                <tr key={r.id}>
                                                    <td className="px-4 py-3 font-semibold text-slate-900">{r.equipment_name}</td>
                                                    <td className="px-4 py-3 text-slate-600">{r.vendor_name}</td>
                                                    <td className="px-4 py-3 text-slate-600">{r.project_code} · {r.project_name}</td>
                                                    <td className="px-4 py-3 text-slate-600">{r.start_date_formatted} – {r.end_date_formatted}</td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">{formatRp(r.total_cost)}</td>
                                                    <td className="px-4 py-3 uppercase text-[10.5px] font-semibold text-slate-600">{r.status}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* Tab 5: Tenaga Kerja */}
                {tab === 'workforce' && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900">Rekap Payroll per Proyek</h2>
                                        <p className="text-xs text-slate-500">
                                            Total netto: {formatRp(workforceAndSubcontracts.total_payroll_net)}
                                        </p>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3 text-center">Periode</th>
                                                <th className="px-4 py-3 text-right">Netto Dibayar</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {workforceAndSubcontracts.payrollByProject.length === 0 ? (
                                                <tr>
                                                    <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                                                        Belum ada payroll pada periode ini.
                                                    </td>
                                                </tr>
                                            ) : (
                                                workforceAndSubcontracts.payrollByProject.map((p) => (
                                                    <tr key={p.project_id}>
                                                        <td className="px-4 py-3 font-semibold text-slate-900">{p.project_code} · {p.project_name}</td>
                                                        <td className="px-4 py-3 text-center text-slate-600">{p.runs_count}×</td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-slate-900">{formatRp(p.net_paid_total)}</td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900">Saldo Kasbon Aktif</h2>
                                        <p className="text-xs text-slate-500">
                                            Total sisa: {formatRp(workforceAndSubcontracts.total_open_advances)}
                                        </p>
                                    </div>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Pekerja</th>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3 text-right">Sisa</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {workforceAndSubcontracts.openAdvances.length === 0 ? (
                                                <tr>
                                                    <td colSpan={3} className="px-4 py-8 text-center text-slate-400">
                                                        Tidak ada kasbon terbuka.
                                                    </td>
                                                </tr>
                                            ) : (
                                                workforceAndSubcontracts.openAdvances.map((a) => (
                                                    <tr key={a.id}>
                                                        <td className="px-4 py-3 font-semibold text-slate-900">{a.worker_name}</td>
                                                        <td className="px-4 py-3 text-slate-600">{a.project_code}</td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-rose-700">{formatRp(a.remaining_amount)}</td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                <h2 className="text-sm font-bold text-slate-900">Rekap SPK Subkontraktor</h2>
                                <a
                                    href={route('construction.reports.csv', {
                                        type: 'subcontracts',
                                        start_date: filters.start_date,
                                        end_date: filters.end_date,
                                    })}
                                    className="text-xs font-semibold text-[#12203B] hover:underline"
                                >
                                    CSV ↓
                                </a>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">SPK / Subkontraktor</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3 text-center">Progres</th>
                                            <th className="px-4 py-3 text-right">Kontrak</th>
                                            <th className="px-4 py-3 text-right">Dibayar</th>
                                            <th className="px-4 py-3 text-right">Sisa</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {workforceAndSubcontracts.subcontracts.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                                    Belum ada SPK subkontraktor.
                                                </td>
                                            </tr>
                                        ) : (
                                            workforceAndSubcontracts.subcontracts.map((s) => (
                                                <tr key={s.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3">
                                                        <p className="font-semibold text-slate-900">{s.vendor_name}</p>
                                                        <p className="text-[11px] text-slate-400">{s.ref_no} · {s.scope_title}</p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <Link
                                                            href={route('construction.projects.show', s.project_id)}
                                                            className="font-semibold text-[#12203B] hover:underline"
                                                        >
                                                            {s.project_code} · {s.project_name}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3 text-center font-semibold text-slate-700">{s.progress_percent}%</td>
                                                    <td className="font-num px-4 py-3 text-right text-slate-700">{formatRp(s.contract_value)}</td>
                                                    <td className="font-num px-4 py-3 text-right text-emerald-700">{formatRp(s.paid_total)}</td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">{formatRp(s.remaining_amount)}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </ConstructionShell>
    );
}
