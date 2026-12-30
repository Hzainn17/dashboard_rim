export interface SimpleAccountOption {
    id: number;
    code: string;
    name: string;
    account_type: string;
    balance: number;
}

export interface MasterWorkerRow {
    id: number;
    code: string;
    name: string;
    role_type: string;
    specialty: string | null;
    phone: string | null;
    daily_rate: number;
    overtime_hourly_rate: number;
    pay_cycle?: string;
    employment_type?: string;
    ptkp_status?: string | null;
    active_project_codes?: string[];
}

export interface ProjectWorkerRow {
    id: number;
    worker_id: number;
    code: string;
    name: string;
    role_type: string;
    specialty: string | null;
    phone: string | null;
    role_in_project: string;
    daily_rate: number;
    overtime_hourly_rate: number;
    pay_cycle?: string;
    employment_type?: string;
    ptkp_status?: string | null;
    bank_name?: string | null;
    bank_account?: string | null;
    joined_at: string | null;
    is_active: boolean;
    notes: string | null;
    unpaid_kasbon: number;
}

export interface WorkerAttendanceRow {
    id: number;
    project_id?: number;
    worker_id: number;
    worker_code: string;
    worker_name: string;
    attendance_date: string;
    attendance_date_formatted: string;
    status: 'present' | 'half_day' | 'sick' | 'permit' | 'absent';
    clock_in: string | null;
    clock_out: string | null;
    day_fraction: number;
    overtime_hours: number;
    work_minutes: number;
    daily_rate_snapshot: number;
    overtime_rate_snapshot: number;
    base_wage: number;
    overtime_wage: number;
    deduction_amount: number;
    total_wage: number;
    notes: string | null;
}

export interface WorkerAdvanceRow {
    id: number;
    ref_no: string;
    worker_id: number;
    worker_code: string;
    worker_name: string;
    account_name: string;
    advance_date: string;
    advance_date_formatted: string;
    amount: number;
    repaid_amount: number;
    remaining_amount: number;
    status: 'unpaid' | 'partial' | 'settled';
    notes: string | null;
}

export interface WagePayrollItemRow {
    id: number;
    worker_id: number;
    worker_name: string;
    role_label: string | null;
    days_worked: number;
    overtime_hours: number;
    base_wage: number;
    overtime_wage: number;
    bonus_amount: number;
    gross_wage: number;
    pph21_amount: number;
    other_deduction: number;
    kasbon_deduction: number;
    net_wage: number;
    notes: string | null;
}

export interface WagePayrollRow {
    id: number;
    ref_no: string;
    period_start: string;
    period_end: string;
    period_label: string;
    payment_date: string;
    payment_date_formatted: string;
    cycle_type: string;
    account_name: string;
    gross_total: number;
    pph21_total: number;
    other_deduction_total: number;
    kasbon_deduction_total: number;
    net_paid_total: number;
    notes: string | null;
    items: WagePayrollItemRow[];
}

export interface DailyReportWorkItem {
    title: string;
    area: string | null;
    volume: string | null;
    status: 'proses' | 'selesai' | 'kendala';
    notes?: string | null;
}

export interface DailyReportPhoto {
    type: 'before' | 'after' | 'progress';
    url: string;
    caption: string | null;
    work_item_index?: number | null;
}

export interface DailyReportAttendanceWorker {
    id: number;
    worker_name: string;
    role: string;
    status: string;
    clock_in: string | null;
    clock_out: string | null;
    overtime_hours: number;
    total_wage: number;
}

export interface DailyReportPurchaseInvoice {
    id: number;
    ref_no: string;
    supplier_name: string;
    invoice_number: string;
    payment_type: string;
    payment_status: string;
    total_amount: number;
    receipt_url: string | null;
    items: Array<{
        material_name: string;
        quantity: number;
        unit: string;
        unit_price: number;
        total_price: number;
    }>;
}

export interface DailyReportAutoSnapshot {
    attendance: {
        present_count: number;
        half_day_count: number;
        sick_count: number;
        absent_count: number;
        permit_count: number;
        total_workers_present: number;
        total_overtime_hours: number;
        total_wage: number;
        by_role: Array<{ role: string; count: number }>;
        workers?: DailyReportAttendanceWorker[];
    };
    purchases: {
        purchases_count: number;
        total_spend: number;
        items: Array<{
            material_name: string;
            quantity: number;
            unit: string;
            supplier_name: string;
            total_price: number;
        }>;
        invoices?: DailyReportPurchaseInvoice[];
    };
}

