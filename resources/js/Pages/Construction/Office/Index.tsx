import * as React from 'react';
import { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Building2,
    Database,
    FileDown,
    FileText,
    HardHat,
    Landmark,
    Receipt,
    ShoppingBasket,
    Truck,
    Wallet,
    Wrench,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { formatCompactRp, formatRp } from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

interface ClientPaymentRow {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    term_name: string;
    account_name: string;
    payment_date: string | null;
    payment_date_formatted: string;
    amount: number;
    reference_number: string | null;
    receipt_url: string;
}

interface EquipmentRentalRow {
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
}

interface OpenAdvanceRow {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    worker_name: string;
    worker_code: string;
    advance_date_formatted: string;
    amount: number;
    repaid_amount: number;
    remaining_amount: number;
    status: string;
}

interface PayrollRow {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    period_label: string;
    payment_date_formatted: string;
    gross_total: number;
    kasbon_deduction_total: number;
    net_paid_total: number;
    pdf_url: string;
}

interface DailyReportRow {
    id: number;
    ref_no: string;
    project_id: number;
    project_code: string;
    project_name: string;
    report_date_formatted: string;
    weather_label: string;
    worker_count: number;
    progress_percent: number;
    status: string;
    pdf_url: string;
}

interface Props extends PageProps {
    financeSummary: {
        total_cash: number;
        bank_cash: number;
        petty_cash: number;
        company_virtual_balance: number;
        accounts_count: number;
    };
    debtSummary: {
        total_payable: number;
        total_receivable: number;
        overdue_count: number;
        due_soon_count: number;
    };
    clientSummary: {
        total_contract_value: number;
        total_client_paid: number;
        total_client_receivable: number;
        payments_count: number;
    };
    purchasesSummary: {
        month_total: number;
        month_count: number;
    };
    equipmentSummary: {
        active_count: number;
        overdue_count: number;
        active_total_cost: number;
        rentals: EquipmentRentalRow[];
    };
    workforceSummary: {
        active_workers_count: number;
        open_advances_count: number;
        open_advances_total: number;
        open_advances: OpenAdvanceRow[];
        recent_payrolls: PayrollRow[];
    };
    clientPayments: ClientPaymentRow[];
    dailyReports: DailyReportRow[];
}

type PanelKey = 'client-payments' | 'workforce' | 'equipment' | 'daily-reports';

export default function ConstructionOfficeIndex({
    financeSummary,
    debtSummary,
    clientSummary,
    purchasesSummary,
    equipmentSummary,
    workforceSummary,
    clientPayments,
    dailyReports,
}: Props) {
    const [activePanel, setActivePanel] = useState<PanelKey>('client-payments');
    const [searchQuery, setSearchQuery] = useState('');

    const q = searchQuery.trim().toLowerCase();

    const filteredPayments = useMemo(() => {
        if (!q) return clientPayments;
        return clientPayments.filter(
            (p) =>
                p.ref_no.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                p.project_name.toLowerCase().includes(q) ||
                p.term_name.toLowerCase().includes(q),
        );
    }, [clientPayments, q]);

    const filteredAdvances = useMemo(() => {
        if (!q) return workforceSummary.open_advances;
        return workforceSummary.open_advances.filter(
            (a) =>
                a.worker_name.toLowerCase().includes(q) ||
                a.project_code.toLowerCase().includes(q) ||
                a.project_name.toLowerCase().includes(q) ||
                a.ref_no.toLowerCase().includes(q),
        );
    }, [workforceSummary.open_advances, q]);

    const filteredPayrolls = useMemo(() => {
        if (!q) return workforceSummary.recent_payrolls;
        return workforceSummary.recent_payrolls.filter(
            (p) =>
                p.ref_no.toLowerCase().includes(q) ||
                p.project_code.toLowerCase().includes(q) ||
                p.project_name.toLowerCase().includes(q),
        );
    }, [workforceSummary.recent_payrolls, q]);

    const filteredRentals = useMemo(() => {
        if (!q) return equipmentSummary.rentals;
        return equipmentSummary.rentals.filter(
            (r) =>
                r.equipment_name.toLowerCase().includes(q) ||
                r.vendor_name.toLowerCase().includes(q) ||
                r.project_code.toLowerCase().includes(q) ||
                r.project_name.toLowerCase().includes(q),
        );
    }, [equipmentSummary.rentals, q]);

    const filteredDailyReports = useMemo(() => {
        if (!q) return dailyReports;
        return dailyReports.filter(
            (r) =>
                r.ref_no.toLowerCase().includes(q) ||
                r.project_code.toLowerCase().includes(q) ||
                r.project_name.toLowerCase().includes(q),
        );
    }, [dailyReports, q]);

    const routeCards = [
        {
            title: 'Kas & Keuangan',
            subtitle: `${financeSummary.accounts_count} rekening · CMPNY ${formatCompactRp(financeSummary.company_virtual_balance)}`,
            metric: formatCompactRp(financeSummary.total_cash),
            href: route('construction.finance.index'),
            icon: Landmark,
            accent: 'bg-emerald-50 text-emerald-700',
        },
        {
            title: 'Hutang & Piutang',
            subtitle:
                debtSummary.overdue_count > 0
                    ? `${debtSummary.overdue_count} lewat jatuh tempo`
                    : `${debtSummary.due_soon_count} jatuh tempo 7 hr`,
            metric: formatCompactRp(debtSummary.total_payable),
            href: route('construction.debts.index'),
            icon: Receipt,
            accent: 'bg-rose-50 text-rose-700',
        },
        {
            title: 'Pembelian & Nota',
            subtitle: `${purchasesSummary.month_count} nota bulan ini`,
            metric: formatCompactRp(purchasesSummary.month_total),
            href: route('construction.purchases.index'),
            icon: ShoppingBasket,
            accent: 'bg-amber-50 text-amber-700',
        },
        {
            title: 'Master Data',
            subtitle: 'Rekening, supplier, material, pekerja & alat',
            metric: `${workforceSummary.active_workers_count} pekerja`,
            href: route('construction.master-data.index'),
            icon: Database,
            accent: 'bg-indigo-50 text-indigo-700',
        },
    ];

    const panelCards: Array<{
        key: PanelKey;
        title: string;
        subtitle: string;
        metric: string;
        icon: typeof Wallet;
        accent: string;
    }> = [
        {
            key: 'client-payments',
            title: 'Pembayaran Klien',
            subtitle: `${clientSummary.payments_count} transaksi masuk terbaru`,
            metric: formatCompactRp(clientSummary.total_client_paid),
            icon: Wallet,
            accent: 'bg-sky-50 text-sky-700',
        },
        {
            key: 'workforce',
            title: 'Rekap Upah & Kasbon',
            subtitle: `${workforceSummary.open_advances_count} kasbon belum lunas`,
            metric: formatCompactRp(workforceSummary.open_advances_total),
            icon: HardHat,
            accent: 'bg-violet-50 text-violet-700',
        },
        {
            key: 'equipment',
            title: 'Inventaris & Sewa Alat',
            subtitle:
                equipmentSummary.overdue_count > 0
                    ? `${equipmentSummary.overdue_count} alat telat kembali`
                    : `${equipmentSummary.active_count} sewa aktif`,
            metric: formatCompactRp(equipmentSummary.active_total_cost),
            icon: Truck,
            accent: 'bg-orange-50 text-orange-700',
        },
        {
            key: 'daily-reports',
            title: 'Laporan Harian (Global)',
            subtitle: `${dailyReports.length} LHP terbaru lintas proyek`,
            metric: `${dailyReports.length} LHP`,
            icon: FileText,
            accent: 'bg-slate-100 text-slate-700',
        },
    ];

    return (
        <ConstructionShell
            activeNav="office"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Cari pembayaran, pekerja, alat, atau LHP lintas proyek..."
            headerActions={
                <Link
                    href={route('construction.reports.index')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                >
                    Laporan &amp; Analisis
                    <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
            }
        >
            <Head title="Perusahaan / Kantor — RIM Konstruksi" />

            <div className="space-y-5">
                {/* Page Header */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#12203B]/5 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#12203B]">
                            <Building2 className="h-3 w-3" />
                            Hub Operasional Pusat
                        </div>
                        <h1 className="text-xl font-bold tracking-tight text-slate-900">
                            Perusahaan / Kantor
                        </h1>
                        <p className="text-xs text-slate-500">
                            Pusat kendali kas, hutang-piutang, pembayaran klien, upah &amp; kasbon, alat, serta LHP lintas semua proyek konstruksi.
                        </p>
                    </div>
                </div>

                {/* 4 Top KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Total Kas &amp; Bank</p>
                        <p className="font-num mt-1 text-xl font-bold text-slate-900">
                            {formatRp(financeSummary.total_cash)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Dana kantor (CMPNY):{' '}
                            <span className="font-semibold text-slate-700">
                                {formatCompactRp(financeSummary.company_virtual_balance)}
                            </span>
                        </p>
                    </div>
                    <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Hutang Berjalan</p>
                        <p className="font-num mt-1 text-xl font-bold text-rose-700">
                            {formatRp(debtSummary.total_payable)}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                            {debtSummary.overdue_count > 0 ? (
                                <>
                                    <AlertTriangle className="h-3 w-3 text-rose-500" />
                                    <span className="font-semibold text-rose-600">
                                        {debtSummary.overdue_count} lewat jatuh tempo
                                    </span>
                                </>
                            ) : (
                                <span>Tidak ada hutang telat bayar</span>
                            )}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-sky-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Piutang Termin Klien</p>
                        <p className="font-num mt-1 text-xl font-bold text-sky-700">
                            {formatRp(clientSummary.total_client_receivable)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                            Dari total kontrak {formatCompactRp(clientSummary.total_contract_value)}
                        </p>
                    </div>
                    <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
                        <p className="text-xs font-semibold text-slate-500">Kasbon &amp; Sewa Aktif</p>
                        <p className="font-num mt-1 text-xl font-bold text-amber-700">
                            {formatRp(workforceSummary.open_advances_total + equipmentSummary.active_total_cost)}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                            {workforceSummary.open_advances_count} kasbon · {equipmentSummary.active_count} alat disewa
                        </p>
                    </div>
                </div>

                {/* 8 Bento Cards (4 direct routes + 4 interactive global panels) */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    {routeCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <Link
                                key={card.title}
                                href={card.href}
                                className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#12203B]/30 hover:shadow-md"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <span className={cn('inline-flex h-10 w-10 items-center justify-center rounded-xl', card.accent)}>
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    <ArrowUpRight className="h-4 w-4 text-slate-300 transition group-hover:text-[#12203B]" />
                                </div>
                                <div className="mt-3">
                                    <p className="text-sm font-bold text-slate-900">{card.title}</p>
                                    <p className="mt-0.5 text-[11px] text-slate-500">{card.subtitle}</p>
                                    <p className="font-num mt-2 text-base font-bold text-[#12203B]">
                                        {card.metric}
                                    </p>
                                </div>
                            </Link>
                        );
                    })}

                    {panelCards.map((card) => {
                        const Icon = card.icon;
                        const isSelected = activePanel === card.key;
                        return (
                            <button
                                key={card.key}
                                type="button"
                                onClick={() => setActivePanel(card.key)}
                                className={cn(
                                    'flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition',
                                    isSelected
                                        ? 'border-[#12203B] bg-[#12203B] text-white shadow-md'
                                        : 'border-slate-200/80 bg-white text-slate-900 hover:border-slate-300 hover:shadow-md',
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <span
                                        className={cn(
                                            'inline-flex h-10 w-10 items-center justify-center rounded-xl',
                                            isSelected ? 'bg-white/15 text-amber-300' : card.accent,
                                        )}
                                    >
                                        <Icon className="h-5 w-5" />
                                    </span>
                                    <span
                                        className={cn(
                                            'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                            isSelected
                                                ? 'bg-amber-400/20 text-amber-200'
                                                : 'bg-slate-100 text-slate-500',
                                        )}
                                    >
                                        {isSelected ? 'Aktif' : 'Lihat'}
                                    </span>
                                </div>
                                <div className="mt-3">
                                    <p className="text-sm font-bold">{card.title}</p>
                                    <p className={cn('mt-0.5 text-[11px]', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                                        {card.subtitle}
                                    </p>
                                    <p className={cn('font-num mt-2 text-base font-bold', isSelected ? 'text-white' : 'text-[#12203B]')}>
                                        {card.metric}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Interactive Cross-Project Panel */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                    {activePanel === 'client-payments' && (
                        <>
                            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Pembayaran Klien Lintas Proyek
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        30 transaksi termin / pelunasan terbaru dari seluruh proyek konstruksi.
                                    </p>
                                </div>
                                <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-700">
                                    {filteredPayments.length} transaksi
                                </span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Ref</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Termin</th>
                                            <th className="px-4 py-3">Rekening</th>
                                            <th className="px-4 py-3 text-right">Nominal</th>
                                            <th className="px-4 py-3 text-right">Kwitansi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredPayments.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                                                    Belum ada data pembayaran klien.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredPayments.map((p) => (
                                                <tr key={p.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3 font-mono font-semibold text-slate-700">
                                                        {p.ref_no}
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600">{p.payment_date_formatted}</td>
                                                    <td className="px-4 py-3">
                                                        <Link
                                                            href={route('construction.projects.show', p.project_id)}
                                                            className="font-semibold text-[#12203B] hover:underline"
                                                        >
                                                            {p.project_code} · {p.project_name}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600">{p.term_name}</td>
                                                    <td className="px-4 py-3 text-slate-600">{p.account_name}</td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                                        {formatRp(p.amount)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <a
                                                            href={p.receipt_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                                                        >
                                                            <FileDown className="h-3 w-3" />
                                                            PDF
                                                        </a>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {activePanel === 'workforce' && (
                        <div className="divide-y divide-slate-200">
                            <div>
                                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                    <div>
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Saldo Kasbon Pekerja Belum Lunas
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Otomatis terpotong FIFO saat proses payroll upah di masing-masing proyek.
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                                        {formatRp(workforceSummary.open_advances_total)}
                                    </span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Ref</th>
                                                <th className="px-4 py-3">Pekerja</th>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3">Tanggal</th>
                                                <th className="px-4 py-3 text-right">Awal</th>
                                                <th className="px-4 py-3 text-right">Sisa</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredAdvances.length === 0 ? (
                                                <tr>
                                                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                                                        Tidak ada kasbon terbuka.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredAdvances.map((a) => (
                                                    <tr key={a.id} className="hover:bg-slate-50/70">
                                                        <td className="px-4 py-3 font-mono font-semibold text-slate-700">{a.ref_no}</td>
                                                        <td className="px-4 py-3 font-semibold text-slate-900">
                                                            {a.worker_name}{' '}
                                                            <span className="font-mono text-[10px] text-slate-400">{a.worker_code}</span>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <Link
                                                                href={route('construction.projects.show', a.project_id)}
                                                                className="font-semibold text-[#12203B] hover:underline"
                                                            >
                                                                {a.project_code} · {a.project_name}
                                                            </Link>
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">{a.advance_date_formatted}</td>
                                                        <td className="font-num px-4 py-3 text-right text-slate-600">{formatRp(a.amount)}</td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-rose-700">
                                                            {formatRp(a.remaining_amount)}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div>
                                <div className="border-b border-slate-100 px-5 py-3.5">
                                    <h3 className="text-sm font-bold text-slate-900">Riwayat Payroll Upah Terbaru</h3>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                            <tr>
                                                <th className="px-4 py-3">Ref</th>
                                                <th className="px-4 py-3">Proyek</th>
                                                <th className="px-4 py-3">Periode</th>
                                                <th className="px-4 py-3 text-right">Bruto</th>
                                                <th className="px-4 py-3 text-right">Pot. Kasbon</th>
                                                <th className="px-4 py-3 text-right">Netto</th>
                                                <th className="px-4 py-3 text-right">Slip</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {filteredPayrolls.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                                                        Belum ada riwayat payroll upah.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredPayrolls.map((p) => (
                                                    <tr key={p.id} className="hover:bg-slate-50/70">
                                                        <td className="px-4 py-3 font-mono font-semibold text-slate-700">{p.ref_no}</td>
                                                        <td className="px-4 py-3">
                                                            <Link
                                                                href={route('construction.projects.show', p.project_id)}
                                                                className="font-semibold text-[#12203B] hover:underline"
                                                            >
                                                                {p.project_code} · {p.project_name}
                                                            </Link>
                                                        </td>
                                                        <td className="px-4 py-3 text-slate-600">{p.period_label}</td>
                                                        <td className="font-num px-4 py-3 text-right text-slate-600">{formatRp(p.gross_total)}</td>
                                                        <td className="font-num px-4 py-3 text-right text-amber-700">{formatRp(p.kasbon_deduction_total)}</td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-slate-900">{formatRp(p.net_paid_total)}</td>
                                                        <td className="px-4 py-3 text-right">
                                                            <a
                                                                href={p.pdf_url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                                                            >
                                                                <FileDown className="h-3 w-3" />
                                                                PDF
                                                            </a>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {activePanel === 'equipment' && (
                        <>
                            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Inventaris &amp; Sewa Alat Aktif
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Pantau alat berat &amp; peralatan yang sedang disewa di semua proyek lapangan.
                                    </p>
                                </div>
                                <Link
                                    href={route('construction.master-data.index')}
                                    className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-100"
                                >
                                    <Wrench className="h-3.5 w-3.5" />
                                    Master Alat
                                </Link>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Ref</th>
                                            <th className="px-4 py-3">Alat</th>
                                            <th className="px-4 py-3">Vendor</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Jadwal Kembali</th>
                                            <th className="px-4 py-3 text-right">Biaya Sewa</th>
                                            <th className="px-4 py-3">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredRentals.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                                                    Tidak ada alat dalam status sewa aktif.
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
                                                    <td className="px-4 py-3 text-slate-600">{r.end_date_formatted}</td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(r.total_cost)}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                                r.is_overdue
                                                                    ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                                                    : 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',
                                                            )}
                                                        >
                                                            {r.is_overdue ? 'Telat Kembali' : 'Disewa'}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}

                    {activePanel === 'daily-reports' && (
                        <>
                            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                                <div>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Laporan Harian Proyek (Global)
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        20 laporan harian (LHP) terbaru lintas seluruh proyek konstruksi.
                                    </p>
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Ref</th>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Proyek</th>
                                            <th className="px-4 py-3">Cuaca</th>
                                            <th className="px-4 py-3 text-center">Pekerja</th>
                                            <th className="px-4 py-3 text-center">Progres</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3 text-right">PDF</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredDailyReports.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                                                    Belum ada laporan harian lapangan.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredDailyReports.map((rep) => (
                                                <tr key={rep.id} className="hover:bg-slate-50/70">
                                                    <td className="px-4 py-3 font-mono font-semibold text-slate-700">{rep.ref_no}</td>
                                                    <td className="px-4 py-3 text-slate-600">{rep.report_date_formatted}</td>
                                                    <td className="px-4 py-3">
                                                        <Link
                                                            href={route('construction.projects.show', rep.project_id)}
                                                            className="font-semibold text-[#12203B] hover:underline"
                                                        >
                                                            {rep.project_code} · {rep.project_name}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600">{rep.weather_label}</td>
                                                    <td className="px-4 py-3 text-center font-semibold text-slate-800">{rep.worker_count}</td>
                                                    <td className="px-4 py-3 text-center font-semibold text-slate-800">{rep.progress_percent}%</td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={cn(
                                                                'inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold uppercase',
                                                                rep.status === 'final'
                                                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                                                    : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
                                                            )}
                                                        >
                                                            {rep.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <a
                                                            href={rep.pdf_url}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                                                        >
                                                            <FileDown className="h-3 w-3" />
                                                            PDF
                                                        </a>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </ConstructionShell>
    );
}
