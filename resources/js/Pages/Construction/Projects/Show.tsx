import * as React from 'react';
import { useEffect, useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import {
    ArrowRight,
    Banknote,
    Boxes,
    Building2,
    Calendar,
    Check,
    ChevronDown,
    ClipboardCheck,
    FileBarChart2,
    FileText,
    Handshake,
    HardHat,
    Landmark,
    LayoutDashboard,
    MapPin,
    Plus,
    Receipt,
    Settings2,
    ShoppingCart,
    Sparkles,
    Trash2,
    TrendingUp,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { AccountCardModal } from '@/Components/construction/AccountCardModal';
import { BankCardAccount } from '@/Components/construction/BankCardWallet';
import { ConstructionDatePicker } from '@/Components/construction/ConstructionDatePicker';
import { RupiahInput } from '@/Components/construction/RupiahInput';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { ProjectAttendanceTab } from '@/Components/construction/ProjectAttendanceTab';
import { ProjectDailyReportsTab } from '@/Components/construction/ProjectDailyReportsTab';
import {
    ClientReceivableDocument,
    ProjectDebtRow,
    ProjectDebtsTab,
} from '@/Components/construction/ProjectDebtsTab';
import { ProjectEquipmentTab } from '@/Components/construction/ProjectEquipmentTab';
import {
    ProjectCashflowMonth,
    ProjectFinanceTab,
    ProjectFinanceTransactionRow,
} from '@/Components/construction/ProjectFinanceTab';
import { ProjectInventoryTab } from '@/Components/construction/ProjectInventoryTab';
import { ProjectOverviewTab } from '@/Components/construction/ProjectOverviewTab';
import {
    ProjectClientPaymentRow,
    ProjectPaymentsTab,
    ProjectPaymentTermRow,
} from '@/Components/construction/ProjectPaymentsTab';
import { ProjectPayrollTab } from '@/Components/construction/ProjectPayrollTab';
import {
    ProjectPurchaseRow,
    ProjectPurchasesTab,
} from '@/Components/construction/ProjectPurchasesTab';
import { ProjectReportsTab } from '@/Components/construction/ProjectReportsTab';
import { ProjectSubcontractorsTab } from '@/Components/construction/ProjectSubcontractorsTab';
import { ProjectTeamTab } from '@/Components/construction/ProjectTeamTab';
import {
    DailyReportRow,
    EquipmentRentalRow,
    MasterEquipmentRow,
    MasterWorkerRow,
    ProjectReportData,
    ProjectWorkerRow,
    SubcontractRow,
    WagePayrollRow,
    WorkerAdvanceRow,
    WorkerAttendanceRow,
} from '@/Components/construction/types';
import {
    formatCompactRp,
    formatRp,
} from '@/lib/construction';
import { cn } from '@/lib/utils';
import { PageProps } from '@/types';

type HubTab =
    | 'hub'
    | 'overview'
    | 'finance'
    | 'payments'
    | 'purchases'
    | 'inventory'
    | 'debts'
    | 'team'
    | 'attendance'
    | 'payroll'
    | 'daily-reports'
    | 'subcontractors'
    | 'equipment'
    | 'reports';

interface ProjectDetail {
    id: number;
    project_code: string;
    name: string;
    client_name: string;
    client_phone: string | null;
    location: string | null;
    cover_image_url?: string | null;
    project_type: string;
    construction_type: string;
    status: string;
    progress_percent: number;
    estimated_budget: number | null;
    retention_percent: number | null;
    start_date: string | null;
    due_date: string | null;
    owner_name: string;
    members_count: number;
    description: string | null;
}

interface ProjectMetrics {
    contract_value: number;
    retention_percent: number;
    retention_amount: number;
    scheduled_terms_total: number;
    unscheduled_contract_diff: number;
    over_scheduled_diff?: number;
    client_paid: number;
    billing_percent: number;
    client_receivable: number;
    other_receivables: number;
    total_receivable: number;
    total_inflow: number;
    total_expenses: number;
    unpaid_payables: number;
    due_soon_payables: number;
    running_profit: number;
    est_margin: number;
    est_margin_percent: number;
    virtual_balance: number;
    free_cash: number;
    this_month_inflow: number;
    this_month_outflow: number;
    petty_cash_balance: number;
    petty_cash_topup_month: number;
    petty_cash_outflow_month: number;
    expense_by_category: Record<string, number>;
    health: string;
}

type TermRow = ProjectPaymentTermRow;
type ClientPaymentRow = ProjectClientPaymentRow;
type PurchaseRow = ProjectPurchaseRow;
type DebtRow = ProjectDebtRow;

interface Props extends PageProps {
    canViewFinancials: boolean;
    activeTab: HubTab;
    initialReportId?: number | null;
    overviewMeta?: {
        today_workers_present: number;
        weekly_avg_expense: number;
        pic_name: string | null;
    };
    todayIso: string;
    project: ProjectDetail;
    metrics: ProjectMetrics | null;
    cashflow12m?: ProjectCashflowMonth[];
    terms: TermRow[];
    clientPayments: ClientPaymentRow[];
    transactions: ProjectFinanceTransactionRow[];
    purchases: PurchaseRow[];
    materialInventory: {
        items: Array<{
            key: string;
            import_id?: number | null;
            material_id?: number | null;
            is_imported?: boolean;
            code: string;
            name: string;
            category: string;
            unit: string;
            total_quantity: number;
            avg_unit_price: number;
            total_value: number;
            transactions_count: number;
            first_purchase_date?: string | null;
            last_purchase_date?: string | null;
            first_purchase_date_formatted?: string | null;
            last_purchase_date_formatted?: string | null;
            purchase_dates_count?: number;
        }>;
        total_spend: number;
        item_types_count: number;
        categories_count: number;
        total_volume: number;
        unpaid_material_debt: number;
        has_imported_recap?: boolean;
    };
    debts: DebtRow[];
    clientReceivables?: ClientReceivableDocument[];
    activityFeed: Array<{
        tag: string;
        date_formatted: string;
        short_date?: string;
        title: string;
        amount: number;
        tab: HubTab;
    }>;
    accounts: BankCardAccount[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    materials: Array<{
        id: number;
        code: string;
        name: string;
        category: string;
        unit: string;
        default_price: number;
    }>;
    categories: Record<string, string>;
    projectWorkers: ProjectWorkerRow[];
    masterWorkers: MasterWorkerRow[];
    workerAttendances: WorkerAttendanceRow[];
    workerAdvances: WorkerAdvanceRow[];
    wagePayrolls: WagePayrollRow[];
    dailyReports: DailyReportRow[];
    subcontracts: SubcontractRow[];
    equipmentRentals: EquipmentRentalRow[];
    masterEquipments: MasterEquipmentRow[];
    projectReport: ProjectReportData | null;
}

export default function ConstructionProjectShow({
    auth,
    canViewFinancials,
    activeTab: initialTab,
    initialReportId = null,
    overviewMeta = {
        today_workers_present: 0,
        weekly_avg_expense: 0,
        pic_name: null,
    },
    todayIso,
    project,
    metrics,
    cashflow12m = [],
    terms,
    clientPayments,
    transactions,
    purchases,
    materialInventory,
    debts,
    clientReceivables = [],
    activityFeed,
    accounts,
    suppliers,
    materials,
    categories,
    projectWorkers,
    masterWorkers,
    workerAttendances,
    workerAdvances,
    wagePayrolls,
    dailyReports,
    subcontracts,
    equipmentRentals,
    masterEquipments,
    projectReport,
}: Props) {
    const [tab, setTab] = useState<HubTab>(initialTab || 'hub');
    const [settingsModal, setSettingsModal] = useState(false);

    useEffect(() => {
        setTab(initialTab || 'hub');
    }, [initialTab]);

    const openModule = (next: HubTab) => {
        setTab(next);
        if (typeof window !== 'undefined') {
            const baseUrl = route('construction.projects.show', project.id);
            const url = next === 'hub' ? baseUrl : `${baseUrl}?tab=${next}`;
            window.history.replaceState(null, '', url);
        }
    };
    const [termsModal, setTermsModal] = useState(false);
    const [txModal, setTxModal] = useState(false);
    const [cardModal, setCardModal] = useState(false);
    const [editingCard, setEditingCard] = useState<BankCardAccount | null>(null);
    const [hubPillarFilter, setHubPillarFilter] = useState<string>('all');

    // 1. Settings Form
    const settingsForm = useForm({
        estimated_budget: project.estimated_budget ?? 0,
        retention_percent: project.retention_percent ?? 0,
        construction_type: project.construction_type || 'Bangunan Baru',
        status: project.status || 'ongoing',
        progress_percent: project.progress_percent ?? 0,
        due_date: project.due_date ?? '',
    });

    // 2. Terms Sync Form
    const termsForm = useForm({
        terms: (terms.length > 0
            ? terms.map((t) => ({
                  id: t.id as number | undefined,
                  name: t.name,
                  percentage: t.percentage,
                  amount: t.amount,
                  target_date: t.target_date ?? '',
                  notes: t.notes ?? '',
              }))
            : [
                  {
                      id: undefined as number | undefined,
                      name: 'Down Payment (DP)',
                      percentage: 30,
                      amount: Math.round(((project.estimated_budget ?? 0) * 30) / 100),
                      target_date: '',
                      notes: '',
                  },
              ]),
    });

    // 3. Project Transaction Form
    const txForm = useForm({
        type: 'expense' as 'income' | 'expense' | 'transfer',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        target_account_id: accounts[1]?.id ? String(accounts[1].id) : accounts[0]?.id ? String(accounts[0].id) : '',
        project_id: String(project.id),
        target_project_id: String(project.id),
        transaction_date: todayIso,
        category: 'operasional',
        amount: 0,
        description: '',
    });

    const openPettyTopUpModal = () => {
        const bankAcc = accounts.find((a) => a.account_type !== 'petty_cash') ?? accounts[0];
        const pettyAcc = accounts.find((a) => a.account_type === 'petty_cash') ?? accounts[1] ?? accounts[0];
        txForm.setData({
            type: 'transfer',
            account_id: bankAcc?.id ? String(bankAcc.id) : '',
            target_account_id: pettyAcc?.id ? String(pettyAcc.id) : '',
            project_id: String(project.id),
            target_project_id: String(project.id),
            transaction_date: todayIso,
            category: 'operasional',
            amount: 0,
            description: 'Top-up Kas Lapangan Proyek',
        });
        setTxModal(true);
    };

    const openPettyExpenseModal = () => {
        const pettyAcc = accounts.find((a) => a.account_type === 'petty_cash') ?? accounts[0];
        txForm.setData({
            type: 'expense',
            account_id: pettyAcc?.id ? String(pettyAcc.id) : '',
            target_account_id: pettyAcc?.id ? String(pettyAcc.id) : '',
            project_id: String(project.id),
            target_project_id: String(project.id),
            transaction_date: todayIso,
            category: 'operasional',
            amount: 0,
            description: '',
        });
        setTxModal(true);
    };

    const handleAutoGenTerms = () => {
        const contract = project.estimated_budget ?? 0;
        const ret = project.retention_percent ?? 0;
        const billablePct = Math.max(0, 100 - ret);
        const defs =
            ret > 0
                ? [
                      { name: 'Down Payment (DP)', pct: Math.min(30, billablePct) },
                      { name: 'Termin I (Struktur)', pct: Math.min(35, Math.max(0, billablePct - 30)) },
                      { name: 'Termin II (Finishing)', pct: Math.max(0, billablePct - 65) },
                      { name: `Retensi (${ret}%)`, pct: ret },
                  ].filter((d) => d.pct > 0)
                : [
                      { name: 'Down Payment (DP)', pct: 30 },
                      { name: 'Termin I', pct: 40 },
                      { name: 'Termin II (Pelunasan)', pct: 30 },
                  ];

        termsForm.setData(
            'terms',
            defs.map((d) => ({
                id: undefined,
                name: d.name,
                percentage: d.pct,
                amount: Math.round((contract * d.pct) / 100),
                target_date: '',
                notes: '',
            })),
        );
    };

    const activeDebtsCount = debts.filter((d) => d.remaining_amount > 0).length;

    const hubPillars: Array<{
        pillar: string;
        pillarTitle: string;
        cards: Array<{
            id: Exclude<HubTab, 'hub'> | string;
            title: string;
            description: string;
            stat: string;
            icon: typeof LayoutDashboard;
            iconBg: string;
            iconText: string;
            hidden?: boolean;
            upcoming?: string;
        }>;
    }> = [
        {
            pillar: 'INSIGHT',
            pillarTitle: 'Insight & Pelaporan',
            cards: [
                {
                    id: 'overview',
                    title: 'Overview Proyek',
                    description: 'Ringkasan & margin',
                    stat:
                        canViewFinancials && metrics
                            ? `Est. Margin ${metrics.est_margin_percent}% · ${metrics.health}`
                            : `Progres Fisik ${project.progress_percent}%`,
                    icon: LayoutDashboard,
                    iconBg: 'bg-blue-50',
                    iconText: 'text-blue-700',
                },
                {
                    id: 'daily-reports',
                    title: 'Laporan Harian (LHP)',
                    description: 'Laporan & foto harian',
                    stat: `${dailyReports.length} Laporan`,
                    icon: FileText,
                    iconBg: 'bg-cyan-50',
                    iconText: 'text-cyan-700',
                },
                {
                    id: 'reports',
                    title: 'Laporan & Export Proyek',
                    description: 'Laba rugi & ekspor',
                    stat: projectReport ? `Margin ${projectReport.margin_percent}%` : '8 Sub-Laporan',
                    icon: FileBarChart2,
                    iconBg: 'bg-violet-50',
                    iconText: 'text-violet-700',
                    hidden: !canViewFinancials,
                },
            ],
        },
        {
            pillar: 'CAPITAL',
            pillarTitle: 'Keuangan & Tagihan',
            cards: [
                {
                    id: 'finance',
                    title: 'Keuangan Proyek',
                    description: 'Kas, bank & mutasi',
                    stat: metrics ? `Saldo ${formatCompactRp(metrics.virtual_balance)}` : '0 Mutasi',
                    icon: Landmark,
                    iconBg: 'bg-emerald-50',
                    iconText: 'text-emerald-700',
                    hidden: !canViewFinancials,
                },
                {
                    id: 'payments',
                    title: 'Pembayaran Klien',
                    description: 'Termin & kwitansi',
                    stat: metrics
                        ? `Masuk ${metrics.billing_percent}% · ${terms.length} Termin`
                        : `${terms.length} Termin`,
                    icon: Wallet,
                    iconBg: 'bg-teal-50',
                    iconText: 'text-teal-700',
                    hidden: !canViewFinancials,
                },
                {
                    id: 'debts',
                    title: 'Hutang & Piutang',
                    description: 'Kewajiban & jatuh tempo',
                    stat:
                        metrics && metrics.unpaid_payables > 0
                            ? `${activeDebtsCount} Aktif · ${formatCompactRp(metrics.unpaid_payables)}`
                            : 'Tidak ada hutang aktif',
                    icon: Receipt,
                    iconBg: 'bg-rose-50',
                    iconText: 'text-rose-700',
                    hidden: !canViewFinancials,
                },
            ],
        },
        {
            pillar: 'MATERIAL',
            pillarTitle: 'Material & Pengadaan',
            cards: [
                {
                    id: 'purchases',
                    title: 'Pembelian Material',
                    description: 'Belanja & nota material',
                    stat: `${purchases.length} Nota · ${formatCompactRp(materialInventory.total_spend)}`,
                    icon: ShoppingCart,
                    iconBg: 'bg-amber-50',
                    iconText: 'text-amber-700',
                },
                {
                    id: 'inventory',
                    title: 'Material Proyek',
                    description: 'Stok & volume masuk',
                    stat: `${materialInventory.item_types_count} Jenis · ${materialInventory.total_volume} unit`,
                    icon: Boxes,
                    iconBg: 'bg-indigo-50',
                    iconText: 'text-indigo-700',
                },
            ],
        },
        {
            pillar: 'HUMAN',
            pillarTitle: 'Tenaga Kerja & Subkon',
            cards: [
                {
                    id: 'team',
                    title: 'Tim Proyek (Tukang)',
                    description: 'Daftar kru & tarif',
                    stat: `${projectWorkers.filter((w) => w.is_active).length} Kru Aktif`,
                    icon: HardHat,
                    iconBg: 'bg-orange-50',
                    iconText: 'text-orange-700',
                },
                {
                    id: 'attendance',
                    title: 'Absensi Pekerja',
                    description: 'Kehadiran & lembur',
                    stat: `${workerAttendances.length} Log Absensi`,
                    icon: ClipboardCheck,
                    iconBg: 'bg-sky-50',
                    iconText: 'text-sky-700',
                },
                {
                    id: 'payroll',
                    title: 'Upah Pekerja & Kasbon',
                    description: 'Gaji & potongan kasbon',
                    stat: `${wagePayrolls.length} Payroll · ${workerAdvances.filter((a) => a.remaining_amount > 0).length} Kasbon`,
                    icon: Banknote,
                    iconBg: 'bg-emerald-50',
                    iconText: 'text-emerald-700',
                    hidden: !canViewFinancials,
                },
                {
                    id: 'subcontractors',
                    title: 'Subkon & Borongan (SPK)',
                    description: 'Kontrak SPK & progres',
                    stat: `${subcontracts.filter((s) => s.status === 'active').length} SPK Aktif`,
                    icon: Handshake,
                    iconBg: 'bg-amber-50',
                    iconText: 'text-amber-700',
                    hidden: !canViewFinancials,
                },
            ],
        },
        {
            pillar: 'EQUIPMENT',
            pillarTitle: 'Peralatan Lapangan',
            cards: [
                {
                    id: 'equipment',
                    title: 'Sewa Alat',
                    description: 'Rental & jadwal kembali',
                    stat: `${equipmentRentals.filter((e) => e.status === 'active').length} Aktif`,
                    icon: Wrench,
                    iconBg: 'bg-cyan-50',
                    iconText: 'text-cyan-700',
                },
            ],
        },
    ];

    const PILLAR_STYLE_MAP: Record<string, { badge: string; label: string }> = {
        INSIGHT: { badge: 'bg-sky-50 text-sky-700', label: 'Insight' },
        CAPITAL: { badge: 'bg-emerald-50 text-emerald-700', label: 'Keuangan' },
        MATERIAL: { badge: 'bg-amber-50 text-amber-700', label: 'Material' },
        HUMAN: { badge: 'bg-orange-50 text-orange-700', label: 'SDM & Subkon' },
        EQUIPMENT: { badge: 'bg-cyan-50 text-cyan-700', label: 'Peralatan' },
    };

    const ICON_SOLID_MAP: Record<string, { box: string; hover: string; footer: string }> = {
        overview: { box: 'bg-[#0284C7] text-white', hover: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(2,132,199,0.28)]', footer: 'group-hover:text-sky-700' },
        'daily-reports': { box: 'bg-[#06B6D4] text-white', hover: 'hover:border-cyan-300 hover:shadow-[0_8px_24px_-8px_rgba(6,182,212,0.28)]', footer: 'group-hover:text-cyan-700' },
        reports: { box: 'bg-[#8B5CF6] text-white', hover: 'hover:border-violet-300 hover:shadow-[0_8px_24px_-8px_rgba(139,92,246,0.28)]', footer: 'group-hover:text-violet-700' },
        finance: { box: 'bg-[#10B981] text-white', hover: 'hover:border-emerald-300 hover:shadow-[0_8px_24px_-8px_rgba(16,185,129,0.28)]', footer: 'group-hover:text-emerald-700' },
        payments: { box: 'bg-[#14B8A6] text-white', hover: 'hover:border-teal-300 hover:shadow-[0_8px_24px_-8px_rgba(20,184,166,0.28)]', footer: 'group-hover:text-teal-700' },
        debts: { box: 'bg-[#F43F5E] text-white', hover: 'hover:border-rose-300 hover:shadow-[0_8px_24px_-8px_rgba(244,63,94,0.28)]', footer: 'group-hover:text-rose-600' },
        purchases: { box: 'bg-[#F59E0B] text-white', hover: 'hover:border-amber-300 hover:shadow-[0_8px_24px_-8px_rgba(245,158,11,0.28)]', footer: 'group-hover:text-amber-700' },
        inventory: { box: 'bg-[#6366F1] text-white', hover: 'hover:border-indigo-300 hover:shadow-[0_8px_24px_-8px_rgba(99,102,241,0.28)]', footer: 'group-hover:text-indigo-700' },
        team: { box: 'bg-[#EA580C] text-white', hover: 'hover:border-orange-300 hover:shadow-[0_8px_24px_-8px_rgba(234,88,12,0.28)]', footer: 'group-hover:text-orange-700' },
        attendance: { box: 'bg-[#0EA5E9] text-white', hover: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(14,165,233,0.28)]', footer: 'group-hover:text-sky-700' },
        payroll: { box: 'bg-[#059669] text-white', hover: 'hover:border-emerald-300 hover:shadow-[0_8px_24px_-8px_rgba(5,150,105,0.28)]', footer: 'group-hover:text-emerald-700' },
        subcontractors: { box: 'bg-[#CA8A04] text-white', hover: 'hover:border-yellow-400 hover:shadow-[0_8px_24px_-8px_rgba(202,138,4,0.26)]', footer: 'group-hover:text-yellow-700' },
        equipment: { box: 'bg-[#0891B2] text-white', hover: 'hover:border-cyan-300 hover:shadow-[0_8px_24px_-8px_rgba(8,145,178,0.28)]', footer: 'group-hover:text-cyan-700' },
    };

    const allVisibleHubCards = hubPillars.flatMap((group) =>
        group.cards
            .filter((c) => !c.hidden)
            .map((c) => ({ ...c, pillar: group.pillar })),
    );

    const filteredHubCards =
        hubPillarFilter === 'all'
            ? allVisibleHubCards
            : allVisibleHubCards.filter((c) => c.pillar === hubPillarFilter);

    const pillarFilterOptions = [
        { key: 'all', label: 'Semua', count: allVisibleHubCards.length },
        ...hubPillars
            .map((g) => ({
                key: g.pillar,
                label: PILLAR_STYLE_MAP[g.pillar]?.label ?? g.pillarTitle,
                count: g.cards.filter((c) => !c.hidden).length,
            }))
            .filter((g) => g.count > 0),
    ];

    return (
        <ConstructionShell
            activeNav="projects"
            minimalHeader
            backHref={tab === 'hub' ? route('construction.projects.index') : undefined}
        >
            <Head title={`${project.project_code} ${project.name} — RIM Konstruksi`} />

            <div className="space-y-5">
                {tab === 'hub' ? (
                    /* VIEW 1: BALANCED 4-COLUMN HOLSITE PROJECT BENTO HUB */
                    <>
                        {/* Deep-Navy Executive Architectural Project Hero Banner */}
                        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B172A] via-[#122647] to-[#1B3E75] p-6 text-white shadow-lg">
                            {/* Ambient radial glow accents */}
                            <div className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-sky-400/20 blur-3xl" />
                            <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />

                            <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                                <div className="flex min-w-0 items-start gap-4">
                                    {project.cover_image_url ? (
                                        <img
                                            src={project.cover_image_url}
                                            alt={project.name}
                                            className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-md ring-2 ring-white/15 sm:h-20 sm:w-20"
                                        />
                                    ) : (
                                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-amber-300 ring-1 ring-white/15 backdrop-blur-sm sm:h-20 sm:w-20">
                                            <Building2 className="h-8 w-8 sm:h-9 sm:w-9" />
                                        </div>
                                    )}

                                    <div className="min-w-0 flex-1">
                                        <h1 className="truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
                                            {project.name}
                                        </h1>

                                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                                            <span>
                                                Klien: <strong className="font-semibold text-white">{project.client_name}</strong>
                                            </span>
                                            {project.location && (
                                                <span className="inline-flex items-center gap-1">
                                                    <MapPin className="h-3.5 w-3.5 text-sky-300" />
                                                    {project.location}
                                                </span>
                                            )}
                                            <span>
                                                PJ: <strong className="font-medium text-white">{project.owner_name}</strong>
                                            </span>
                                            {project.due_date && (
                                                <span className="inline-flex items-center gap-1">
                                                    <Calendar className="h-3.5 w-3.5 text-amber-300" />
                                                    Target {project.due_date}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => openModule('overview')}
                                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/15 px-4 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm transition hover:bg-white/25"
                                    >
                                        <LayoutDashboard className="h-3.5 w-3.5" />
                                        Overview Proyek
                                    </button>
                                    {canViewFinancials && (
                                        <button
                                            type="button"
                                            onClick={() => setSettingsModal(true)}
                                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-bold text-[#0B172A] shadow-sm transition hover:bg-amber-300"
                                        >
                                            <Settings2 className="h-3.5 w-3.5" />
                                            Atur Kontrak
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Bottom 4-Column Frosted Glass KPI Strip */}
                            {canViewFinancials && metrics ? (
                                <div className="relative mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 lg:grid-cols-4">
                                    <div className="rounded-2xl bg-white/[0.07] p-3.5 ring-1 ring-white/10 backdrop-blur-sm">
                                        <p className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
                                            Nilai Kontrak
                                        </p>
                                        <p className="font-num mt-1 text-base font-bold text-white sm:text-lg">
                                            {formatRp(metrics.contract_value)}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            Retensi {metrics.retention_percent}% ({formatCompactRp(metrics.retention_amount)})
                                        </p>
                                    </div>

                                    <div className="rounded-2xl bg-white/[0.07] p-3.5 ring-1 ring-white/10 backdrop-blur-sm">
                                        <p className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
                                            Realisasi Biaya
                                        </p>
                                        <p className="font-num mt-1 text-base font-bold text-rose-200 sm:text-lg">
                                            {formatRp(metrics.total_expenses)}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            {metrics.contract_value > 0
                                                ? `${Math.round((metrics.total_expenses / metrics.contract_value) * 100)}% dari nilai kontrak`
                                                : '0% dari nilai kontrak'}
                                        </p>
                                    </div>

                                    <div className="rounded-2xl bg-white/[0.07] p-3.5 ring-1 ring-white/10 backdrop-blur-sm">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
                                                Estimasi Margin
                                            </p>
                                            <span
                                                className={cn(
                                                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                                                    metrics.est_margin < 0
                                                        ? 'bg-rose-400/25 text-rose-200'
                                                        : 'bg-amber-400/25 text-amber-200',
                                                )}
                                            >
                                                {metrics.est_margin_percent}%
                                            </span>
                                        </div>
                                        <p
                                            className={cn(
                                                'font-num mt-1 text-base font-bold sm:text-lg',
                                                metrics.est_margin < 0 ? 'text-rose-300' : 'text-amber-300',
                                            )}
                                        >
                                            {formatRp(metrics.est_margin)}
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            Proyeksi laba kotor berjalan
                                        </p>
                                    </div>

                                    <div className="rounded-2xl bg-white/[0.07] p-3.5 ring-1 ring-white/10 backdrop-blur-sm">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="text-[10.5px] font-semibold tracking-wider text-slate-300 uppercase">
                                                Progres Fisik
                                            </p>
                                            <span className="font-num text-xs font-bold text-sky-300">
                                                {project.progress_percent}%
                                            </span>
                                        </div>
                                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/15">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                                                style={{
                                                    width: `${Math.min(100, Math.max(0, project.progress_percent))}%`,
                                                }}
                                            />
                                        </div>
                                        <p className="mt-2 text-[11px] text-slate-400">
                                            {projectWorkers.filter((w) => w.is_active).length} kru aktif · {dailyReports.length} LHP
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="relative mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                                    <div className="flex flex-1 items-center gap-3">
                                        <span className="text-xs font-semibold text-slate-300">Progres Fisik</span>
                                        <div className="h-2 max-w-xs flex-1 overflow-hidden rounded-full bg-white/15">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                                                style={{ width: `${Math.min(100, Math.max(0, project.progress_percent))}%` }}
                                            />
                                        </div>
                                        <strong className="font-num text-xs text-sky-300">{project.progress_percent}%</strong>
                                    </div>
                                    <span className="text-xs text-slate-300">
                                        {projectWorkers.filter((w) => w.is_active).length} kru aktif · {dailyReports.length} Laporan Harian
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Pillar Filter Pill Bar */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-bold text-slate-800">Modul Operasional Proyek</h2>
                                <p className="text-[11.5px] text-slate-500">Pilih modul untuk mengelola keuangan, material, SDM, dan pelaporan proyek.</p>
                            </div>
                            <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-slate-200/80 bg-slate-100/80 p-1">
                                {pillarFilterOptions.map((opt) => (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => setHubPillarFilter(opt.key)}
                                        className={cn(
                                            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition',
                                            hubPillarFilter === opt.key
                                                ? 'bg-white text-blue-600 shadow-xs'
                                                : 'text-slate-600 hover:text-slate-900',
                                        )}
                                    >
                                        {opt.label}
                                        <span
                                            className={cn(
                                                'rounded-full px-1.5 py-0.2 text-[10px]',
                                                hubPillarFilter === opt.key
                                                    ? 'bg-blue-50 text-blue-600'
                                                    : 'bg-slate-200/70 text-slate-500',
                                            )}
                                        >
                                            {opt.count}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Balanced 4-Column Holsite Bento Grid */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {filteredHubCards.map((card) => {
                                const Icon = card.icon;
                                const isUpcoming = Boolean(card.upcoming);
                                const theme = ICON_SOLID_MAP[card.id] ?? {
                                    box: 'bg-[#12203B] text-white',
                                    hover: 'hover:border-slate-300 hover:shadow-md',
                                    footer: 'group-hover:text-slate-900',
                                };
                                const pillarMeta = PILLAR_STYLE_MAP[card.pillar] ?? {
                                    badge: 'bg-slate-100 text-slate-600',
                                    label: card.pillar,
                                };

                                return (
                                    <button
                                        key={card.id}
                                        type="button"
                                        disabled={isUpcoming}
                                        onClick={() => {
                                            if (!isUpcoming) {
                                                openModule(card.id as Exclude<HubTab, 'hub'>);
                                            }
                                        }}
                                        className={cn(
                                            'group flex min-h-[146px] flex-col justify-between rounded-2xl border p-4 text-left transition-all duration-200',
                                            isUpcoming
                                                ? 'cursor-not-allowed border-dashed border-slate-200 bg-slate-50/70 opacity-75'
                                                : cn(
                                                      'border-slate-200/80 bg-white shadow-xs hover:-translate-y-0.5',
                                                      theme.hover,
                                                  ),
                                        )}
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <span
                                                    className={cn(
                                                        'flex h-9 w-9 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-105',
                                                        theme.box,
                                                    )}
                                                >
                                                    <Icon className="h-4.5 w-4.5" />
                                                </span>
                                                <span
                                                    className={cn(
                                                        'rounded-md px-2 py-0.5 text-[9px] font-bold tracking-wider uppercase',
                                                        isUpcoming
                                                            ? 'bg-slate-200/80 text-slate-600'
                                                            : pillarMeta.badge,
                                                    )}
                                                >
                                                    {isUpcoming ? card.upcoming : card.pillar}
                                                </span>
                                            </div>
                                            <h3 className="mt-3 text-[14px] font-bold tracking-tight text-slate-900">
                                                {card.title}
                                            </h3>
                                            <p className="mt-0.5 truncate text-[11.5px] text-slate-400">
                                                {card.description}
                                            </p>
                                        </div>

                                        <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5">
                                            <span className="font-num truncate pr-2 text-[11.5px] font-semibold text-slate-700">
                                                {card.stat}
                                            </span>
                                            {!isUpcoming && (
                                                <ArrowRight
                                                    className={cn(
                                                        'h-4 w-4 shrink-0 text-slate-300 transition-all duration-200 group-hover:translate-x-1',
                                                        theme.footer,
                                                    )}
                                                />
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </>
                ) : null}

                {/* TAB 1: OVERVIEW */}
                {tab === 'overview' && (
                    <ProjectOverviewTab
                        project={project}
                        metrics={metrics}
                        todayIso={todayIso}
                        canViewFinancials={canViewFinancials}
                        overviewMeta={overviewMeta}
                        debts={debts}
                        terms={terms}
                        activityFeed={activityFeed
                            .filter((a) => a.tab !== 'hub' && a.tab !== 'overview' && a.tab !== 'inventory' && a.tab !== 'team' && a.tab !== 'reports')
                            .map((a) => ({
                                ...a,
                                tab: a.tab as 'finance' | 'payments' | 'purchases' | 'debts' | 'attendance' | 'payroll' | 'subcontractors' | 'equipment' | 'daily-reports',
                            }))}
                        onBackToHub={() => openModule('hub')}
                        onOpenModule={(target) => openModule(target)}
                    />
                )}

                {/* TAB 2: KEUANGAN & KAS PROYEK */}
                {tab === 'finance' && canViewFinancials && (
                    <ProjectFinanceTab
                        project={project}
                        metrics={metrics}
                        transactions={transactions}
                        cashflow12m={cashflow12m}
                        accounts={accounts}
                        categories={categories}
                        onBackToHub={() => openModule('hub')}
                        onOpenTxModal={() => setTxModal(true)}
                        onOpenAddCardModal={() => {
                            setEditingCard(null);
                            setCardModal(true);
                        }}
                        onEditCard={(acc) => {
                            setEditingCard(acc);
                            setCardModal(true);
                        }}
                        onOpenTopUpModal={openPettyTopUpModal}
                        onOpenPettyExpenseModal={openPettyExpenseModal}
                    />
                )}

                {/* TAB 3: PEMBAYARAN KLIEN (TERMIN + PARTIAL + KWITANSI PDF) */}
                {tab === 'payments' && canViewFinancials && metrics && (
                    <ProjectPaymentsTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        clientName={project.client_name}
                        todayIso={todayIso}
                        accounts={accounts}
                        metrics={{
                            contract_value: metrics.contract_value,
                            client_receivable: metrics.client_receivable,
                            client_paid: metrics.client_paid,
                            unscheduled_contract_diff: metrics.unscheduled_contract_diff,
                            over_scheduled_diff: metrics.over_scheduled_diff ?? 0,
                            retention_percent: metrics.retention_percent,
                            retention_amount: metrics.retention_amount,
                        }}
                        terms={terms}
                        clientPayments={clientPayments}
                        onBackToHub={() => openModule('hub')}
                        onOpenManageTerms={() => setTermsModal(true)}
                    />
                )}

                {/* TAB 4: PEMBELIAN MATERIAL PROYEK */}
                {tab === 'purchases' && (
                    <ProjectPurchasesTab
                        projectId={project.id}
                        projectName={project.name}
                        todayIso={todayIso}
                        canViewFinancials={canViewFinancials}
                        purchases={purchases}
                        suppliers={suppliers}
                        materials={materials}
                        accounts={accounts}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB 5: MATERIAL PROYEK (AUTO-AGGREGATED) */}
                {tab === 'inventory' && (
                    <ProjectInventoryTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        materialInventory={materialInventory}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB 6: HUTANG & PIUTANG PROYEK */}
                {tab === 'debts' && canViewFinancials && (
                    <ProjectDebtsTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        clientReceivables={clientReceivables}
                        todayIso={todayIso}
                        clientReceivable={metrics?.client_receivable ?? 0}
                        debts={debts}
                        suppliers={suppliers}
                        accounts={accounts}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB: TIM PROYEK (TUKANG) */}
                {tab === 'team' && (
                    <ProjectTeamTab
                        projectId={project.id}
                        projectName={project.name}
                        todayIso={todayIso}
                        canViewFinancials={canViewFinancials}
                        projectWorkers={projectWorkers}
                        masterWorkers={masterWorkers}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB: ABSENSI PEKERJA */}
                {tab === 'attendance' && (
                    <ProjectAttendanceTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        todayIso={todayIso}
                        projectWorkers={projectWorkers}
                        workerAttendances={workerAttendances}
                        onBackToHub={() => openModule('hub')}
                        onOpenTeamTab={() => openModule('team')}
                    />
                )}

                {/* TAB: UPAH PEKERJA & KASBON */}
                {tab === 'payroll' && canViewFinancials && (
                    <ProjectPayrollTab
                        projectId={project.id}
                        projectName={project.name}
                        todayIso={todayIso}
                        projectWorkers={projectWorkers}
                        workerAttendances={workerAttendances}
                        workerAdvances={workerAdvances}
                        wagePayrolls={wagePayrolls}
                        accounts={accounts}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB: LAPORAN HARIAN PROYEK (LHP) */}
                {tab === 'daily-reports' && (
                    <ProjectDailyReportsTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        clientName={project.client_name}
                        projectProgressPercent={project.progress_percent}
                        currentUserName={auth?.user?.name || project.owner_name}
                        todayIso={todayIso}
                        initialReportId={initialReportId}
                        dailyReports={dailyReports}
                        workerAttendances={workerAttendances}
                        purchases={purchases}
                        onBackToHub={() => openModule('hub')}
                        onOpenAttendanceTab={() => openModule('attendance')}
                        onOpenPurchasesTab={() => openModule('purchases')}
                    />
                )}

                {/* TAB: SUBKON & BORONGAN (SPK) */}
                {tab === 'subcontractors' && canViewFinancials && (
                    <ProjectSubcontractorsTab
                        projectId={project.id}
                        projectName={project.name}
                        todayIso={todayIso}
                        subcontracts={subcontracts}
                        suppliers={suppliers}
                        accounts={accounts}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB: SEWA ALAT */}
                {tab === 'equipment' && (
                    <ProjectEquipmentTab
                        projectId={project.id}
                        projectName={project.name}
                        todayIso={todayIso}
                        canViewFinancials={canViewFinancials}
                        equipmentRentals={equipmentRentals}
                        masterEquipments={masterEquipments}
                        suppliers={suppliers}
                        accounts={accounts}
                        onBackToHub={() => openModule('hub')}
                    />
                )}

                {/* TAB: LAPORAN & EXPORT PROYEK */}
                {tab === 'reports' && canViewFinancials && projectReport && (
                    <ProjectReportsTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        clientName={project.client_name}
                        contractValue={metrics?.contract_value ?? project.estimated_budget ?? 0}
                        report={projectReport}
                        onBackToHub={() => openModule('hub')}
                    />
                )}
            </div>

            {/* MODAL: ATUR KONTRAK & PROGRES (Holsite 1:1) */}
            {settingsModal && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            settingsForm.put(route('construction.projects.settings', project.id), {
                                preserveScroll: true,
                                onSuccess: () => setSettingsModal(false),
                            });
                        }}
                        className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-2xl bg-[#EDF1F7] shadow-2xl"
                    >
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
                            <div className="flex items-center gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-blue-600 shadow-2xs">
                                    <Settings2 className="h-4 w-4" />
                                </span>
                                <div>
                                    <h2 className="text-[17px] font-bold tracking-tight text-slate-900">
                                        Pengaturan Kontrak &amp; Progres
                                    </h2>
                                    <p className="mt-0.5 text-xs text-slate-500">
                                        {project.project_code} — {project.name}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSettingsModal(false)}
                                aria-label="Tutup"
                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-300/70 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Body Cards */}
                        <div className="flex-1 space-y-3 overflow-y-auto px-6 pb-4">
                            {/* Card 1: Detail Kontrak */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center gap-2">
                                    <Wallet className="h-4 w-4 text-emerald-600" />
                                    <h3 className="text-[13.5px] font-bold text-slate-900">Detail Kontrak</h3>
                                </div>

                                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                                    <div className="sm:col-span-2">
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Nilai Kontrak <span className="text-rose-500">*</span>
                                        </label>
                                        <RupiahInput
                                            min={0}
                                            required
                                            value={settingsForm.data.estimated_budget}
                                            onValueChange={(val) => settingsForm.setData('estimated_budget', val)}
                                            className="h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 px-3 text-[13px] font-bold text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                        />
                                    </div>
                                    <div>
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                            Retensi (%)
                                        </label>
                                        <div className="relative flex items-center">
                                            <input
                                                type="number"
                                                min={0}
                                                max={50}
                                                step="0.5"
                                                value={settingsForm.data.retention_percent}
                                                onChange={(e) =>
                                                    settingsForm.setData('retention_percent', Number(e.target.value || 0))
                                                }
                                                className="font-num h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-7 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                            />
                                            <span className="pointer-events-none absolute right-2.5 text-xs font-semibold text-slate-400">
                                                %
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Card 2: Status & Progres Lapangan */}
                            <div className="rounded-xl border border-slate-200/70 bg-white p-4 shadow-2xs">
                                <div className="mb-3.5 flex items-center gap-2">
                                    <TrendingUp className="h-4 w-4 text-violet-600" />
                                    <h3 className="text-[13.5px] font-bold text-slate-900">Status &amp; Progres Lapangan</h3>
                                </div>

                                <div className="space-y-3.5">
                                    <div>
                                        <div className="mb-1.5 flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-700">
                                                Progres Fisik (%)
                                            </label>
                                            <span className="font-num text-xs font-bold text-blue-600">
                                                {Math.min(100, Math.max(0, Number(settingsForm.data.progress_percent || 0)))}%
                                            </span>
                                        </div>
                                        <div className="relative flex items-center">
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                value={settingsForm.data.progress_percent}
                                                onChange={(e) =>
                                                    settingsForm.setData('progress_percent', Number(e.target.value || 0))
                                                }
                                                className="font-num h-10 w-full rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-8 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                            />
                                            <span className="pointer-events-none absolute right-3 text-xs font-semibold text-slate-400">
                                                %
                                            </span>
                                        </div>
                                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] transition-all duration-300"
                                                style={{
                                                    width: `${Math.min(100, Math.max(0, Number(settingsForm.data.progress_percent || 0)))}%`,
                                                }}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                                Status Proyek
                                            </label>
                                            <div className="relative">
                                                <select
                                                    value={settingsForm.data.status}
                                                    onChange={(e) => settingsForm.setData('status', e.target.value)}
                                                    className="h-10 w-full appearance-none rounded-[8px] border border-slate-200/90 bg-slate-50/70 pl-3 pr-9 text-[13px] font-medium text-slate-800 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15"
                                                >
                                                    <option value="planning">Persiapan</option>
                                                    <option value="ongoing">Sedang Berjalan</option>
                                                    <option value="review">Inspeksi / BAST</option>
                                                    <option value="retention">Masa Retensi</option>
                                                    <option value="done_unpaid">Menunggu Pelunasan</option>
                                                    <option value="on_hold">Ditunda</option>
                                                    <option value="done">Selesai</option>
                                                </select>
                                                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                                                Target Selesai
                                            </label>
                                            <ConstructionDatePicker
                                                value={settingsForm.data.due_date}
                                                onChange={(val) => settingsForm.setData('due_date', val)}
                                                placeholder="Pilih tanggal..."
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-[#F4F7FB] px-6 py-3.5">
                            <button
                                type="button"
                                onClick={() => setSettingsModal(false)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                                <X className="h-3.5 w-3.5 text-rose-500" />
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={settingsForm.processing}
                                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-gradient-to-r from-[#0F3D91] to-[#1D63DC] px-4 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-50"
                            >
                                <Check className="h-3.5 w-3.5" />
                                {settingsForm.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* MODAL: KELOLA TERMIN */}
            {termsModal && (
                <div
                    onClick={() => setTermsModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">Kelola Jadwal Termin Pembayaran Klien</h2>
                            <button type="button" onClick={() => setTermsModal(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                termsForm.put(route('construction.projects.terms.sync', project.id), {
                                    preserveScroll: true,
                                    onSuccess: () => setTermsModal(false),
                                });
                            }}
                            className="flex-1 space-y-3 overflow-y-auto p-5"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs text-slate-500">
                                    Nilai Kontrak: <strong className="font-num text-slate-900">{formatRp(project.estimated_budget)}</strong>
                                </p>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={handleAutoGenTerms}
                                        className="inline-flex items-center gap-1 rounded-full bg-[#12203B] px-3 py-1 text-[11px] font-semibold text-white"
                                    >
                                        <Sparkles className="h-3 w-3 text-amber-300" /> Auto-Gen
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            termsForm.setData('terms', [
                                                ...termsForm.data.terms,
                                                {
                                                    id: undefined,
                                                    name: `Termin ${termsForm.data.terms.length + 1}`,
                                                    percentage: 0,
                                                    amount: 0,
                                                    target_date: '',
                                                    notes: '',
                                                },
                                            ])
                                        }
                                        className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold text-slate-700"
                                    >
                                        <Plus className="h-3 w-3" /> Tambah Termin
                                    </button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                {termsForm.data.terms.map((t, idx) => (
                                    <div key={idx} className="grid grid-cols-12 items-center gap-2 rounded-xl border p-2">
                                        <input
                                            type="text"
                                            required
                                            value={t.name}
                                            onChange={(e) =>
                                                termsForm.setData(
                                                    'terms',
                                                    termsForm.data.terms.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)),
                                                )
                                            }
                                            placeholder="Nama Termin"
                                            className="col-span-4 h-8 rounded-lg border px-2 text-xs"
                                        />
                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            value={t.percentage}
                                            onChange={(e) => {
                                                const pct = Number(e.target.value || 0);
                                                const amt = Math.round(((project.estimated_budget ?? 0) * pct) / 100);
                                                termsForm.setData(
                                                    'terms',
                                                    termsForm.data.terms.map((x, i) =>
                                                        i === idx ? { ...x, percentage: pct, amount: amt } : x,
                                                    ),
                                                );
                                            }}
                                            placeholder="%"
                                            className="font-num col-span-2 h-8 rounded-lg border px-2 text-right text-xs"
                                        />
                                        <RupiahInput
                                            min={1}
                                            required
                                            value={t.amount}
                                            onValueChange={(val) =>
                                                termsForm.setData(
                                                    'terms',
                                                    termsForm.data.terms.map((x, i) =>
                                                        i === idx ? { ...x, amount: val } : x,
                                                    ),
                                                )
                                            }
                                            placeholder="Nominal"
                                            className="col-span-3 h-8 rounded-lg border px-2 text-right text-xs font-bold"
                                        />
                                        <div className="col-span-2">
                                            <ConstructionDatePicker
                                                value={t.target_date}
                                                onChange={(val) =>
                                                    termsForm.setData(
                                                        'terms',
                                                        termsForm.data.terms.map((x, i) =>
                                                            i === idx ? { ...x, target_date: val } : x,
                                                        ),
                                                    )
                                                }
                                                className="h-8 rounded-lg border px-1.5 text-[11px]"
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            disabled={termsForm.data.terms.length <= 1}
                                            onClick={() =>
                                                termsForm.setData(
                                                    'terms',
                                                    termsForm.data.terms.filter((_, i) => i !== idx),
                                                )
                                            }
                                            className="col-span-1 flex justify-center text-rose-500 disabled:opacity-30"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setTermsModal(false)} className="rounded-full border px-4 py-2 text-xs">
                                    Batal
                                </button>
                                <button type="submit" disabled={termsForm.processing} className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white">
                                    Simpan Jadwal Termin
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: CATAT MUTASI PROYEK */}
            {txModal && (
                <div
                    onClick={() => setTxModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">Catat Mutasi / Top-Up Kas Proyek</h2>
                            <button type="button" onClick={() => setTxModal(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                txForm.post(route('construction.transactions.store'), {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setTxModal(false);
                                        txForm.reset('amount', 'description');
                                    },
                                });
                            }}
                            className="space-y-3.5 p-5"
                        >
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tipe</label>
                                    <select
                                        value={txForm.data.type}
                                        onChange={(e) => txForm.setData('type', e.target.value as 'income' | 'expense' | 'transfer')}
                                        className="mt-1 h-9 w-full rounded-xl border bg-white px-2.5 text-xs font-semibold"
                                    >
                                        <option value="expense">Pengeluaran Proyek</option>
                                        <option value="income">Pemasukan Lain-lain</option>
                                        <option value="transfer">Top-Up Kas Lapangan</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal</label>
                                    <ConstructionDatePicker
                                        required
                                        value={txForm.data.transaction_date}
                                        onChange={(val) => txForm.setData('transaction_date', val)}
                                        className="mt-1 h-9 w-full rounded-xl border px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Rekening</label>
                                    <select
                                        required
                                        value={txForm.data.account_id}
                                        onChange={(e) => txForm.setData('account_id', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border bg-white px-2.5 text-xs"
                                    >
                                        {accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.code} · {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {txForm.data.type === 'transfer' ? (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Kas Tujuan</label>
                                        <select
                                            required
                                            value={txForm.data.target_account_id}
                                            onChange={(e) => txForm.setData('target_account_id', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border bg-white px-2.5 text-xs"
                                        >
                                            {accounts.map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.code} · {a.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                ) : (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Kategori</label>
                                        <select
                                            value={txForm.data.category}
                                            onChange={(e) => txForm.setData('category', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border bg-white px-2.5 text-xs"
                                        >
                                            {Object.entries(categories).map(([k, v]) => (
                                                <option key={k} value={k}>
                                                    {v}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nominal</label>
                                <RupiahInput
                                    min={1}
                                    required
                                    value={txForm.data.amount}
                                    onValueChange={(val) => txForm.setData('amount', val)}
                                    className="mt-1 h-9 w-full rounded-xl border px-3 text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Keterangan</label>
                                <input
                                    type="text"
                                    required
                                    value={txForm.data.description}
                                    onChange={(e) => txForm.setData('description', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-xl border px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setTxModal(false)} className="rounded-full border px-4 py-2 text-xs">
                                    Batal
                                </button>
                                <button type="submit" disabled={txForm.processing} className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white">
                                    Simpan Mutasi
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Tambah / Edit Rekening (Holsite 1:1) */}
            <AccountCardModal
                open={cardModal}
                account={editingCard}
                defaultProjectId={String(project.id)}
                onClose={() => {
                    setCardModal(false);
                    setEditingCard(null);
                }}
            />
        </ConstructionShell>
    );
}
