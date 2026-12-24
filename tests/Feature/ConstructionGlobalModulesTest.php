<?php

namespace Tests\Feature;

use App\Models\ConstructionAccount;
use App\Models\ConstructionDebt;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAdvance;
use App\Models\Employee;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ConstructionGlobalModulesTest extends TestCase
{
    use RefreshDatabase;

    private function seedSampleData(User $admin): array
    {
        $project = Project::factory()->create([
            'name' => 'Villa Dago Atas',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 500000000,
            'retention_percent' => 5,
            'owner_id' => $admin->id,
        ]);

        $account = ConstructionAccount::query()->create([
            'code' => 'BCA-01',
            'name' => 'BCA Operasional',
            'account_type' => 'bank',
            'bank_name' => 'BCA',
            'opening_balance' => 150000000,
            'is_active' => true,
        ]);

        ConstructionDebt::query()->create([
            'ref_no' => 'HUT-202612-001',
            'project_id' => $project->id,
            'direction' => 'payable',
            'category' => 'supplier',
            'counterparty_name' => 'TB Maju Jaya',
            'transaction_date' => now()->subDays(10)->format('Y-m-d'),
            'due_date' => now()->subDays(2)->format('Y-m-d'),
            'total_amount' => 12500000,
            'paid_amount' => 0,
            'created_by' => $admin->id,
        ]);

        ConstructionPurchase::query()->create([
            'ref_no' => 'PRC-202612-001',
            'project_id' => $project->id,
            'supplier_name' => 'TB Maju Jaya',
            'account_id' => $account->id,
            'purchase_date' => now()->format('Y-m-d'),
            'payment_type' => 'credit',
            'subtotal' => 12500000,
            'discount_amount' => 0,
            'total_amount' => 12500000,
            'created_by' => $admin->id,
        ]);

        $worker = ConstructionWorker::query()->create([
            'code' => 'WRK-001',
            'name' => 'Kang Ujang',
            'role_type' => 'mandor',
            'daily_rate' => 200000,
            'is_active' => true,
        ]);

        ConstructionWorkerAdvance::query()->create([
            'ref_no' => 'KSB-202612-001',
            'project_id' => $project->id,
            'worker_id' => $worker->id,
            'account_id' => $account->id,
            'advance_date' => now()->format('Y-m-d'),
            'amount' => 1000000,
            'repaid_amount' => 250000,
            'created_by' => $admin->id,
        ]);

        return compact('project', 'account', 'worker');
    }

    public function test_admin_can_access_office_hub_reports_and_ai_pages(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $this->seedSampleData($admin);

        $this->actingAs($admin)
            ->get(route('construction.office.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Index')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.client-payments'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/ClientPayments')
                ->where('summary.total_contract_value', 500000000)
            );

        $this->actingAs($admin)
            ->get(route('construction.office.equipment'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Equipment')
                ->has('equipments')
                ->has('rentals')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.materials'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Materials')
                ->where('summary.project_spend_total', 12500000)
            );

        $this->actingAs($admin)
            ->get(route('construction.office.daily-reports'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/DailyReports')
                ->has('reports')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.attendance'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Attendance')
                ->has('rows')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.workforce'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Workforce')
                ->where('summary.open_advances_total', 750000)
                ->where('summary.active_field_workers_count', 1)
            );

        $this->actingAs($admin)
            ->get(route('construction.finance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Finance/Index')
                ->where('summary.bank_cash', 150000000)
                ->where('summary.pending_receivables', 500000000)
                ->where('summary.unpaid_payables', 12500000)
                ->where('summary.net_cash_position', 137500000)
                ->has('summary.cashflow_sparkline', 6)
            );

        $this->actingAs($admin)
            ->get(route('construction.reports.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Reports/Index')
                ->where('receivablesAndPayables.payableAging.total_unpaid', 12500000)
                ->has('pnlProjects', 1)
                ->where('pnlProjects.0.name', 'Villa Dago Atas')
            );

        $this->actingAs($admin)
            ->get(route('construction.ai.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Ai/Index')
                ->where('quickStats.total_cash', 150000000)
                ->where('quickStats.unpaid_payables', 12500000)
                ->where('quickStats.open_advances', 750000)
                ->has('suggestedPrompts', 8)
            );
    }

    public function test_ai_query_endpoint_returns_live_structured_answers_for_intents(): void
    {
        $admin = User::factory()->admin()->create();
        $this->seedSampleData($admin);

        $this->actingAs($admin)
            ->postJson(route('construction.ai.query'), ['query' => 'Cek hutang jatuh tempo'])
            ->assertOk()
            ->assertJsonPath('intent', 'debts')
            ->assertJsonCount(1, 'rows')
            ->assertJsonPath('rows.0.title', 'TB Maju Jaya');

        $this->actingAs($admin)
            ->postJson(route('construction.ai.query'), ['query' => 'Ringkasan saldo kas & bank'])
            ->assertOk()
            ->assertJsonPath('intent', 'cash')
            ->assertJsonCount(1, 'rows');

        $this->actingAs($admin)
            ->postJson(route('construction.ai.query'), ['query' => 'Proyek dengan margin terendah'])
            ->assertOk()
            ->assertJsonPath('intent', 'margin')
            ->assertJsonCount(1, 'rows');

        $this->actingAs($admin)
            ->postJson(route('construction.ai.query'), ['query' => 'apa kabar hari ini'])
            ->assertOk()
            ->assertJsonPath('intent', 'summary');
    }

    public function test_company_reports_csv_export_streams_valid_csv(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $this->seedSampleData($admin);

        $pnlResponse = $this->actingAs($admin)
            ->get(route('construction.reports.csv', ['type' => 'pnl_projects']));

        $pnlResponse->assertOk();
        $this->assertStringContainsString('text/csv', (string) $pnlResponse->headers->get('content-type'));
        $pnlCsv = $pnlResponse->streamedContent();
        $this->assertStringContainsString('Villa Dago Atas', $pnlCsv);

        $agingResponse = $this->actingAs($admin)
            ->get(route('construction.reports.csv', ['type' => 'aging_payables']));

        $agingResponse->assertOk();
        $agingCsv = $agingResponse->streamedContent();
        $this->assertStringContainsString('TB Maju Jaya', $agingCsv);
    }

    public function test_non_admin_field_worker_is_forbidden_from_global_construction_modules(): void
    {
        $fieldWorker = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $fieldWorker->id,
            'work_type' => 'lapangan',
        ]);

        $this->actingAs($fieldWorker)->get(route('construction.office.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.office.client-payments'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.office.equipment'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.office.materials'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.office.daily-reports'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.office.attendance'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.office.workforce'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.reports.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.reports.csv'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.ai.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->postJson(route('construction.ai.query'), ['query' => 'saldo kas'])->assertForbidden();
    }
}
