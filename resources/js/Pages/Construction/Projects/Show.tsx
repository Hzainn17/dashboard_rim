import * as React from 'react';
import { useEffect, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeft,
    ArrowLeftRight,
    ArrowRight,
    ArrowUpRight,
    Banknote,
    Boxes,
    CheckCircle2,
    ClipboardCheck,
    Download,
    ExternalLink,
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
    Upload,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { ProjectAttendanceTab } from '@/Components/construction/ProjectAttendanceTab';
import { ProjectDailyReportsTab } from '@/Components/construction/ProjectDailyReportsTab';
import { ProjectEquipmentTab } from '@/Components/construction/ProjectEquipmentTab';
import { ProjectPayrollTab } from '@/Components/construction/ProjectPayrollTab';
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
    DEBT_CATEGORY_LABELS,
    EXPENSE_CATEGORY_META,
    formatCompactRp,
    formatRp,
    PAYMENT_STATUS_META,
    PROJECT_STATUS_META,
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
    expense_by_category: Record<string, number>;
    health: string;
}

interface TermRow {
    id: number;
    name: string;
    percentage: number;
    amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    target_date: string | null;
    target_date_formatted: string | null;
    notes: string | null;
    sort_order: number;
}

interface ClientPaymentRow {
    id: number;
    ref_no: string;
    term_id: number;
    term_name: string;
    account_name: string;
    payment_date: string;
    payment_date_formatted: string;
    amount: number;
    reference_number: string | null;
    notes: string | null;
    proof_url: string | null;
}

interface TransactionRow {
    id: number;
    ref_no: string;
    transaction_date_formatted: string;
    type: 'income' | 'expense' | 'transfer' | 'allocation';
    category_label: string;
    amount: number;
    description: string;
    account_name: string | null;
    target_account_name: string | null;
    source_type: string | null;
}

interface PurchaseRow {
    id: number;
    ref_no: string;
    supplier_name: string;
    account_name: string | null;
    purchase_date?: string;
    purchase_date_formatted: string;
    invoice_number: string | null;
    payment_type: 'cash' | 'credit';
    payment_status: string;
    total_amount: number;
    receipt_url: string | null;
    items: Array<{
        id: number;
        material_name: string;
        quantity: number;
        unit: string;
        unit_price: number;
        total_price: number;
    }>;
}

interface DebtRow {
    id: number;
    ref_no: string;
    direction: 'payable' | 'receivable';
    category: string;
    source_type: string | null;
    counterparty_name: string;
    due_date_formatted: string | null;
    is_overdue: boolean;
    total_amount: number;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    notes: string | null;
}

interface Props extends PageProps {
    canViewFinancials: boolean;
    activeTab: HubTab;
    todayIso: string;
    project: ProjectDetail;
    metrics: ProjectMetrics | null;
    terms: TermRow[];
    clientPayments: ClientPaymentRow[];
    transactions: TransactionRow[];
    purchases: PurchaseRow[];
    materialInventory: {
        items: Array<{
            key: string;
            code: string;
            name: string;
            category: string;
            unit: string;
            total_quantity: number;
            avg_unit_price: number;
            total_value: number;
            transactions_count: number;
        }>;
        total_spend: number;
        item_types_count: number;
        categories_count: number;
        total_volume: number;
        unpaid_material_debt: number;
    };
    debts: DebtRow[];
    activityFeed: Array<{
        tag: string;
        date_formatted: string;
        title: string;
        amount: number;
        tab: HubTab;
    }>;
    accounts: Array<{
        id: number;
        code: string;
        name: string;
        account_type: string;
        balance: number;
    }>;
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
    canViewFinancials,
    activeTab: initialTab,
    todayIso,
    project,
    metrics,
    terms,
    clientPayments,
    transactions,
    purchases,
    materialInventory,
    debts,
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
    const [clientPayModal, setClientPayModal] = useState(false);
    const [txModal, setTxModal] = useState(false);
    const [purchaseModal, setPurchaseModal] = useState(false);
    const [payDebtTarget, setPayDebtTarget] = useState<DebtRow | null>(null);

    const statusMeta = PROJECT_STATUS_META[project.status] ?? PROJECT_STATUS_META.ongoing;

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

    // 3. Client Payment Form
    const clientPayForm = useForm({
        term_id: terms.find((t) => t.remaining_amount > 0)?.id
            ? String(terms.find((t) => t.remaining_amount > 0)!.id)
            : terms[0]?.id
              ? String(terms[0].id)
              : '',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        payment_date: todayIso,
        amount: terms.find((t) => t.remaining_amount > 0)?.remaining_amount ?? 0,
        reference_number: '',
        notes: '',
        proof: null as File | null,
    });

    // 4. Project Transaction Form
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

    // 5. Project Purchase Form
    const purchaseForm = useForm({
        project_id: String(project.id),
        supplier_id: '',
        supplier_name: '',
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        purchase_date: todayIso,
        invoice_number: '',
        payment_type: 'cash' as 'cash' | 'credit',
        due_date: '',
        discount_type: 'fixed' as 'fixed' | 'percent',
        discount_value: 0,
        notes: '',
        receipt: null as File | null,
        items: [
            {
                material_id: '',
                material_name: '',
                category: 'Struktur',
                quantity: 1,
                unit: 'Sak',
                unit_price: 0,
                discount_amount: 0,
            },
        ],
    });

    // 6. Pay Debt Form
    const debtPayForm = useForm({
        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
        payment_date: todayIso,
        amount: 0,
        notes: '',
    });

