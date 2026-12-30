export type CompanyReportId =
    | 'ringkasan-bisnis'
    | 'laba-rugi'
    | 'laba-rugi-proyek'
    | 'margin-proyek'
    | 'arus-kas'
    | 'mutasi-bank'
    | 'arus-kas-proyek'
    | 'neraca'
    | 'pembayaran-klien'
    | 'aging-piutang'
    | 'retensi'
    | 'aging-hutang'
    | 'laporan-pembelian'
    | 'laporan-supplier'
    | 'sewa-alat'
    | 'stok-opname'
    | 'laporan-absensi'
    | 'laporan-payroll'
    | 'laporan-kasbon'
    | 'subkontraktor';

export type CompanyReportIconKey =
    | 'briefcase'
    | 'trending-up'
    | 'bar-chart-3'
    | 'pie-chart'
    | 'arrow-left-right'
    | 'wallet'
    | 'building-2'
    | 'scale'
    | 'credit-card'
    | 'clock'
    | 'shield-check'
    | 'alert-circle'
    | 'shopping-cart'
    | 'users'
    | 'truck'
    | 'boxes'
    | 'calendar-check'
    | 'banknote'
    | 'receipt'
    | 'handshake';

export interface CompanyReportCardMeta {
    id: CompanyReportId;
    title: string;
    description: string;
    icon: CompanyReportIconKey;
    iconBoxClass: string;
    hoverClass: string;
    footerHoverClass: string;
    defaultOrientation: 'portrait' | 'landscape';
    showPphFilter?: boolean;
}

export interface CompanyReportGroup {
    id: string;
    title: string;
    badgeClass: string;
    cards: CompanyReportCardMeta[];
}

