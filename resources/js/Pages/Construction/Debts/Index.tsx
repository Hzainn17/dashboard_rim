import * as React from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ClientReceivableDocument,
    DebtProjectOption,
    ProjectDebtRow,
    ProjectDebtsTab,
} from '@/Components/construction/ProjectDebtsTab';
import { ConstructionShell } from '@/Layouts/ConstructionShell';
import { PageProps } from '@/types';

interface Props extends PageProps {
    todayIso: string;
    summary: {
        total_payable: number;
        total_receivable: number;
        total_client_receivable: number;
        net: number;
        due_soon_count: number;
        by_category: {
            supplier: number;
            subkon: number;
            sewa_alat: number;
            pinjaman: number;
        };
    };
    debts: ProjectDebtRow[];
    clientReceivables: ClientReceivableDocument[];
    projects: DebtProjectOption[];
    suppliers: Array<{ id: number; code: string; name: string; category: string }>;
    accounts: Array<{ id: number; code: string; name: string; account_type: string }>;
}

export default function ConstructionDebtsIndex({
    todayIso,
    summary,
    debts,
    clientReceivables,
    projects,
    suppliers,
    accounts,
}: Props) {
    return (
        <ConstructionShell activeNav="debts">
            <Head title="Hutang & Piutang — RIM Konstruksi" />

            <ProjectDebtsTab
                projects={projects}
                clientReceivables={clientReceivables}
                todayIso={todayIso}
                clientReceivable={summary.total_client_receivable}
                debts={debts}
                suppliers={suppliers}
                accounts={accounts}
                subtitle="Hutang supplier, tagihan klien, dan kasbon seluruh proyek & kantor."
                backLabel="Kembali ke Perusahaan / Kantor"
                onBackToHub={() => router.visit(route('construction.office.index'))}
            />
        </ConstructionShell>
    );
}