export interface DailyReportRow {
    id: number;
    ref_no: string;
    project_id?: number;
    project_code?: string;
    project_name?: string;
    client_name?: string;
    project_progress_percent?: number;
    report_date: string;
    report_date_formatted: string;
    report_day_name?: string;
    report_date_short?: string;
    report_date_long?: string;
    weather_morning: string;
    weather_afternoon: string;
    progress_percent: number | null;
    status: 'draft' | 'final';
    work_summary: string;
    work_items: DailyReportWorkItem[];
    issues: string | null;
    tomorrow_plan: string | null;
    photos: DailyReportPhoto[];
    creator_name: string;
    auto_snapshot: DailyReportAutoSnapshot;
}

export interface MasterEquipmentRow {
    id: number;
    code: string;
    name: string;
    category: string;
    unit: string;
    default_daily_rate: number;
    ownership_type: string;
}

export interface SubcontractTermRow {
    id: number;
    name: string;
    percentage: number;
    amount: number;
    required_progress_percent: number;
    target_date: string | null;
    target_date_formatted: string | null;
    paid_amount: number;
    remaining_amount: number;
    status: string;
    notes: string | null;
}

export interface SubcontractProgressRow {
    id: number;
    progress_date: string;
    progress_date_formatted: string;
    progress_percent: number;
    notes: string | null;
    creator_name: string;
}

export interface SubcontractAttachment {
    name: string;
    url: string;
    size: number;
    mime: string;
    uploaded_at: string;
}

export interface SubcontractPaymentRow {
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
    proof_urls?: string[];
}

export interface SubcontractRow {
    id: number;
    ref_no: string;
    supplier_id: number | null;
    vendor_name: string;
    contract_type: string;
    payment_type?: 'termin' | 'direct';
    scope_title: string;
    scope_notes: string | null;
    contract_value: number;
    retention_percent: number;
    progress_percent: number;
    start_date: string;
    start_date_formatted: string;
    end_date: string | null;
    end_date_formatted: string | null;
    payment_schedule_date?: string | null;
    status: 'active' | 'completed' | 'cancelled';
    attachments?: SubcontractAttachment[];
    paid_amount: number;
    remaining_amount: number;
    terms: SubcontractTermRow[];
    progress_logs: SubcontractProgressRow[];
    payments: SubcontractPaymentRow[];
}

export interface EquipmentRentalRow {
    id: number;
    ref_no: string;
    equipment_id: number | null;
    equipment_code: string | null;
    equipment_name: string;
    supplier_id: number | null;
    vendor_name: string;
    account_name: string | null;
    rental_unit: string;
    quantity: number;
    duration: number;
    unit_rate: number;
    total_cost: number;
    start_date: string;
    start_date_formatted: string;
    end_date: string;
    end_date_formatted: string;
    returned_at: string | null;
    returned_at_formatted: string | null;
    payment_type: 'cash' | 'credit';
    payment_status: string;
    due_date: string | null;
    status: 'active' | 'returned' | 'cancelled';
    notes: string | null;
    receipt_url: string | null;
}

export interface ProjectReportPnL {
    pembayaran_klien: number;
    other_income: number;
    total_revenue: number;
    pembelian_material: number;
    gaji_upah: number;
    subkon: number;
    sewa_alat: number;
    operasional: number;
    pph_final: number;
    total_expenses: number;
    net_profit: number;
}

export interface ReportSparkPoint {
    label: string;
    range: string;
    value: number;
}

