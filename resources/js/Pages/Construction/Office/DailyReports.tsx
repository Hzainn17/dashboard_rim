import * as React from 'react';
import { Head, router } from '@inertiajs/react';
import {
    DailyReportProjectOption,
    ProjectDailyReportsTab,
} from '@/Components/construction/ProjectDailyReportsTab';
import { DailyReportRow, WorkerAttendanceRow } from '@/Components/construction/types';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { PageProps } from '@/types';

interface PurchaseSummaryInput {
    project_id?: number;
    purchase_date?: string;
    total_amount: number;
    supplier_name: string;
    items: Array<{ material_name: string; quantity: number; unit: string; total_price: number }>;
}

interface Props extends PageProps {
    todayIso: string;
    summary: {
        total: number;
        final_count: number;
        draft_count: number;
        projects_count: number;
    };
    projects: DailyReportProjectOption[];
    reports: DailyReportRow[];
    workerAttendances: WorkerAttendanceRow[];
    purchases: PurchaseSummaryInput[];
}

export default function OfficeDailyReports({
    auth,
    todayIso,
    projects,
    reports,
    workerAttendances,
    purchases,
}: Props) {
    return (
        <ConstructionShell activeNav="office">
            <Head title="Laporan Harian — Perusahaan / Kantor" />

            <ProjectDailyReportsTab
                projects={projects}
                dailyReports={reports}
                workerAttendances={workerAttendances}
                purchases={purchases}
                todayIso={todayIso}
                currentUserName={auth.user.name}
                subtitle="Catatan pekerjaan, cuaca, progress, foto, dan kendala dari seluruh proyek."
                backLabel="Kembali ke Perusahaan / Kantor"
                onBackToHub={() => router.visit(route('construction.office.index'))}
            />
        </ConstructionShell>
    );
}
