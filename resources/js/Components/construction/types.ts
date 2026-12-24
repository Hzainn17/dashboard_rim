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
    };
}

export interface DailyReportRow {
    id: number;
    ref_no: string;
    report_date: string;
    report_date_formatted: string;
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