export interface CompanyReportsPayload {
    filters: {
        start_date: string;
        end_date: string;
        pph_rate: number;
        project_id: number | null;
    };
    projects: Array<{
        id: number;
        code: string;
        name: string;
        client_name: string;
        status: string;
    }>;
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
        running_profit: number;
        est_margin: number;
        margin_pct: number;
        health: string;
    }>;
    cashAndBank: {
        cashflow12m: Array<{
            month_key: string;
            label: string;
            short_label?: string;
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
        transactions: Array<{
            id: number;
            ref_no: string;
            date: string;
            date_formatted: string;
            account_id: number;
            account_code: string;
            account_name: string;
            project_code: string;
            project_name: string;
            type: string;
            category: string;
            category_label: string;
            amount: number;
            description: string;
        }>;
        projectCashflows: Array<{
            id: number;
            code: string;
            name: string;
            client_name: string;
            inflow: number;
            outflow: number;
            net: number;
            virtual_balance: number;
        }>;
    };
    balanceSheet: {
        assets: {
            bank_cash: number;
            petty_cash: number;
            total_cash: number;
            client_receivables: number;
            other_receivables: number;
            worker_advances: number;
            inventory_value: number;
            total_assets: number;
        };
        liabilities: {
            supplier_payables: number;
            subcontract_payables: number;
            equipment_payables: number;
            other_payables: number;
            total_payables: number;
            subcontract_retention: number;
            total_liabilities: number;
        };
        equity: {
            net_equity: number;
            client_retention_held: number;
        };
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
        clientPayments: Array<{
            id: number;
            ref_no: string;
            payment_date: string;
            payment_date_formatted: string;
            project_id: number;
            project_code: string;
            project_name: string;
            client_name: string;
            term_name: string;
            account_name: string;
            amount: number;
            reference_number: string;
        }>;
        receivableAging: {
            current_0_30: number;
            days_31_60: number;
            days_61_90: number;
            over_90: number;
            total_receivable: number;
            items: Array<{
                project_id: number;
                project_code: string;
                project_name: string;
                client_name: string;
                term_name: string;
                target_date_formatted: string;
                is_overdue: boolean;
                age_days: number;
                amount: number;
                paid_amount: number;
                remaining_amount: number;
            }>;
        };
        retentions: {
            total_client_retention: number;
            total_subcontract_retention: number;
            client_retentions: Array<{
                id: number;
                code: string;
                name: string;
                party_name: string;
                status: string;
                contract_value: number;
                retention_percent: number;
                retention_amount: number;
                due_date_formatted: string;
            }>;
            subcontract_retentions: Array<{
                id: number;
                code: string;
                name: string;
                project_code: string;
                party_name: string;
                status: string;
                contract_value: number;
                retention_percent: number;
                retention_amount: number;
                due_date_formatted: string;
            }>;
        };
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
            unpaid_amount: number;
        }>;
        purchasesList: Array<{
            id: number;
            ref_no: string;
            purchase_date: string;
            purchase_date_formatted: string;
            project_code: string;
            project_name: string;
            supplier_name: string;
            invoice_number: string;
            payment_type: string;
            payment_status: string;
            items_count: number;
            total_amount: number;
        }>;
        equipmentRentals: Array<{
            id: number;
            ref_no: string;
            project_code: string;
            project_name: string;
            equipment_name: string;
            vendor_name: string;
            rental_unit: string;
            quantity: number;
            duration: number;
            total_cost: number;
            start_date_formatted: string;
            end_date_formatted: string;
            status: string;
        }>;
        stockSummary: {
            total_sku: number;
            total_estimated_value: number;
            opname_count: number;
            transfer_count: number;
            stocks: Array<{
                key: string;
                project_id: number | null;
                location_code: string;
                location_name: string;
                material_name: string;
                category: string;
                unit: string;
                purchased_qty: number;
                opname_delta_qty: number;
                current_qty: number;
                avg_unit_price: number;
                estimated_value: number;
            }>;
            recent_movements: Array<{
                id: number;
                ref_no: string;
                movement_type: 'opname' | 'transfer';
                movement_date_formatted: string;
                material_name: string;
                unit: string;
                from_location_code: string;
                to_location_code: string;
                system_qty: number;
                actual_qty: number;
                qty_delta: number;
                notes: string;
                creator_name: string;
            }>;
        };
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
        payrollRuns: Array<{
            id: number;
            ref_no: string;
            payment_date_formatted: string;
            project_code: string;
            project_name: string;
            period_label: string;
            gross_total: number;
            kasbon_deduction_total: number;
            net_paid_total: number;
        }>;
        total_payroll_net: number;
        attendanceSummary: {
            total_records: number;
            present_count: number;
            half_day_count: number;
            absent_count: number;
            total_overtime_hours: number;
            total_wage: number;
            by_project: Array<{
                project_id: number;
                project_code: string;
                project_name: string;
                present_count: number;
                half_day_count: number;
                overtime_hours: number;
                total_wage: number;
            }>;
            by_worker: Array<{
                worker_id: number;
                worker_code: string;
                worker_name: string;
                role_type: string;
                days_present: number;
                half_days: number;
                overtime_hours: number;
                total_wage: number;
                project_codes: string;
            }>;
        };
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
        allAdvances: Array<{
            id: number;
            ref_no: string;
            project_code: string;
            project_name: string;
            worker_name: string;
            advance_date_formatted: string;
            amount: number;
            repaid_amount: number;
            remaining_amount: number;
            status: 'paid' | 'partial' | 'open';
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
            retention_percent: number;
            retention_amount: number;
            paid_total: number;
            remaining_amount: number;
            status: string;
        }>;
    };
}