    const openClientPayForTerm = (term?: TermRow) => {
        const chosen = term ?? terms.find((t) => t.remaining_amount > 0) ?? terms[0];
        clientPayForm.setData({
            term_id: chosen ? String(chosen.id) : '',
            account_id: accounts[0]?.id ? String(accounts[0].id) : '',
            payment_date: todayIso,
            amount: chosen ? chosen.remaining_amount : 0,
            reference_number: '',
            notes: '',
            proof: null,
        });
        setClientPayModal(true);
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

    const moduleHeaderMeta: Record<
        Exclude<HubTab, 'hub'>,
        { title: string; subtitle: string; pillar: string }
    > = {
        overview: {
            title: 'Overview Proyek',
            subtitle: 'Ringkasan dana proyek, estimasi margin, 7 kategori biaya, dan aktivitas terbaru.',
            pillar: 'INSIGHT',
        },
        finance: {
            title: 'Keuangan & Kas Proyek',
            subtitle: 'Mutasi rekening bank, kas lapangan (petty cash), dan alokasi virtual khusus proyek ini.',
            pillar: 'CAPITAL',
        },
        payments: {
            title: 'Pembayaran Klien & Termin',
            subtitle: 'Jadwal termin kontrak, penerimaan cicilan (partial/lunas), retensi, & cetak Kwitansi PDF.',
            pillar: 'CAPITAL',
        },
        purchases: {
            title: 'Pembelian Material',
            subtitle: 'Catat belanja material proyek (Lunas/Kredit) dan pantau riwayat nota pembelian.',
            pillar: 'MATERIAL',
        },
        inventory: {
            title: 'Material Proyek',
            subtitle: 'Rekap otomatis seluruh volume material masuk & harga rata-rata tertimbang dari nota belanja.',
            pillar: 'MATERIAL',
        },
        debts: {
            title: 'Hutang & Piutang Proyek',
            subtitle: 'Pantau hutang supplier/subkon/alat proyek, jatuh tempo, dan catat pembayaran cicilan.',
            pillar: 'CAPITAL',
        },
        team: {
            title: 'Tim Proyek (Tukang)',
            subtitle: 'Kelola kru Mandor, Tukang, & Kenek beserta tarif harian dan lembur khusus proyek.',
            pillar: 'HUMAN',
        },
        attendance: {
            title: 'Absensi Pekerja',
            subtitle: 'Workstation harian Jam Masuk → Jam Pulang, half-day, izin, dan lembur pekerja.',
            pillar: 'HUMAN',
        },
        payroll: {
            title: 'Upah Pekerja & Kasbon',
            subtitle: 'Rekap upah mingguan otomatis dari absensi, pencairan kasbon & potongan FIFO.',
            pillar: 'HUMAN',
        },
        'daily-reports': {
            title: 'Laporan Harian Proyek (LHP)',
            subtitle: 'Cuaca, ringkasan pekerjaan, foto Sebelum/Sesudah & auto-tarik absensi/belanja.',
            pillar: 'INSIGHT',
        },
        subcontractors: {
            title: 'Subkon & Borongan (SPK)',
            subtitle: 'Kontrak kerja subkontraktor, log progress, syarat termin % & riwayat pembayaran.',
            pillar: 'HUMAN',
        },
        equipment: {
            title: 'Sewa Alat & Equipment',
            subtitle: 'Rental mesin/alat berat per jam/hari/minggu/bulan & jadwal pengembalian.',
            pillar: 'EQUIPMENT',
        },
        reports: {
            title: 'Laporan & Export Proyek',
            subtitle: 'Laba Rugi komparatif, PPh 4(2) Final, Hutang Outstanding & ekspor PDF/CSV.',
            pillar: 'INSIGHT',
        },
    };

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
                    description: 'Ringkasan dana, Est. Margin, 7 pos pengeluaran, & aktivitas terbaru.',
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
                    description: 'Cuaca, pekerjaan harian + foto Sebelum/Sesudah, & auto-tarik absensi/belanja.',
                    stat: `${dailyReports.length} Laporan`,
                    icon: FileText,
                    iconBg: 'bg-cyan-50',
                    iconText: 'text-cyan-700',
                },
                {
                    id: 'reports',
                    title: 'Laporan & Export Proyek',
                    description: 'Laba Rugi proyek, PPh 4(2) Final, rekap biaya per kategori & export PDF/Excel.',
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
                    description: 'Mutasi Bank, Kas Lapangan (Petty Cash), Top-Up & saldo virtual proyek.',
                    stat: metrics ? `Saldo ${formatCompactRp(metrics.virtual_balance)}` : '0 Mutasi',
                    icon: Landmark,
                    iconBg: 'bg-emerald-50',
                    iconText: 'text-emerald-700',
                    hidden: !canViewFinancials,
                },
                {
                    id: 'payments',
                    title: 'Pembayaran Klien',
                    description: 'Skema Termin, cicilan partial, Retensi %, & cetak Kwitansi PDF resmi.',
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
                    description: 'Hutang supplier, subkon, sewa alat, jatuh tempo & bayar cicilan.',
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
                    description: 'Input transaksi belanja (Lunas/Kredit), upload foto nota & riwayat.',
                    stat: `${purchases.length} Nota · ${formatCompactRp(materialInventory.total_spend)}`,
                    icon: ShoppingCart,
                    iconBg: 'bg-amber-50',
                    iconText: 'text-amber-700',
                },
                {
                    id: 'inventory',
                    title: 'Material Proyek',
                    description: 'Rekap otomatis total volume masuk & harga rata-rata per jenis material.',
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
                    description: 'Daftar Mandor, Tukang, Kenek, alokasi kru & tarif upah harian proyek.',
                    stat: `${projectWorkers.filter((w) => w.is_active).length} Kru Aktif`,
                    icon: HardHat,
                    iconBg: 'bg-orange-50',
                    iconText: 'text-orange-700',
                },
                {
                    id: 'attendance',
                    title: 'Absensi Pekerja',
                    description: 'Workstation harian Jam Masuk → Jam Pulang, lembur & potongan half-day.',
                    stat: `${workerAttendances.length} Log Absensi`,
                    icon: ClipboardCheck,
                    iconBg: 'bg-sky-50',
                    iconText: 'text-sky-700',
                },
                {
                    id: 'payroll',
                    title: 'Upah Pekerja & Kasbon',
                    description: 'Rekap mingguan, pencairan kasbon & auto-potong kasbon saat gajian.',
                    stat: `${wagePayrolls.length} Payroll · ${workerAdvances.filter((a) => a.remaining_amount > 0).length} Kasbon`,
                    icon: Banknote,
                    iconBg: 'bg-emerald-50',
                    iconText: 'text-emerald-700',
                    hidden: !canViewFinancials,
                },
                {
                    id: 'subcontractors',
                    title: 'Subkon & Borongan (SPK)',
                    description: 'Kontrak borongan/volume, retensi & jadwal termin bersyarat progress %.',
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
                    description: 'Rental alat berat/mesin per jam/hari/minggu/bulan & jadwal pengembalian.',
                    stat: `${equipmentRentals.filter((e) => e.status === 'active').length} Aktif`,
                    icon: Wrench,
                    iconBg: 'bg-cyan-50',
                    iconText: 'text-cyan-700',
                },
            ],
        },
    ];

    const availableModules: Array<{ id: Exclude<HubTab, 'hub'>; label: string }> = [
        { id: 'overview', label: 'Overview Proyek' },
        { id: 'daily-reports', label: 'Laporan Harian (LHP)' },
        ...(canViewFinancials
            ? [
                  { id: 'finance' as const, label: 'Keuangan Proyek' },
                  { id: 'payments' as const, label: 'Pembayaran Klien' },
                  { id: 'debts' as const, label: 'Hutang & Piutang' },
              ]
            : []),
        { id: 'purchases', label: 'Pembelian Material' },
        { id: 'inventory', label: 'Material Proyek' },
        { id: 'team', label: 'Tim Proyek (Tukang)' },
        { id: 'attendance', label: 'Absensi Pekerja' },
        ...(canViewFinancials
            ? [
                  { id: 'payroll' as const, label: 'Upah & Kasbon' },
                  { id: 'subcontractors' as const, label: 'Subkon & SPK' },
              ]
            : []),
        { id: 'equipment', label: 'Sewa Alat' },
        ...(canViewFinancials ? [{ id: 'reports' as const, label: 'Laporan & Export' }] : []),
    ];

    const purchaseTotal = purchaseForm.data.items.reduce(
        (s, it) => s + Math.max(0, Math.round(Number(it.quantity || 0) * Number(it.unit_price || 0))),
        0,
    );

    return (
        <ConstructionShell
            activeNav="projects"
            activeProject={{ id: project.id, code: project.project_code, name: project.name }}
            headerActions={
                canViewFinancials ? (
                    <button
                        type="button"
                        onClick={() => setSettingsModal(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
                    >
                        <Settings2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Atur Kontrak</span>
                    </button>
                ) : null
            }
        >
            <Head title={`${project.project_code} ${project.name} — RIM Konstruksi`} />

            <div className="space-y-5">
                {tab === 'hub' ? (
                    /* VIEW 1: HOLSITE-STYLE PROJECT BENTO HUB (5 PILLARS, 13 MODULE CARDS) */
                    <>
                        {/* Compact Project Identity Header */}
                        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-md bg-[#12203B] px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                                            {project.project_code}
                                        </span>
                                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
                                            {project.construction_type}
                                        </span>
                                        <span
                                            className={cn(
                                                'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold',
                                                statusMeta.badgeClass,
                                            )}
                                        >
                                            <span className={cn('h-1.5 w-1.5 rounded-full', statusMeta.dotClass)} />
                                            {statusMeta.label}
                                        </span>
                                        {canViewFinancials && metrics && (
                                            <span
                                                className={cn(
                                                    'rounded-full px-2.5 py-0.5 text-[10.5px] font-bold',
                                                    metrics.health === 'Defisit'
                                                        ? 'bg-rose-100 text-rose-700'
                                                        : metrics.health === 'Waspada'
                                                          ? 'bg-amber-100 text-amber-800'
                                                          : 'bg-emerald-100 text-emerald-700',
                                                )}
                                            >
                                                Keuangan: {metrics.health}
                                            </span>
                                        )}
                                    </div>
                                    <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                                        {project.name}
                                    </h1>
                                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                                        <span>
                                            Klien: <strong className="text-slate-700">{project.client_name}</strong>
                                        </span>
                                        {project.location && (
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                                                {project.location}
                                            </span>
                                        )}
                                        <span>PJ: {project.owner_name}</span>
                                        <span>
                                            Progres Fisik:{' '}
                                            <strong className="font-num text-slate-800">{project.progress_percent}%</strong>
                                        </span>
                                    </div>
                                </div>

                                {canViewFinancials && metrics && (
                                    <div className="flex flex-wrap items-center gap-3">
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-2.5">
                                            <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                                Nilai Kontrak
                                            </p>
                                            <p className="font-num mt-0.5 text-sm font-bold text-slate-900">
                                                {formatCompactRp(metrics.contract_value)}
                                            </p>
                                        </div>
                                        <div className="rounded-xl border border-slate-200 bg-[#0F1D36] px-4 py-2.5 text-white">
                                            <p className="text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
                                                Est. Margin
                                            </p>
                                            <p
                                                className={cn(
                                                    'font-num mt-0.5 text-sm font-bold',
                                                    metrics.est_margin < 0 ? 'text-rose-300' : 'text-amber-300',
                                                )}
                                            >
                                                {formatCompactRp(metrics.est_margin)} ({metrics.est_margin_percent}%)
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* 5-Pillar Bento Hub Cards */}
                        <div className="space-y-6">
                            {hubPillars
                                .map((group) => ({
                                    ...group,
                                    cards: group.cards.filter((c) => !c.hidden),
                                }))
                                .filter((group) => group.cards.length > 0)
                                .map((group) => (
                                    <section key={group.pillar} className="space-y-3">
                                        <div className="flex items-center gap-2">
                                            <span className="rounded-md bg-[#12203B]/10 px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-[#12203B] uppercase">
                                                {group.pillar}
                                            </span>
                                            <h2 className="text-xs font-bold text-slate-600">{group.pillarTitle}</h2>
                                        </div>

                                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                                            {group.cards.map((card) => {
                                                const Icon = card.icon;
                                                const isUpcoming = Boolean(card.upcoming);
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
                                                            'group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all',
                                                            isUpcoming
                                                                ? 'cursor-not-allowed border-dashed border-slate-200 bg-slate-50/70 opacity-75'
                                                                : 'border-slate-200/80 bg-white shadow-sm hover:-translate-y-0.5 hover:border-[#1B3158]/40 hover:shadow-md',
                                                        )}
                                                    >
                                                        <div>
                                                            <div className="flex items-start justify-between gap-2">
                                                                <span
                                                                    className={cn(
                                                                        'flex h-10 w-10 items-center justify-center rounded-2xl',
                                                                        card.iconBg,
                                                                        card.iconText,
                                                                    )}
                                                                >
                                                                    <Icon className="h-5 w-5" />
                                                                </span>
                                                                {isUpcoming && (
                                                                    <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                                                        {card.upcoming}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <h3 className="mt-3.5 text-sm font-bold text-slate-900 group-hover:text-[#1B3158]">
                                                                {card.title}
                                                            </h3>
                                                            <p className="mt-1 text-xs leading-relaxed text-slate-500">
                                                                {card.description}
                                                            </p>
                                                        </div>

                                                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                                                            <span className="font-num text-[11.5px] font-semibold text-slate-700">
                                                                {card.stat}
                                                            </span>
                                                            {!isUpcoming && (
                                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B3158] transition group-hover:translate-x-0.5">
                                                                    Buka <ArrowRight className="h-3.5 w-3.5" />
                                                                </span>
                                                            )}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </section>
                                ))}
                        </div>
                    </>
                ) : (
                    /* VIEW 2: DEDICATED MODULE SUB-PAGE WITH CLEAN BACK-TO-HUB HEADER */
                    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => openModule('hub')}
                                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                Menu Proyek
                            </button>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="rounded bg-[#12203B]/10 px-1.5 py-0.5 text-[9.5px] font-bold tracking-wider text-[#12203B] uppercase">
                                        {moduleHeaderMeta[tab].pillar}
                                    </span>
                                    <h1 className="truncate text-base font-bold text-slate-900">
                                        {moduleHeaderMeta[tab].title}
                                    </h1>
                                </div>
                                <p className="mt-0.5 truncate text-xs text-slate-500">
                                    {moduleHeaderMeta[tab].subtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={tab}
                                onChange={(e) => openModule(e.target.value as Exclude<HubTab, 'hub'>)}
                                aria-label="Pindah modul proyek"
                                className="h-9 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#1B3158] focus:bg-white"
                            >
                                {availableModules.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        Modul: {m.label}
                                    </option>
                                ))}
                            </select>

                            {tab === 'purchases' && (
                                <button
                                    type="button"
                                    onClick={() => setPurchaseModal(true)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#C97A1A] px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-[#B26A14]"
                                >
                                    <ShoppingCart className="h-3.5 w-3.5" />
                                    Input Belanja
                                </button>
                            )}
                            {tab === 'payments' && canViewFinancials && (
                                <button
                                    type="button"
                                    onClick={() => openClientPayForTerm()}
                                    disabled={terms.length === 0}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-40"
                                >
                                    <Wallet className="h-3.5 w-3.5" />
                                    Terima Termin
                                </button>
                            )}
                            {tab === 'finance' && canViewFinancials && (
                                <button
                                    type="button"
                                    onClick={() => setTxModal(true)}
                                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1B3158]"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Catat Mutasi
                                </button>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 1: OVERVIEW */}
                {tab === 'overview' && (
                    <div className="space-y-5">
                        {canViewFinancials && metrics ? (
                            <>
                                {/* 4 Core Project Financial Cards */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                                    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#0F1D36] to-[#1B3158] p-4 text-white shadow-sm">
                                        <p className="text-[11px] font-semibold text-slate-300 uppercase">
                                            Estimasi Margin Proyek
                                        </p>
                                        <p
                                            className={cn(
                                                'font-num mt-1.5 text-xl font-bold',
                                                metrics.est_margin < 0 ? 'text-rose-300' : 'text-white',
                                            )}
                                        >
                                            {formatRp(metrics.est_margin)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-amber-300">
                                            {metrics.est_margin_percent}% dari nilai kontrak (sudah potong hutang)
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                        <p className="text-[11px] font-semibold text-slate-500 uppercase">
                                            Nilai Kontrak &amp; Dana Masuk
                                        </p>
                                        <p className="font-num mt-1.5 text-lg font-bold text-slate-900">
                                            {formatRp(metrics.contract_value)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-emerald-700">
                                            Masuk: {formatRp(metrics.client_paid)} ({metrics.billing_percent}%)
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                        <p className="text-[11px] font-semibold text-slate-500 uppercase">
                                            Pengeluaran + Tanggungan
                                        </p>
                                        <p className="font-num mt-1.5 text-lg font-bold text-slate-900">
                                            {formatRp(metrics.total_expenses)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-rose-600">
                                            Hutang belum bayar: {formatRp(metrics.unpaid_payables)}
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                        <p className="text-[11px] font-semibold text-slate-500 uppercase">
                                            Saldo Virtual Proyek
                                        </p>
                                        <p className="font-num mt-1.5 text-lg font-bold text-slate-900">
                                            {formatRp(metrics.virtual_balance)}
                                        </p>
                                        <p className="mt-1 text-[11px] text-slate-500">
                                            Kas bebas: <strong className="font-num">{formatRp(metrics.free_cash)}</strong>
                                        </p>
                                    </div>
                                </div>

                                {/* Expense Breakdown + Activity Feed */}
                                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Pengeluaran per Kategori (7 Pos Konstruksi)
                                        </h2>
                                        <p className="text-[11px] text-slate-500">
                                            Total terbayar: <strong className="font-num text-slate-800">{formatRp(metrics.total_expenses)}</strong>
                                        </p>
                                        <div className="mt-4 space-y-3">
                                            {EXPENSE_CATEGORY_META.map((cat) => {
                                                const amt = metrics.expense_by_category[cat.key] ?? 0;
                                                const pct =
                                                    metrics.total_expenses > 0
                                                        ? Math.round((amt / metrics.total_expenses) * 100)
                                                        : 0;
                                                return (
                                                    <div key={cat.key} className="space-y-1">
                                                        <div className="flex items-center justify-between text-xs">
                                                            <span className="font-medium text-slate-700">{cat.label}</span>
                                                            <span className="font-num font-semibold text-slate-900">
                                                                {formatRp(amt)}{' '}
                                                                <span className="text-[10.5px] font-normal text-slate-400">
                                                                    ({pct}%)
                                                                </span>
                                                            </span>
                                                        </div>
                                                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                                            <div
                                                                className={cn('h-full rounded-full', cat.barClass)}
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
                                        <h2 className="text-sm font-bold text-slate-900">Aktivitas Terakhir Proyek</h2>
                                        <div className="mt-3 space-y-2.5">
                                            {activityFeed.length === 0 ? (
                                                <p className="py-8 text-center text-xs text-slate-400">
                                                    Belum ada aktivitas belanja atau pembayaran klien.
                                                </p>
                                            ) : (
                                                activityFeed.map((a, idx) => (
                                                    <button
                                                        key={idx}
                                                        type="button"
                                                        onClick={() => openModule(a.tab)}
                                                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-left transition hover:bg-slate-100"
                                                    >
                                                        <div className="min-w-0">
                                                            <span
                                                                className={cn(
                                                                    'inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold',
                                                                    a.tag === 'PAYMENT'
                                                                        ? 'bg-emerald-100 text-emerald-800'
                                                                        : 'bg-amber-100 text-amber-900',
                                                                )}
                                                            >
                                                                {a.tag}
                                                            </span>
                                                            <p className="mt-0.5 truncate text-xs font-semibold text-slate-800">
                                                                {a.title}
                                                            </p>
                                                            <p className="text-[10px] text-slate-400">{a.date_formatted}</p>
                                                        </div>
                                                        <span className="font-num shrink-0 text-xs font-bold text-slate-900">
                                                            {formatCompactRp(a.amount)}
                                                        </span>
                                                    </button>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-xs text-slate-600">
                                Anda masuk sebagai tim lapangan untuk proyek <strong>{project.name}</strong>. Gunakan tab <strong>Pembelian</strong> untuk mencatat nota belanja material dan <strong>Material Proyek</strong> untuk melihat rekap material yang sudah masuk ke lokasi.
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 2: KEUANGAN & KAS PROYEK */}
                {tab === 'finance' && canViewFinancials && (
                    <div className="space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900">Mutasi Bank &amp; Kas Lapangan Proyek</h2>
                                <p className="text-xs text-slate-500">
                                    Saldo virtual proyek saat ini:{' '}
                                    <strong className="font-num text-slate-900">
                                        {formatRp(metrics?.virtual_balance ?? 0)}
                                    </strong>
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTxModal(true)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#12203B] px-4 text-xs font-semibold text-white hover:bg-[#1B3158]"
                            >
                                <Plus className="h-3.5 w-3.5" /> Catat Mutasi / Top-Up Kas
                            </button>
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Tanggal</th>
                                            <th className="px-4 py-3">Ref</th>
                                            <th className="px-4 py-3">Rekening</th>
                                            <th className="px-4 py-3">Keterangan</th>
                                            <th className="px-4 py-3">Arus</th>
                                            <th className="px-4 py-3 text-right">Nominal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {transactions.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                                    Belum ada mutasi keuangan untuk proyek ini.
                                                </td>
                                            </tr>
                                        ) : (
                                            transactions.map((t) => (
                                                <tr key={t.id}>
                                                    <td className="px-4 py-3 text-slate-600">{t.transaction_date_formatted}</td>
                                                    <td className="px-4 py-3 font-mono font-bold text-[#12203B]">{t.ref_no}</td>
                                                    <td className="px-4 py-3 text-slate-600">
                                                        {t.account_name}
                                                        {t.target_account_name ? ` → ${t.target_account_name}` : ''}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <p className="font-medium text-slate-900">{t.description}</p>
                                                        <p className="text-[10.5px] text-slate-400">{t.category_label}</p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {t.type === 'income' ? (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                                                <ArrowDownLeft className="h-3 w-3" /> DB
                                                            </span>
                                                        ) : t.type === 'expense' ? (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                                                <ArrowUpRight className="h-3 w-3" /> CR
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                                                                <ArrowLeftRight className="h-3 w-3" /> TRF
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td
                                                        className={cn(
                                                            'font-num px-4 py-3 text-right font-bold',
                                                            t.type === 'income'
                                                                ? 'text-emerald-700'
                                                                : t.type === 'expense'
                                                                  ? 'text-rose-700'
                                                                  : 'text-slate-800',
                                                        )}
                                                    >
                                                        {t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}
                                                        {formatRp(t.amount)}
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

                {/* TAB 3: PEMBAYARAN KLIEN (TERMIN + PARTIAL + KWITANSI PDF) */}
                {tab === 'payments' && canViewFinancials && metrics && (
                    <div className="space-y-5">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Sisa Piutang Klien</p>
                                <p className="font-num mt-1 text-lg font-bold text-amber-800">
                                    {formatRp(metrics.client_receivable)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Dana Diterima (Bruto)</p>
                                <p className="font-num mt-1 text-lg font-bold text-emerald-700">
                                    {formatRp(metrics.client_paid)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Belum Terjadwal di Termin</p>
                                <p className="font-num mt-1 text-lg font-bold text-slate-900">
                                    {formatRp(metrics.unscheduled_contract_diff)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">
                                    Retensi ({metrics.retention_percent}%)
                                </p>
                                <p className="font-num mt-1 text-lg font-bold text-slate-900">
                                    {formatRp(metrics.retention_amount)}
                                </p>
                            </div>
                        </div>

                        {/* Termin Table */}
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                                <h2 className="text-sm font-bold text-slate-900">Jadwal Termin Pembayaran Klien</h2>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setTermsModal(true)}
                                        className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                    >
                                        Kelola Termin
                                    </button>
                                    <button
                                        type="button"
                                        disabled={terms.length === 0}
                                        onClick={() => openClientPayForTerm()}
                                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Input Pembayaran
                                    </button>
                                </div>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Nama Termin</th>
                                            <th className="px-4 py-3 text-right">Nominal Penagihan</th>
                                            <th className="px-4 py-3 text-right">Sudah Diterima</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3">Target Tanggal</th>
                                            <th className="px-5 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {terms.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                                                    Belum ada jadwal termin. Klik <strong>Kelola Termin</strong> untuk membuat jadwal DP &amp; Termin.
                                                </td>
                                            </tr>
                                        ) : (
                                            terms.map((t) => {
                                                const sm = PAYMENT_STATUS_META[t.status] ?? PAYMENT_STATUS_META.unpaid;
                                                return (
                                                    <tr key={t.id}>
                                                        <td className="px-5 py-3 font-semibold text-slate-900">
                                                            {t.name}
                                                            {t.percentage > 0 && (
                                                                <span className="ml-1.5 text-[10.5px] font-normal text-slate-400">
                                                                    ({t.percentage}%)
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                            {formatRp(t.amount)}
                                                            {t.remaining_amount > 0 && t.paid_amount > 0 && (
                                                                <p className="text-[10px] font-normal text-amber-700">
                                                                    Sisa {formatRp(t.remaining_amount)}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="font-num px-4 py-3 text-right text-emerald-700">
                                                            {formatRp(t.paid_amount)}
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <span
                                                                className={cn(
                                                                    'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold',
                                                                    sm.badgeClass,
                                                                )}
                                                            >
                                                                {sm.label}
                                                            </span>
                                                        </td>
                                                        <td className="font-num px-4 py-3 text-[11px] text-slate-600">
                                                            {t.target_date_formatted || '—'}
                                                        </td>
                                                        <td className="px-5 py-3 text-right">
                                                            {t.remaining_amount > 0 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openClientPayForTerm(t)}
                                                                    className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                                                >
                                                                    Catat Bayar
                                                                </button>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                                                                    <CheckCircle2 className="h-3.5 w-3.5" /> Lunas
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Jurnal Penerimaan & Kwitansi PDF */}
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="border-b border-slate-100 px-5 py-3.5">
                                <h2 className="text-sm font-bold text-slate-900">
                                    Riwayat Penerimaan Klien &amp; Kwitansi PDF ({clientPayments.length})
                                </h2>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3">Tanggal</th>
                                            <th className="px-4 py-3">No. Kwitansi</th>
                                            <th className="px-4 py-3">Termin</th>
                                            <th className="px-4 py-3">Rekening Tujuan</th>
                                            <th className="px-4 py-3 text-right">Nominal</th>
                                            <th className="px-5 py-3 text-right">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {clientPayments.length === 0 ? (
                                            <tr>
                                                <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                                                    Belum ada penerimaan dana dari klien.
                                                </td>
                                            </tr>
                                        ) : (
                                            clientPayments.map((cp) => (
                                                <tr key={cp.id}>
                                                    <td className="px-5 py-3 text-slate-600">{cp.payment_date_formatted}</td>
                                                    <td className="px-4 py-3 font-mono font-bold text-[#12203B]">{cp.ref_no}</td>
                                                    <td className="px-4 py-3 font-semibold text-slate-900">{cp.term_name}</td>
                                                    <td className="px-4 py-3 text-slate-600">{cp.account_name}</td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-emerald-700">
                                                        {formatRp(cp.amount)}
                                                    </td>
                                                    <td className="px-5 py-3 text-right">
                                                        <div className="inline-flex items-center gap-2">
                                                            <a
                                                                href={route('construction.projects.payments.receipt', [
                                                                    project.id,
                                                                    cp.id,
                                                                ])}
                                                                className="inline-flex items-center gap-1 rounded-full bg-[#12203B] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#1B3158]"
                                                            >
                                                                <Download className="h-3 w-3" /> Kwitansi PDF
                                                            </a>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    if (
                                                                        confirm(
                                                                            `Hapus penerimaan ${cp.ref_no}? Mutasi bank juga akan dibatalkan.`,
                                                                        )
                                                                    ) {
                                                                        router.delete(
                                                                            route('construction.projects.payments.destroy', [
                                                                                project.id,
                                                                                cp.id,
                                                                            ]),
                                                                            { preserveScroll: true },
                                                                        );
                                                                    }
                                                                }}
                                                                className="text-slate-400 hover:text-rose-600"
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
                    </div>
                )}

                {/* TAB 4: PEMBELIAN MATERIAL PROYEK */}
                {tab === 'purchases' && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                            <h2 className="text-sm font-bold text-slate-900">
                                Riwayat Pembelian Material Proyek ({purchases.length})
                            </h2>
                            <button
                                type="button"
                                onClick={() => setPurchaseModal(true)}
                                className="inline-flex items-center gap-1 rounded-full bg-[#C97A1A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B26A14]"
                            >
                                <Plus className="h-3.5 w-3.5" /> Input Pembelian
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Tanggal</th>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Supplier &amp; Item</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {purchases.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                                                Belum ada pembelian material untuk proyek ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        purchases.map((p) => {
                                            const pm = PAYMENT_STATUS_META[p.payment_status] ?? PAYMENT_STATUS_META.unpaid;
                                            return (
                                                <tr key={p.id}>
                                                    <td className="px-4 py-3 text-slate-600">{p.purchase_date_formatted}</td>
                                                    <td className="px-4 py-3 font-mono font-bold text-[#12203B]">{p.ref_no}</td>
                                                    <td className="px-4 py-3">
                                                        <p className="font-semibold text-slate-900">{p.supplier_name}</p>
                                                        <p className="text-[10.5px] text-slate-500">
                                                            {p.items.map((i) => `${i.material_name} (${i.quantity} ${i.unit})`).join(', ')}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-semibold', pm.badgeClass)}>
                                                            {p.payment_type === 'cash' ? 'Lunas (Kas)' : pm.label}
                                                        </span>
                                                    </td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(p.total_amount)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        <div className="inline-flex items-center gap-2">
                                                            {p.receipt_url && (
                                                                <a href={p.receipt_url} target="_blank" rel="noreferrer" className="text-[#1B3158]">
                                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                                </a>
                                                            )}
                                                            {canViewFinancials && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm(`Hapus pembelian ${p.ref_no}?`)) {
                                                                            router.delete(route('construction.purchases.destroy', p.id), { preserveScroll: true });
                                                                        }
                                                                    }}
                                                                    className="text-slate-400 hover:text-rose-600"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 5: MATERIAL PROYEK (AUTO-AGGREGATED) */}
                {tab === 'inventory' && (
                    <div className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Total Belanja Material</p>
                                <p className="font-num mt-1 text-lg font-bold text-slate-900">
                                    {formatRp(materialInventory.total_spend)}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Jenis Material</p>
                                <p className="mt-1 text-lg font-bold text-slate-900">
                                    {materialInventory.item_types_count} Item{' '}
                                    <span className="text-xs font-normal text-slate-400">
                                        ({materialInventory.categories_count} kategori)
                                    </span>
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Total Volume Masuk</p>
                                <p className="font-num mt-1 text-lg font-bold text-slate-900">
                                    {materialInventory.total_volume} unit
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                <p className="text-[11px] font-semibold text-slate-500">Sisa Hutang Material</p>
                                <p className="font-num mt-1 text-lg font-bold text-rose-600">
                                    {formatRp(materialInventory.unpaid_material_debt)}
                                </p>
                            </div>
                        </div>

                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-5 py-3">Material / Item</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3 text-right">Total Volume</th>
                                        <th className="px-4 py-3 text-right">Harga Rata-Rata</th>
                                        <th className="px-5 py-3 text-right">Total Nilai</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {materialInventory.items.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                                                Material otomatis teragregasi di sini setiap kali Anda mencatat Pembelian Material.
                                            </td>
                                        </tr>
                                    ) : (
                                        materialInventory.items.map((it) => (
                                            <tr key={it.key}>
                                                <td className="px-5 py-3">
                                                    <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                                                        {it.code}
                                                    </span>
                                                    <span className="font-semibold text-slate-900">{it.name}</span>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600">{it.category}</td>
                                                <td className="font-num px-4 py-3 text-right font-semibold text-slate-800">
                                                    {it.total_quantity} {it.unit}
                                                </td>
                                                <td className="font-num px-4 py-3 text-right text-slate-600">
                                                    {formatRp(it.avg_unit_price)}
                                                </td>
                                                <td className="font-num px-5 py-3 text-right font-bold text-slate-900">
                                                    {formatRp(it.total_value)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB 6: HUTANG & PIUTANG PROYEK */}
                {tab === 'debts' && canViewFinancials && (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 px-5 py-3.5">
                            <h2 className="text-sm font-bold text-slate-900">
                                Hutang &amp; Piutang Proyek ({debts.length})
                            </h2>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-100 bg-slate-50 text-[10.5px] font-bold text-slate-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Ref</th>
                                        <th className="px-4 py-3">Kategori</th>
                                        <th className="px-4 py-3">Pemberi Hutang</th>
                                        <th className="px-4 py-3">Jatuh Tempo</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Sisa</th>
                                        <th className="px-4 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {debts.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                                                Belum ada catatan hutang/piutang pada proyek ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        debts.map((d) => {
                                            const sm = PAYMENT_STATUS_META[d.status] ?? PAYMENT_STATUS_META.unpaid;
                                            return (
                                                <tr key={d.id}>
                                                    <td className="px-4 py-3 font-mono font-bold text-[#12203B]">{d.ref_no}</td>
                                                    <td className="px-4 py-3 text-slate-600">
                                                        {DEBT_CATEGORY_LABELS[d.category] ?? d.category}
                                                    </td>
                                                    <td className="px-4 py-3 font-semibold text-slate-900">
                                                        {d.counterparty_name}
                                                    </td>
                                                    <td
                                                        className={cn(
                                                            'font-num px-4 py-3 text-[11px]',
                                                            d.is_overdue ? 'font-bold text-rose-600' : 'text-slate-600',
                                                        )}
                                                    >
                                                        {d.due_date_formatted || '—'}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-semibold', sm.badgeClass)}>
                                                            {sm.label}
                                                        </span>
                                                    </td>
                                                    <td className="font-num px-4 py-3 text-right font-bold text-slate-900">
                                                        {formatRp(d.remaining_amount)}
                                                    </td>
                                                    <td className="px-4 py-3 text-right">
                                                        {d.remaining_amount > 0 ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setPayDebtTarget(d);
                                                                    debtPayForm.setData({
                                                                        account_id: accounts[0]?.id ? String(accounts[0].id) : '',
                                                                        payment_date: todayIso,
                                                                        amount: d.remaining_amount,
                                                                        notes: '',
                                                                    });
                                                                }}
                                                                className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                                                            >
                                                                Bayar
                                                            </button>
                                                        ) : (
                                                            <span className="text-[11px] font-semibold text-emerald-700">Lunas</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* TAB: TIM PROYEK (TUKANG) */}
                {tab === 'team' && (
                    <ProjectTeamTab
                        projectId={project.id}
                        todayIso={todayIso}
                        canViewFinancials={canViewFinancials}
                        projectWorkers={projectWorkers}
                        masterWorkers={masterWorkers}
                    />
                )}

                {/* TAB: ABSENSI PEKERJA */}
                {tab === 'attendance' && (
                    <ProjectAttendanceTab
                        projectId={project.id}
                        todayIso={todayIso}
                        projectWorkers={projectWorkers}
                        workerAttendances={workerAttendances}
                        onOpenTeamTab={() => openModule('team')}
                    />
                )}

                {/* TAB: UPAH PEKERJA & KASBON */}
                {tab === 'payroll' && canViewFinancials && (
                    <ProjectPayrollTab
                        projectId={project.id}
                        todayIso={todayIso}
                        projectWorkers={projectWorkers}
                        workerAttendances={workerAttendances}
                        workerAdvances={workerAdvances}
                        wagePayrolls={wagePayrolls}
                        accounts={accounts}
                    />
                )}

                {/* TAB: LAPORAN HARIAN PROYEK (LHP) */}
                {tab === 'daily-reports' && (
                    <ProjectDailyReportsTab
                        projectId={project.id}
                        projectProgressPercent={project.progress_percent}
                        todayIso={todayIso}
                        dailyReports={dailyReports}
                        workerAttendances={workerAttendances}
                        purchases={purchases}
                        onOpenAttendanceTab={() => openModule('attendance')}
                    />
                )}

                {/* TAB: SUBKON & BORONGAN (SPK) */}
                {tab === 'subcontractors' && canViewFinancials && (
                    <ProjectSubcontractorsTab
                        projectId={project.id}
                        todayIso={todayIso}
                        subcontracts={subcontracts}
                        suppliers={suppliers}
                        accounts={accounts}
                    />
                )}

                {/* TAB: SEWA ALAT */}
                {tab === 'equipment' && (
                    <ProjectEquipmentTab
                        projectId={project.id}
                        todayIso={todayIso}
                        canViewFinancials={canViewFinancials}
                        equipmentRentals={equipmentRentals}
                        masterEquipments={masterEquipments}
                        suppliers={suppliers}
                        accounts={accounts}
                    />
                )}

                {/* TAB: LAPORAN & EXPORT PROYEK */}
                {tab === 'reports' && canViewFinancials && projectReport && (
                    <ProjectReportsTab
                        projectId={project.id}
                        projectCode={project.project_code}
                        projectName={project.name}
                        report={projectReport}
                    />
                )}
            </div>

            {/* MODAL: ATUR KONTRAK & PROGRES */}
            {settingsModal && (
                <div
                    onClick={() => setSettingsModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">Pengaturan Kontrak &amp; Progres</h2>
                            <button type="button" onClick={() => setSettingsModal(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                settingsForm.put(route('construction.projects.settings', project.id), {
                                    preserveScroll: true,
                                    onSuccess: () => setSettingsModal(false),
                                });
                            }}
                            className="space-y-3.5 p-5"
                        >
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Nilai Kontrak (Rp)</label>
                                <input
                                    type="number"
                                    min={0}
                                    required
                                    value={settingsForm.data.estimated_budget}
                                    onChange={(e) => settingsForm.setData('estimated_budget', Number(e.target.value || 0))}
                                    className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs font-bold"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Retensi (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={50}
                                        step="0.5"
                                        value={settingsForm.data.retention_percent}
                                        onChange={(e) => settingsForm.setData('retention_percent', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Progres Fisik (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={settingsForm.data.progress_percent}
                                        onChange={(e) => settingsForm.setData('progress_percent', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Status</label>
                                    <select
                                        value={settingsForm.data.status}
                                        onChange={(e) => settingsForm.setData('status', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                    >
                                        <option value="planning">Persiapan</option>
                                        <option value="ongoing">Aktif</option>
                                        <option value="on_hold">Ditahan</option>
                                        <option value="done">Selesai</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Target Selesai</label>
                                    <input
                                        type="date"
                                        value={settingsForm.data.due_date}
                                        onChange={(e) => settingsForm.setData('due_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setSettingsModal(false)} className="rounded-full border px-4 py-2 text-xs">
                                    Batal
                                </button>
                                <button type="submit" disabled={settingsForm.processing} className="rounded-full bg-[#12203B] px-5 py-2 text-xs font-semibold text-white">
                                    Simpan
                                </button>
                            </div>
                        </form>
                    </div>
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
                                        <input
                                            type="number"
                                            min={1}
                                            required
                                            value={t.amount}
                                            onChange={(e) =>
                                                termsForm.setData(
                                                    'terms',
                                                    termsForm.data.terms.map((x, i) =>
                                                        i === idx ? { ...x, amount: Number(e.target.value || 0) } : x,
                                                    ),
                                                )
                                            }
                                            placeholder="Nominal"
                                            className="font-num col-span-3 h-8 rounded-lg border px-2 text-right text-xs font-bold"
                                        />
                                        <input
                                            type="date"
                                            value={t.target_date}
                                            onChange={(e) =>
                                                termsForm.setData(
                                                    'terms',
                                                    termsForm.data.terms.map((x, i) =>
                                                        i === idx ? { ...x, target_date: e.target.value } : x,
                                                    ),
                                                )
                                            }
                                            className="col-span-2 h-8 rounded-lg border px-1.5 text-[11px]"
                                        />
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

            {/* MODAL: CATAT PENERIMAAN DANA KLIEN */}
            {clientPayModal && (
                <div
                    onClick={() => setClientPayModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">Catat Penerimaan Dana Klien</h2>
                            <button type="button" onClick={() => setClientPayModal(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                clientPayForm.post(route('construction.projects.payments.store', project.id), {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => setClientPayModal(false),
                                });
                            }}
                            className="space-y-3.5 p-5"
                        >
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Pilih Termin *</label>
                                <select
                                    required
                                    value={clientPayForm.data.term_id}
                                    onChange={(e) => {
                                        const tid = e.target.value;
                                        const found = terms.find((t) => String(t.id) === tid);
                                        clientPayForm.setData((prev) => ({
                                            ...prev,
                                            term_id: tid,
                                            amount: found ? found.remaining_amount : prev.amount,
                                        }));
                                    }}
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                >
                                    {terms.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name} (Sisa {formatRp(t.remaining_amount)})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal Diterima *</label>
                                    <input
                                        type="number"
                                        min={1}
                                        required
                                        value={clientPayForm.data.amount}
                                        onChange={(e) => clientPayForm.setData('amount', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal Diterima *</label>
                                    <input
                                        type="date"
                                        required
                                        value={clientPayForm.data.payment_date}
                                        onChange={(e) => clientPayForm.setData('payment_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Rekening Penerimaan *</label>
                                <select
                                    required
                                    value={clientPayForm.data.account_id}
                                    onChange={(e) => clientPayForm.setData('account_id', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs"
                                >
                                    {accounts.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.code} · {a.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Catatan / Ref Transfer</label>
                                <input
                                    type="text"
                                    value={clientPayForm.data.notes}
                                    onChange={(e) => clientPayForm.setData('notes', e.target.value)}
                                    placeholder="Cicilan 1 DP / Transfer BCA..."
                                    className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-xs"
                                />
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setClientPayModal(false)} className="rounded-full border px-4 py-2 text-xs">
                                    Batal
                                </button>
                                <button type="submit" disabled={clientPayForm.processing} className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white">
                                    Simpan &amp; Terbitkan Kwitansi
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
                                    <input
                                        type="date"
                                        required
                                        value={txForm.data.transaction_date}
                                        onChange={(e) => txForm.setData('transaction_date', e.target.value)}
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
                                <label className="text-xs font-semibold text-slate-700">Nominal (Rp)</label>
                                <input
                                    type="number"
                                    min={1}
                                    required
                                    value={txForm.data.amount}
                                    onChange={(e) => txForm.setData('amount', Number(e.target.value || 0))}
                                    className="font-num mt-1 h-9 w-full rounded-xl border px-3 text-xs font-bold"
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

            {/* MODAL: INPUT PEMBELIAN PROYEK */}
            {purchaseModal && (
                <div
                    onClick={() => setPurchaseModal(false)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                Input Pembelian Material — {project.project_code}
                            </h2>
                            <button type="button" onClick={() => setPurchaseModal(false)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                purchaseForm.post(route('construction.purchases.store'), {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setPurchaseModal(false);
                                        purchaseForm.reset('invoice_number', 'notes', 'receipt');
                                    },
                                });
                            }}
                            className="flex-1 space-y-3.5 overflow-y-auto p-5"
                        >
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Jenis Pembayaran *</label>
                                    <select
                                        value={purchaseForm.data.payment_type}
                                        onChange={(e) =>
                                            purchaseForm.setData('payment_type', e.target.value as 'cash' | 'credit')
                                        }
                                        className="mt-1 h-9 w-full rounded-xl border bg-white px-2.5 text-xs font-semibold"
                                    >
                                        <option value="cash">Lunas (Potong Kas)</option>
                                        <option value="credit">Kredit (Masuk Hutang)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal *</label>
                                    <input
                                        type="date"
                                        required
                                        value={purchaseForm.data.purchase_date}
                                        onChange={(e) => purchaseForm.setData('purchase_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border px-2.5 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Supplier *</label>
                                    <input
                                        type="text"
                                        required
                                        list="project-suppliers-list"
                                        value={purchaseForm.data.supplier_name}
                                        onChange={(e) => purchaseForm.setData('supplier_name', e.target.value)}
                                        placeholder="Pilih / ketik nama toko..."
                                        className="mt-1 h-9 w-full rounded-xl border px-2.5 text-xs"
                                    />
                                    <datalist id="project-suppliers-list">
                                        {suppliers.map((s) => (
                                            <option key={s.id} value={s.name} />
                                        ))}
                                    </datalist>
                                </div>
                                {purchaseForm.data.payment_type === 'cash' ? (
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700">Sumber Kas/Bank *</label>
                                        <select
                                            required
                                            value={purchaseForm.data.account_id}
                                            onChange={(e) => purchaseForm.setData('account_id', e.target.value)}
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
                                        <label className="text-xs font-semibold text-slate-700">Jatuh Tempo</label>
                                        <input
                                            type="date"
                                            value={purchaseForm.data.due_date}
                                            onChange={(e) => purchaseForm.setData('due_date', e.target.value)}
                                            className="mt-1 h-9 w-full rounded-xl border px-2.5 text-xs"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2 rounded-xl border bg-slate-50/60 p-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-slate-800">Item Material</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            purchaseForm.setData('items', [
                                                ...purchaseForm.data.items,
                                                {
                                                    material_id: '',
                                                    material_name: '',
                                                    category: 'Struktur',
                                                    quantity: 1,
                                                    unit: 'Pcs',
                                                    unit_price: 0,
                                                    discount_amount: 0,
                                                },
                                            ])
                                        }
                                        className="rounded-full bg-[#12203B] px-2.5 py-1 text-[10.5px] font-semibold text-white"
                                    >
                                        + Item
                                    </button>
                                </div>
                                {purchaseForm.data.items.map((it, idx) => (
                                    <div key={idx} className="grid grid-cols-12 items-center gap-1.5 rounded-lg border bg-white p-2">
                                        <input
                                            type="text"
                                            required
                                            list="project-materials-list"
                                            value={it.material_name}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                const matched = materials.find((m) => m.name === val);
                                                purchaseForm.setData(
                                                    'items',
                                                    purchaseForm.data.items.map((x, i) =>
                                                        i === idx
                                                            ? {
                                                                  ...x,
                                                                  material_id: matched ? String(matched.id) : '',
                                                                  material_name: val,
                                                                  category: matched ? matched.category : x.category,
                                                                  unit: matched ? matched.unit : x.unit,
                                                                  unit_price: matched ? matched.default_price : x.unit_price,
                                                              }
                                                            : x,
                                                    ),
                                                );
                                            }}
                                            placeholder="Material *"
                                            className="col-span-5 h-8 rounded border px-2 text-xs"
                                        />
                                        <input
                                            type="number"
                                            step="0.01"
                                            min={0.01}
                                            required
                                            value={it.quantity}
                                            onChange={(e) =>
                                                purchaseForm.setData(
                                                    'items',
                                                    purchaseForm.data.items.map((x, i) =>
                                                        i === idx ? { ...x, quantity: Number(e.target.value || 0) } : x,
                                                    ),
                                                )
                                            }
                                            className="font-num col-span-2 h-8 rounded border px-1.5 text-right text-xs"
                                        />
                                        <input
                                            type="text"
                                            required
                                            value={it.unit}
                                            onChange={(e) =>
                                                purchaseForm.setData(
                                                    'items',
                                                    purchaseForm.data.items.map((x, i) =>
                                                        i === idx ? { ...x, unit: e.target.value } : x,
                                                    ),
                                                )
                                            }
                                            className="col-span-2 h-8 rounded border px-1.5 text-xs"
                                        />
                                        <input
                                            type="number"
                                            min={0}
                                            required
                                            value={it.unit_price}
                                            onChange={(e) =>
                                                purchaseForm.setData(
                                                    'items',
                                                    purchaseForm.data.items.map((x, i) =>
                                                        i === idx ? { ...x, unit_price: Number(e.target.value || 0) } : x,
                                                    ),
                                                )
                                            }
                                            className="font-num col-span-3 h-8 rounded border px-1.5 text-right text-xs font-bold"
                                        />
                                    </div>
                                ))}
                                <datalist id="project-materials-list">
                                    {materials.map((m) => (
                                        <option key={m.id} value={m.name} />
                                    ))}
                                </datalist>
                            </div>

                            <div className="flex items-center justify-between">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed px-3 py-2 text-xs text-slate-600 hover:bg-slate-50">
                                    <Upload className="h-3.5 w-3.5" />
                                    <span>{purchaseForm.data.receipt ? purchaseForm.data.receipt.name : 'Upload Nota (Opsional)'}</span>
                                    <input
                                        type="file"
                                        accept="image/*,.pdf"
                                        className="hidden"
                                        onChange={(e) => purchaseForm.setData('receipt', e.target.files?.[0] ?? null)}
                                    />
                                </label>
                                <div className="text-right">
                                    <p className="text-[10px] text-slate-400 uppercase">Total</p>
                                    <p className="font-num text-base font-bold text-[#12203B]">{formatRp(purchaseTotal)}</p>
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setPurchaseModal(false)} className="rounded-full border px-4 py-2 text-xs">
                                    Batal
                                </button>
                                <button type="submit" disabled={purchaseForm.processing} className="rounded-full bg-[#C97A1A] px-5 py-2 text-xs font-semibold text-white">
                                    Simpan Pembelian
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL: BAYAR HUTANG */}
            {payDebtTarget && (
                <div
                    onClick={() => setPayDebtTarget(null)}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                            <h2 className="text-sm font-bold text-slate-900">
                                Bayar Hutang {payDebtTarget.ref_no}
                            </h2>
                            <button type="button" onClick={() => setPayDebtTarget(null)} className="text-slate-400">
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                debtPayForm.post(route('construction.debts.pay', payDebtTarget.id), {
                                    preserveScroll: true,
                                    onSuccess: () => setPayDebtTarget(null),
                                });
                            }}
                            className="space-y-3.5 p-5"
                        >
                            <p className="rounded-xl bg-slate-50 p-3 text-xs">
                                {payDebtTarget.counterparty_name} · Sisa:{' '}
                                <strong className="font-num text-rose-600">{formatRp(payDebtTarget.remaining_amount)}</strong>
                            </p>
                            <div>
                                <label className="text-xs font-semibold text-slate-700">Rekening / Kas *</label>
                                <select
                                    required
                                    value={debtPayForm.data.account_id}
                                    onChange={(e) => debtPayForm.setData('account_id', e.target.value)}
                                    className="mt-1 h-9 w-full rounded-xl border bg-white px-2.5 text-xs"
                                >
                                    {accounts.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.code} · {a.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Nominal *</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={payDebtTarget.remaining_amount}
                                        required
                                        value={debtPayForm.data.amount}
                                        onChange={(e) => debtPayForm.setData('amount', Number(e.target.value || 0))}
                                        className="font-num mt-1 h-9 w-full rounded-xl border px-2.5 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-700">Tanggal *</label>
                                    <input
                                        type="date"
                                        required
                                        value={debtPayForm.data.payment_date}
                                        onChange={(e) => debtPayForm.setData('payment_date', e.target.value)}
                                        className="mt-1 h-9 w-full rounded-xl border px-2.5 text-xs"
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                                <button type="button" onClick={() => setPayDebtTarget(null)} className="rounded-full border px-4 py-2 text-xs">
                                    Batal
                                </button>
                                <button type="submit" disabled={debtPayForm.processing} className="rounded-full bg-emerald-600 px-5 py-2 text-xs font-semibold text-white">
                                    Konfirmasi Bayar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </ConstructionShell>
    );
}
