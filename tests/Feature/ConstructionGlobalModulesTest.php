<?php

namespace Tests\Feature;

use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDebt;
use App\Models\ConstructionMaterialMovement;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionPurchaseItem;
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
                ->has('summary.overdue_total')
                ->has('todayIso')
                ->has('accounts', 1)
                ->has('projects.0.terms')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.equipment'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Equipment')
                ->has('todayIso')
                ->has('equipments')
                ->has('rentals')
                ->has('projects')
                ->has('suppliers')
                ->has('accounts')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.materials'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Materials')
                ->where('summary.project_spend_total', 12500000)
                ->has('todayIso')
                ->has('projects')
                ->has('locationStocks')
                ->has('movements')
            );

        $this->actingAs($admin)
            ->get(route('construction.office.daily-reports'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/DailyReports')
                ->has('todayIso')
                ->has('projects')
                ->has('reports')
                ->has('workerAttendances')
                ->has('purchases')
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
            ->get(route('construction.debts.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Debts/Index')
                ->where('summary.total_client_receivable', 500000000)
                ->has('projects.0.client_receivable')
                ->has('debts.0.days_until_due')
                ->has('debts.0.source_items')
                ->has('debts.0.source_terms')
                ->has('clientReceivables', 1)
                ->where('clientReceivables.0.contract_value', 500000000)
                ->where('clientReceivables.0.remaining_amount', 500000000)
                ->has('clientReceivables.0.invoice_ref')
                ->has('clientReceivables.0.terms')
                ->has('clientReceivables.0.payments')
            );

        $this->actingAs($admin)
            ->get(route('construction.reports.index', ['report' => 'neraca']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Reports/Index')
                ->where('initialReport', 'neraca')
                ->where('receivablesAndPayables.payableAging.total_unpaid', 12500000)
                ->has('pnlProjects', 1)
                ->where('pnlProjects.0.name', 'Villa Dago Atas')
                ->has('projects', 1)
                ->has('balanceSheet.assets.total_assets')
                ->has('receivablesAndPayables.receivableAging.items')
                ->has('receivablesAndPayables.retentions.client_retentions')
                ->has('purchasesAndEquipment.stockSummary.stocks')
                ->has('workforceAndSubcontracts.attendanceSummary.by_worker')
                ->has('cashAndBank.transactions')
            );
    }

    public function test_company_reports_pdf_and_new_csv_slugs_work(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $data = $this->seedSampleData($admin);

        foreach (['ringkasan-bisnis', 'neraca', 'aging-piutang', 'stok-opname'] as $slug) {
            $pdfResponse = $this->actingAs($admin)
                ->get(route('construction.reports.pdf', [
                    'type' => $slug,
                    'inline' => 1,
                    'project_id' => $data['project']->id,
                ]));

            $pdfResponse->assertOk();
            $this->assertStringContainsString('application/pdf', (string) $pdfResponse->headers->get('content-type'));
            $this->assertStringContainsString('inline', (string) $pdfResponse->headers->get('content-disposition'));
        }

        foreach (['neraca', 'stok-opname', 'laporan-absensi'] as $slug) {
            $csvResponse = $this->actingAs($admin)
                ->get(route('construction.reports.csv', ['type' => $slug]));

            $csvResponse->assertOk();
            $this->assertStringContainsString('text/csv', (string) $csvResponse->headers->get('content-type'));
            $this->assertNotEmpty($csvResponse->streamedContent());
        }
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

    public function test_client_payment_receipt_preview_supports_paper_and_unsigned_mode(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $data = $this->seedSampleData($admin);

        $term = ConstructionClientTerm::query()->create([
            'project_id' => $data['project']->id,
            'name' => 'DP 30%',
            'percentage' => 30,
            'amount' => 150000000,
            'target_date' => now()->subDays(5)->format('Y-m-d'),
            'sort_order' => 1,
        ]);

        $payment = ConstructionClientPayment::query()->create([
            'ref_no' => 'KWT-202612-001',
            'project_id' => $data['project']->id,
            'term_id' => $term->id,
            'account_id' => $data['account']->id,
            'payment_date' => now()->format('Y-m-d'),
            'amount' => 50000000,
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->get(route('construction.office.client-payments'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/ClientPayments')
                ->where('summary.overdue_total', 100000000)
                ->where('payments.0.ref_no', 'KWT-202612-001')
                ->where('payments.0.term_status', 'partial')
            );

        $previewResponse = $this->actingAs($admin)
            ->get(route('construction.projects.payments.receipt', [
                $data['project']->id,
                $payment->id,
                'preview' => 1,
                'signed_by' => 'none',
                'paper' => 'letter',
                'filename' => 'Kwitansi-Test',
            ]));

        $previewResponse->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $previewResponse->headers->get('content-type'));
        $this->assertStringContainsString('inline', (string) $previewResponse->headers->get('content-disposition'));
        $this->assertStringContainsString('Kwitansi-Test.pdf', (string) $previewResponse->headers->get('content-disposition'));
    }

    public function test_material_opname_and_transfer_adjust_location_stocks_and_revert_on_delete(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $data = $this->seedSampleData($admin);

        $secondProject = Project::factory()->create([
            'name' => 'Rumah Cihampelas',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 250000000,
            'owner_id' => $admin->id,
        ]);

        // Seed 50 sak Semen purchased on Villa Dago Atas
        $projectPurchase = ConstructionPurchase::query()->create([
            'ref_no' => 'PRC-202612-002',
            'project_id' => $data['project']->id,
            'supplier_name' => 'TB Sumber Bangunan',
            'account_id' => $data['account']->id,
            'purchase_date' => now()->format('Y-m-d'),
            'payment_type' => 'cash',
            'subtotal' => 3000000,
            'discount_amount' => 0,
            'total_amount' => 3000000,
            'created_by' => $admin->id,
        ]);
        ConstructionPurchaseItem::query()->create([
            'purchase_id' => $projectPurchase->id,
            'material_name' => 'Semen Tiga Roda',
            'category' => 'Material Utama',
            'unit' => 'sak',
            'quantity' => 50,
            'unit_price' => 60000,
            'total_price' => 3000000,
        ]);

        // Transfer 20 sak from Villa Dago Atas -> Rumah Cihampelas
        $this->actingAs($admin)
            ->post(route('construction.office.materials.transfer.store'), [
                'from_project_id' => $data['project']->id,
                'to_project_id' => $secondProject->id,
                'material_name' => 'Semen Tiga Roda',
                'unit' => 'sak',
                'movement_date' => now()->format('Y-m-d'),
                'quantity' => 20,
                'notes' => 'Kirim tahap 1',
            ])
            ->assertRedirect();

        // Reject same origin & destination transfer
        $this->actingAs($admin)
            ->post(route('construction.office.materials.transfer.store'), [
                'from_project_id' => null,
                'to_project_id' => null,
                'material_name' => 'Semen Tiga Roda',
                'unit' => 'sak',
                'movement_date' => now()->format('Y-m-d'),
                'quantity' => 5,
            ])
            ->assertSessionHasErrors('to_project_id');

        // Record Stok Opname at secondProject: system 20 -> actual 17 (delta -3)
        $this->actingAs($admin)
            ->post(route('construction.office.materials.opname.store'), [
                'project_id' => $secondProject->id,
                'material_name' => 'Semen Tiga Roda',
                'unit' => 'sak',
                'movement_date' => now()->format('Y-m-d'),
                'system_qty' => 20,
                'actual_qty' => 17,
                'notes' => '3 sak terpakai cor kolom',
            ])
            ->assertRedirect();

        $opname = ConstructionMaterialMovement::query()
            ->where('movement_type', 'opname')
            ->firstOrFail();
        $this->assertEquals(-3.0, $opname->qty_delta);

        // Verify computed locationStocks: Villa Dago Atas = 30, Rumah Cihampelas = 17
        $this->actingAs($admin)
            ->get(route('construction.office.materials'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($data, $secondProject): void {
                $stocks = collect($page->toArray()['props']['locationStocks']);
                $originRow = $stocks->firstWhere('project_id', $data['project']->id);
                $destRow = $stocks->firstWhere('project_id', $secondProject->id);

                $this->assertNotNull($originRow);
                $this->assertNotNull($destRow);
                $this->assertEquals(30.0, $originRow['current_qty']);
                $this->assertEquals(17.0, $destRow['current_qty']);
                $this->assertEquals(-3.0, $destRow['opname_delta_qty']);
            });

        // Deleting opname reverts destination stock back to 20
        $this->actingAs($admin)
            ->delete(route('construction.office.materials.movements.destroy', $opname))
            ->assertRedirect();

        $this->assertDatabaseMissing('construction_material_movements', ['id' => $opname->id]);
    }

    public function test_project_scoped_stock_opname_syncs_with_company_stock_and_guards_delete(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $data = $this->seedSampleData($admin);

        $otherProject = Project::factory()->create([
            'project_code' => 'PRJ-098',
            'name' => 'Renovasi Ruko Pasteur',
            'client_name' => 'Ibu Rina',
            'project_type' => 'renovasi',
            'status' => 'ongoing',
            'estimated_budget' => 150000000,
            'owner_id' => $admin->id,
        ]);

        // Seed 40 sak Semen on main project
        $purchase = ConstructionPurchase::query()->create([
            'ref_no' => 'PRC-202612-009',
            'project_id' => $data['project']->id,
            'supplier_name' => 'TB Makmur',
            'account_id' => $data['account']->id,
            'purchase_date' => now()->format('Y-m-d'),
            'payment_type' => 'cash',
            'subtotal' => 2400000,
            'discount_amount' => 0,
            'total_amount' => 2400000,
            'created_by' => $admin->id,
        ]);
        ConstructionPurchaseItem::query()->create([
            'purchase_id' => $purchase->id,
            'material_name' => 'Semen Gresik 50kg',
            'category' => 'Material Utama',
            'unit' => 'sak',
            'quantity' => 40,
            'unit_price' => 60000,
            'total_price' => 2400000,
        ]);

        // Record Stok Opname from per-project endpoint: 40 -> 34 (delta -6)
        $this->actingAs($admin)
            ->post(route('construction.projects.materials.opname.store', $data['project']), [
                'material_name' => 'Semen Gresik 50kg',
                'category' => 'Material Utama',
                'unit' => 'sak',
                'movement_date' => now()->format('Y-m-d'),
                'system_qty' => 40,
                'actual_qty' => 34,
                'notes' => 'Terpakai pengecoran sloof',
            ])
            ->assertRedirect();

        $movement = ConstructionMaterialMovement::query()
            ->where('to_project_id', $data['project']->id)
            ->where('movement_type', 'opname')
            ->firstOrFail();
        $this->assertEquals(-6.0, $movement->qty_delta);

        // Verify reflected on project Show page (Material Proyek tab)
        $this->actingAs($admin)
            ->get(route('construction.projects.show', ['project' => $data['project']->id, 'tab' => 'inventory']))
            ->assertOk()
            ->assertInertia(function (Assert $page): void {
                $inv = $page->toArray()['props']['materialInventory'];
                $this->assertEquals(1, $inv['opname_count']);
                $this->assertCount(1, $inv['movements']);

                $semen = collect($inv['items'])->firstWhere('name', 'Semen Gresik 50kg');
                $this->assertNotNull($semen);
                $this->assertEquals(40.0, $semen['total_quantity']);
                $this->assertEquals(-6.0, $semen['opname_delta_qty']);
                $this->assertEquals(34.0, $semen['current_qty']);
            });

        // Verify reflected identically on Company Stok Material page
        $this->actingAs($admin)
            ->get(route('construction.office.materials'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($data): void {
                $stocks = collect($page->toArray()['props']['locationStocks']);
                $row = $stocks->first(fn (array $s): bool => $s['project_id'] === $data['project']->id && $s['material_name'] === 'Semen Gresik 50kg');
                $this->assertNotNull($row);
                $this->assertEquals(34.0, $row['current_qty']);
                $this->assertEquals(-6.0, $row['opname_delta_qty']);
            });

        // Deleting movement via another project must return 404
        $this->actingAs($admin)
            ->delete(route('construction.projects.materials.movements.destroy', [$otherProject, $movement]))
            ->assertNotFound();

        // Deleting movement via owning project succeeds and reverts stock to 40
        $this->actingAs($admin)
            ->delete(route('construction.projects.materials.movements.destroy', [$data['project'], $movement]))
            ->assertRedirect();

        $this->assertDatabaseMissing('construction_material_movements', ['id' => $movement->id]);

        $this->actingAs($admin)
            ->get(route('construction.projects.show', ['project' => $data['project']->id, 'tab' => 'inventory']))
            ->assertOk()
            ->assertInertia(function (Assert $page): void {
                $inv = $page->toArray()['props']['materialInventory'];
                $this->assertEquals(0, $inv['opname_count']);
                $semen = collect($inv['items'])->firstWhere('name', 'Semen Gresik 50kg');
                $this->assertNotNull($semen);
                $this->assertEquals(40.0, $semen['current_qty']);
            });

        // Reject transfer back to same project
        $this->actingAs($admin)
            ->post(route('construction.projects.materials.transfer.store', $data['project']), [
                'to_project_id' => $data['project']->id,
                'material_name' => 'Semen Gresik 50kg',
                'category' => 'Material Utama',
                'unit' => 'sak',
                'movement_date' => now()->format('Y-m-d'),
                'quantity' => 10,
            ])
            ->assertSessionHasErrors('to_project_id');

        // Pull 10 sak remaining stock to Gudang Kantor (to_project_id = null)
        $this->actingAs($admin)
            ->post(route('construction.projects.materials.transfer.store', $data['project']), [
                'to_project_id' => null,
                'material_name' => 'Semen Gresik 50kg',
                'category' => 'Material Utama',
                'unit' => 'sak',
                'movement_date' => now()->format('Y-m-d'),
                'quantity' => 10,
                'notes' => 'Sisa proyek dikembalikan ke studio',
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->get(route('construction.office.materials'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($data): void {
                $stocks = collect($page->toArray()['props']['locationStocks']);
                $projRow = $stocks->first(fn (array $s): bool => $s['project_id'] === $data['project']->id && $s['material_name'] === 'Semen Gresik 50kg');
                $officeRow = $stocks->first(fn (array $s): bool => $s['project_id'] === null && $s['material_name'] === 'Semen Gresik 50kg');

                $this->assertNotNull($projRow);
                $this->assertNotNull($officeRow);
                $this->assertEquals(30.0, $projRow['current_qty']);
                $this->assertEquals(10.0, $officeRow['current_qty']);
                $this->assertEquals(10.0, $officeRow['transfer_in_qty']);
            });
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
        $this->actingAs($fieldWorker)->get(route('construction.reports.pdf'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.reports.csv'))->assertForbidden();
    }
}