export const COMPANY_REPORT_GROUPS: CompanyReportGroup[] = [
    {
        id: 'untung-rugi',
        title: 'Untung Rugi',
        badgeClass: 'bg-emerald-50 text-emerald-700',
        cards: [
            {
                id: 'ringkasan-bisnis',
                title: 'Ringkasan Bisnis',
                description: 'Ringkasan eksekutif kinerja perusahaan',
                icon: 'briefcase',
                iconBoxClass: 'bg-[#0284C7] text-white',
                hoverClass: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(2,132,199,0.28)]',
                footerHoverClass: 'group-hover:text-sky-700',
                defaultOrientation: 'portrait',
                showPphFilter: true,
            },
            {
                id: 'laba-rugi',
                title: 'Laba Rugi',
                description: 'Pendapatan, biaya, PPh 4(2), & laba bersih',
                icon: 'trending-up',
                iconBoxClass: 'bg-[#10B981] text-white',
                hoverClass: 'hover:border-emerald-300 hover:shadow-[0_8px_24px_-8px_rgba(16,185,129,0.28)]',
                footerHoverClass: 'group-hover:text-emerald-700',
                defaultOrientation: 'portrait',
                showPphFilter: true,
            },
            {
                id: 'laba-rugi-proyek',
                title: 'Laba Rugi Per Proyek',
                description: 'Profitabilitas & realisasi per proyek',
                icon: 'bar-chart-3',
                iconBoxClass: 'bg-[#F59E0B] text-white',
                hoverClass: 'hover:border-amber-300 hover:shadow-[0_8px_24px_-8px_rgba(245,158,11,0.28)]',
                footerHoverClass: 'group-hover:text-amber-700',
                defaultOrientation: 'landscape',
                showPphFilter: true,
            },
            {
                id: 'margin-proyek',
                title: 'Margin Proyek',
                description: 'Nilai kontrak dibanding biaya terpakai',
                icon: 'pie-chart',
                iconBoxClass: 'bg-[#0EA5E9] text-white',
                hoverClass: 'hover:border-sky-300 hover:shadow-[0_8px_24px_-8px_rgba(14,165,233,0.28)]',
                footerHoverClass: 'group-hover:text-sky-700',
                defaultOrientation: 'landscape',
            },
        ],
    },
    {
        id: 'kas-bank',
        title: 'Kas & Bank',
        badgeClass: 'bg-sky-50 text-sky-700',
        cards: [
            {
                id: 'arus-kas',
                title: 'Arus Kas',
                description: 'Aliran masuk dan keluar uang 12 bulan',
                icon: 'arrow-left-right',
                iconBoxClass: 'bg-[#8B5CF6] text-white',
                hoverClass: 'hover:border-violet-300 hover:shadow-[0_8px_24px_-8px_rgba(139,92,246,0.28)]',
                footerHoverClass: 'group-hover:text-violet-700',
                defaultOrientation: 'portrait',
            },
            {
                id: 'mutasi-bank',
                title: 'Mutasi Bank',
                description: 'Mutasi rekening & alokasi kas per akun',
                icon: 'wallet',
                iconBoxClass: 'bg-[#F43F5E] text-white',
                hoverClass: 'hover:border-rose-300 hover:shadow-[0_8px_24px_-8px_rgba(244,63,94,0.28)]',
                footerHoverClass: 'group-hover:text-rose-600',
                defaultOrientation: 'landscape',
            },
            {
                id: 'arus-kas-proyek',
                title: 'Arus Kas Proyek',
                description: 'Perbandingan cash flow per proyek',
                icon: 'building-2',
                iconBoxClass: 'bg-[#14B8A6] text-white',
                hoverClass: 'hover:border-teal-300 hover:shadow-[0_8px_24px_-8px_rgba(20,184,166,0.28)]',
                footerHoverClass: 'group-hover:text-teal-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'neraca',
                title: 'Neraca',
                description: 'Posisi aset, kewajiban, & ekuitas bersih',
                icon: 'scale',
                iconBoxClass: 'bg-[#CA8A04] text-white',
                hoverClass: 'hover:border-yellow-400 hover:shadow-[0_8px_24px_-8px_rgba(202,138,4,0.26)]',
                footerHoverClass: 'group-hover:text-yellow-700',
                defaultOrientation: 'portrait',
            },
        ],
    },
    {
        id: 'piutang-hutang',
        title: 'Piutang & Hutang',
        badgeClass: 'bg-rose-50 text-rose-700',
        cards: [
            {
                id: 'pembayaran-klien',
                title: 'Pembayaran Klien',
                description: 'Penerimaan termin seluruh proyek',
                icon: 'credit-card',
                iconBoxClass: 'bg-[#F97316] text-white',
                hoverClass: 'hover:border-orange-300 hover:shadow-[0_8px_24px_-8px_rgba(249,115,22,0.28)]',
                footerHoverClass: 'group-hover:text-orange-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'aging-piutang',
                title: 'Aging Piutang',
                description: 'Umur piutang termin per klien',
                icon: 'clock',
                iconBoxClass: 'bg-[#06B6D4] text-white',
                hoverClass: 'hover:border-cyan-300 hover:shadow-[0_8px_24px_-8px_rgba(6,182,212,0.28)]',
                footerHoverClass: 'group-hover:text-cyan-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'retensi',
                title: 'Retensi',
                description: 'Jaminan retensi klien & subkontraktor',
                icon: 'shield-check',
                iconBoxClass: 'bg-[#A855F7] text-white',
                hoverClass: 'hover:border-purple-300 hover:shadow-[0_8px_24px_-8px_rgba(168,85,247,0.28)]',
                footerHoverClass: 'group-hover:text-purple-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'aging-hutang',
                title: 'Aging Hutang',
                description: 'Umur hutang supplier, subkon & alat',
                icon: 'alert-circle',
                iconBoxClass: 'bg-[#E11D48] text-white',
                hoverClass: 'hover:border-rose-300 hover:shadow-[0_8px_24px_-8px_rgba(225,29,72,0.28)]',
                footerHoverClass: 'group-hover:text-rose-700',
                defaultOrientation: 'landscape',
            },
        ],
    },
    {
        id: 'belanja-aset',
        title: 'Belanja & Aset',
        badgeClass: 'bg-amber-50 text-amber-700',
        cards: [
            {
                id: 'laporan-pembelian',
                title: 'Laporan Pembelian',
                description: 'Semua transaksi pembelian material',
                icon: 'shopping-cart',
                iconBoxClass: 'bg-[#0D9488] text-white',
                hoverClass: 'hover:border-teal-300 hover:shadow-[0_8px_24px_-8px_rgba(13,148,136,0.28)]',
                footerHoverClass: 'group-hover:text-teal-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'laporan-supplier',
                title: 'Laporan Supplier',
                description: 'Ranking & transaksi per supplier',
                icon: 'users',
                iconBoxClass: 'bg-[#65A30D] text-white',
                hoverClass: 'hover:border-lime-300 hover:shadow-[0_8px_24px_-8px_rgba(101,163,13,0.28)]',
                footerHoverClass: 'group-hover:text-lime-700',
                defaultOrientation: 'portrait',
            },
            {
                id: 'sewa-alat',
                title: 'Sewa Alat',
                description: 'Rental, biaya, dan status pengembalian',
                icon: 'truck',
                iconBoxClass: 'bg-[#EA580C] text-white',
                hoverClass: 'hover:border-orange-300 hover:shadow-[0_8px_24px_-8px_rgba(234,88,12,0.28)]',
                footerHoverClass: 'group-hover:text-orange-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'stok-opname',
                title: 'Stok & Opname Material',
                description: 'Nilai stok aktual & selisih opname',
                icon: 'boxes',
                iconBoxClass: 'bg-[#6366F1] text-white',
                hoverClass: 'hover:border-indigo-300 hover:shadow-[0_8px_24px_-8px_rgba(99,102,241,0.28)]',
                footerHoverClass: 'group-hover:text-indigo-700',
                defaultOrientation: 'landscape',
            },
        ],
    },
    {
        id: 'tenaga-kerja',
        title: 'Tenaga Kerja',
        badgeClass: 'bg-violet-50 text-violet-700',
        cards: [
            {
                id: 'laporan-absensi',
                title: 'Laporan Absensi',
                description: 'Kehadiran & lembur pekerja lapangan',
                icon: 'calendar-check',
                iconBoxClass: 'bg-[#3B82F6] text-white',
                hoverClass: 'hover:border-blue-300 hover:shadow-[0_8px_24px_-8px_rgba(59,130,246,0.28)]',
                footerHoverClass: 'group-hover:text-blue-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'laporan-payroll',
                title: 'Laporan Payroll',
                description: 'Gaji, upah, dan potongan kasbon',
                icon: 'banknote',
                iconBoxClass: 'bg-[#D946EF] text-white',
                hoverClass: 'hover:border-fuchsia-300 hover:shadow-[0_8px_24px_-8px_rgba(217,70,239,0.28)]',
                footerHoverClass: 'group-hover:text-fuchsia-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'laporan-kasbon',
                title: 'Laporan Kasbon',
                description: 'Kasbon aktif & progres pelunasan',
                icon: 'receipt',
                iconBoxClass: 'bg-[#EAB308] text-white',
                hoverClass: 'hover:border-yellow-300 hover:shadow-[0_8px_24px_-8px_rgba(234,179,8,0.28)]',
                footerHoverClass: 'group-hover:text-yellow-700',
                defaultOrientation: 'landscape',
            },
            {
                id: 'subkontraktor',
                title: 'Sub-kontraktor',
                description: 'Kontrak SPK, progres, & sisa bayar',
                icon: 'handshake',
                iconBoxClass: 'bg-[#059669] text-white',
                hoverClass: 'hover:border-emerald-300 hover:shadow-[0_8px_24px_-8px_rgba(5,150,105,0.28)]',
                footerHoverClass: 'group-hover:text-emerald-700',
                defaultOrientation: 'landscape',
            },
        ],
    },
];

export const ALL_COMPANY_REPORTS: CompanyReportCardMeta[] = COMPANY_REPORT_GROUPS.flatMap((g) => g.cards);

export function findReportMeta(id: CompanyReportId): CompanyReportCardMeta {
    return ALL_COMPANY_REPORTS.find((c) => c.id === id) ?? ALL_COMPANY_REPORTS[0];
}