export interface ProjectReportData {
    date_from: string;
    date_to: string;
    prev_from: string;
    prev_to: string;
    pph_rate: number;
    contract_value: number;
    current: ProjectReportPnL;
    previous: ProjectReportPnL;
    deltas: Record<string, number | null>;
    margin_percent: number;
    cost_to_contract_percent: number;
    sparklines: Array<{ label: string; range?: string; revenue: number; expenses: number; net_profit: number }>;
    bucket_ranges?: Array<{ label: string; range: string }>;
    outstanding_liabilities: {
        items: Array<{
            ref_no: string;
            category: string;
            counterparty: string;
            due_date: string;
            remaining_amount: number;
        }>;
        by_category?: Array<{ label: string; amount: number; count: number }>;
        total: number;
    };
    section_kpis?: {
        purchases: {
            total_orders: number;
            total_value: number;
            total_tax: number;
            unpaid_remaining: number;
            sparkline_orders: ReportSparkPoint[];
            sparkline_values: ReportSparkPoint[];
        };
        attendance: {
            present_records: number;
            absent_records: number;
            total_overtime_hours: number;
            registered_workers: number;
            full_attendance_workers: number;
            partial_attendance_workers: number;
            zero_attendance_workers: number;
            sparkline_present: ReportSparkPoint[];
            sparkline_absent: ReportSparkPoint[];
            sparkline_overtime: ReportSparkPoint[];
        };
        payroll: {
            total_items: number;
            gross_total: number;
            deduction_total: number;
            net_total: number;
            with_deduction_count: number;
            without_deduction_count: number;
            sparkline_count: ReportSparkPoint[];
            sparkline_gross: ReportSparkPoint[];
            sparkline_net: ReportSparkPoint[];
        };
        payments: {
            total_received: number;
            tx_count: number;
            termin_total: number;
            termin_count: number;
            termin_avg: number;
            retention_total: number;
            retention_count: number;
            retention_avg: number;
            other_total: number;
            other_count: number;
            other_avg: number;
            sparkline_received: ReportSparkPoint[];
        };
        subcontracts: {
            total_contracts: number;
            completed_contracts: number;
            total_value: number;
            avg_value: number;
            paid_in_period: number;
            paid_percent: number;
            fully_paid_count: number;
            remaining_total: number;
            remaining_percent: number;
            unpaid_count: number;
            sparkline_contracts: ReportSparkPoint[];
        };
        equipment: {
            total_rentals: number;
            total_estimate: number;
            remaining_total: number;
            paid_in_period: number;
            sparkline_rentals: ReportSparkPoint[];
        };
    };
    slices: {
        purchases: Array<{
            ref_no: string;
            date: string;
            invoice_number?: string;
            supplier_name: string;
            subtotal?: number;
            discount_amount?: number;
            tax_amount?: number;
            total_amount: number;
            paid_amount?: number;
            remaining_amount?: number;
            account_name?: string;
            payment_type: string;
            status_label?: string;
        }>;
        attendance: Array<{
            worker_code: string;
            worker_name: string;
            role_label?: string;
            h: number;
            s: number;
            i: number;
            a: number;
            total_days?: number;
            overtime_hours: number;
            total_wage: number;
        }>;
        attendance_daily?: Array<{
            id: number;
            date: string;
            worker_name: string;
            role_label: string;
            status: string;
            status_label: string;
            clock_in: string;
            clock_out: string;
            overtime_hours: number;
            overtime_wage: number;
            total_wage: number;
        }>;
        payrolls: Array<{
            ref_no: string;
            date: string;
            period: string;
            gross_total: number;
            kasbon_deduction_total: number;
            net_paid_total: number;
        }>;
        payroll_items?: Array<{
            id: number;
            period_end: string;
            period_end_formatted: string;
            worker_name: string;
            role_label: string;
            ptkp_status: string;
            cycle_label: string;
            gross_wage: number;
            kasbon_deduction: number;
            net_wage: number;
            status_label: string;
            payment_date_formatted: string;
        }>;
        payments: Array<{
            ref_no: string;
            date: string;
            client_name?: string;
            category_label?: string;
            term_name: string;
            account_name: string;
            reference_number?: string;
            amount: number;
        }>;
        subcontracts: Array<{
            ref_no: string;
            vendor_name: string;
            scope_title: string;
            start_date?: string;
            end_date?: string;
            status: string;
            status_label?: string;
            progress_percent: number;
            contract_value: number;
            paid_amount: number;
            paid_in_period?: number;
            remaining_amount: number;
            retention_percent?: number;
            retention_amount?: number;
            terms_paid_count?: number;
            terms_total_count?: number;
        }>;
        equipments: Array<{
            ref_no: string;
            equipment_name: string;
            vendor_name: string;
            quantity?: number;
            unit_rate?: number;
            rental_unit_label?: string;
            start_date?: string;
            end_date?: string;
            period: string;
            status: string;
            status_label?: string;
            total_cost: number;
            paid_in_period?: number;
            remaining_amount?: number;
        }>;
    };
}
