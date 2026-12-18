<?php

namespace Tests\Feature;

use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDebt;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSupplier;
use App\Models\Employee;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConstructionPhase1Test extends TestCase
{
    use RefreshDatabase;

    public function test_full_phase1_single_entry_propagation_margin_ring_fencing_and_kwitansi_pdf(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $finance = app(ConstructionFinanceService::class);

        // 1. Seed starter Master Data & create Bank + Petty Cash with opening balance
        $this->actingAs($admin)
            ->post(route('construction.master-data.seed'))
            ->assertRedirect();

        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $pettyCash = ConstructionAccount::query()->where('account_type', 'petty_cash')->firstOrFail();
        $bank->update(['opening_balance' => 100000000]); // Rp 100M company opening balance (CMPNY)

        $supplier = ConstructionSupplier::query()->firstOrFail();
        $semen = ConstructionMaterial::query()->where('name', 'like', '%Semen%')->firstOrFail();

        // 2. Create Construction Project (Contract Rp 200M, Retention 5%, 2 Terms)
        $this->actingAs($admin)
            ->post(route('construction.projects.store'), [
                'name' => 'Pembangunan Rumah Tropis Dago',
                'client_name' => 'Pak Hendra',
                'client_phone' => '081234567890',
                'location' => 'Bandung, Dago',
                'construction_type' => 'Bangunan Baru',
                'owner_id' => $admin->id,
                'start_date' => '2026-12-01',
                'due_date' => '2027-04-01',
                'estimated_budget' => 200000000,
                'retention_percent' => 5,
                'terms' => [
                    ['name' => 'Down Payment (30%)', 'percentage' => 30, 'amount' => 60000000, 'target_date' => '2026-12-05'],
                    ['name' => 'Termin I (35%)', 'percentage' => 35, 'amount' => 70000000, 'target_date' => '2027-01-15'],
                ],
            ])
            ->assertRedirect();

        $project = Project::query()->where('name', 'Pembangunan Rumah Tropis Dago')->firstOrFail();
        $this->assertSame('PRJ-001', $project->project_code);
        $this->assertSame(2, $project->constructionClientTerms()->count());

        $dpTerm = ConstructionClientTerm::query()
            ->where('project_id', $project->id)
            ->where('name', 'Down Payment (30%)')
            ->firstOrFail();

        // 3. Record Partial Client Payment (Rp 40M out of 60M DP) -> term becomes 'partial'
        $this->actingAs($admin)
            ->post(route('construction.projects.payments.store', $project), [
                'term_id' => $dpTerm->id,
                'account_id' => $bank->id,
                'payment_date' => '2026-12-06',
                'amount' => 40000000,
                'notes' => 'Cicilan 1 DP',
            ])
            ->assertRedirect();

        $dpTerm->refresh();
        $this->assertSame('partial', $dpTerm->computedStatus());
        $this->assertSame(20000000, $dpTerm->remainingAmount());

        // Second installment Rp 20M -> DP becomes 'paid'
        $this->actingAs($admin)
            ->post(route('construction.projects.payments.store', $project), [
                'term_id' => $dpTerm->id,
                'account_id' => $bank->id,
                'payment_date' => '2026-12-08',
                'amount' => 20000000,
                'notes' => 'Pelunasan DP',
            ])
            ->assertRedirect();

        $dpTerm->refresh();
        $this->assertSame('paid', $dpTerm->computedStatus());

        // Download official Kwitansi PDF
        $payment = ConstructionClientPayment::query()->where('project_id', $project->id)->firstOrFail();
        $pdf = $this->actingAs($admin)->get(route('construction.projects.payments.receipt', [$project, $payment]));
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());

        // 4. Cash Purchase: 100 sak Semen @ 70,000 = Rp 7,000,000
        $this->actingAs($admin)
            ->post(route('construction.purchases.store'), [
                'project_id' => $project->id,
                'supplier_id' => $supplier->id,
                'supplier_name' => $supplier->name,
                'account_id' => $bank->id,
                'purchase_date' => '2026-12-10',
                'payment_type' => 'cash',
                'items' => [
                    [
                        'material_id' => $semen->id,
                        'material_name' => $semen->name,
                        'category' => 'Struktur',
                        'quantity' => 100,
                        'unit' => 'Sak',
                        'unit_price' => 70000,
                    ],
                ],
            ])
            ->assertRedirect();

        // 5. Credit Purchase: 50 sak Semen @ 80,000 = Rp 4,000,000 -> auto-creates Supplier Debt
        $this->actingAs($admin)
            ->post(route('construction.purchases.store'), [
                'project_id' => $project->id,
                'supplier_id' => $supplier->id,
                'supplier_name' => $supplier->name,
                'purchase_date' => '2026-12-11',
                'payment_type' => 'credit',
                'due_date' => '2026-12-25',
                'items' => [
                    [
                        'material_id' => $semen->id,
                        'material_name' => $semen->name,
                        'category' => 'Struktur',
                        'quantity' => 50,
                        'unit' => 'Sak',
                        'unit_price' => 80000,
                    ],
                ],
            ])
            ->assertRedirect();

        // Verify Est. Margin BEFORE paying supplier debt:
        // Contract (200M) - Cash Expenses (7M) - Unpaid Debt (4M) = 189M!
        $metricsBefore = $finance->computeProjectMetrics($project);
        $this->assertSame(60000000, $metricsBefore['client_paid']);
        $this->assertSame(7000000, $metricsBefore['total_expenses']);
        $this->assertSame(4000000, $metricsBefore['unpaid_payables']);
        $this->assertSame(189000000, $metricsBefore['est_margin']);

        // Pay partial supplier debt (Rp 1,500,000) -> Est. Margin MUST remain invariant at 189M (zero double counting!)
        $debt = ConstructionDebt::query()->where('project_id', $project->id)->firstOrFail();
        $this->actingAs($admin)
            ->post(route('construction.debts.pay', $debt), [
                'account_id' => $bank->id,
                'payment_date' => '2026-12-12',
                'amount' => 1500000,
                'notes' => 'Cicilan 1 TB',
            ])
            ->assertRedirect();

        $metricsAfter = $finance->computeProjectMetrics($project);
        $this->assertSame(8500000, $metricsAfter['total_expenses']);
        $this->assertSame(2500000, $metricsAfter['unpaid_payables']);
        $this->assertSame(189000000, $metricsAfter['est_margin']);

        // Verify Auto-Aggregated Material Proyek: 100@70k + 50@80k = 150 sak, total 11M, weighted avg = 73,333
        $inv = $finance->computeProjectMaterialInventory($project);
        $this->assertSame(11000000, $inv['total_spend']);
        $this->assertCount(1, $inv['items']);
        $this->assertEquals(150.0, $inv['items'][0]['total_quantity']);
        $this->assertSame(73333, $inv['items'][0]['avg_unit_price']);

        // 6. Verify Virtual Cash Ring-Fencing inside Bank account:
        // Bank physical = 100M (CMPNY) + 60M (PRJ DP) - 7M (PRJ cash purchase) - 1.5M (PRJ debt pay) = 151.5M
        // CMPNY virtual = 100M, PRJ-001 virtual = 51.5M
        $balances = $finance->computeAccountBalances();
        $this->assertSame(151500000, $balances['bank_cash']);
        $this->assertSame(100000000, $balances['company_virtual_balance']);
        $this->assertSame(51500000, $balances['project_virtual_balances'][$project->id]);

        // 7. Top-Up Kas Lapangan Rp 5M from Bank to Petty Cash for this project
        $this->actingAs($admin)
            ->post(route('construction.transactions.store'), [
                'type' => 'transfer',
                'account_id' => $bank->id,
                'target_account_id' => $pettyCash->id,
                'project_id' => $project->id,
                'target_project_id' => $project->id,
                'transaction_date' => '2026-12-13',
                'category' => 'alokasi_dana',
                'amount' => 5000000,
                'description' => 'Top-up kas lapangan minggu 1',
            ])
            ->assertRedirect();

        $balancesAfterTransfer = $finance->computeAccountBalances();
        $this->assertSame(146500000, $balancesAfterTransfer['bank_cash']);
        $this->assertSame(5000000, $balancesAfterTransfer['petty_cash']);
        $this->assertSame(151500000, $balancesAfterTransfer['total_cash']);
        $this->assertSame(51500000, $balancesAfterTransfer['project_virtual_balances'][$project->id]);

        // 8. Bulk Input Nota (2 receipts: 1 cash from Petty Cash + 1 credit)
        $this->actingAs($admin)
            ->post(route('construction.purchases.bulk'), [
                'rows' => [
                    [
                        'project_id' => $project->id,
                        'purchase_date' => '2026-12-14',
                        'supplier_name' => 'Toko Paku',
                        'material_name' => 'Paku & Kawat Bendrat',
                        'total_amount' => 500000,
                        'payment_type' => 'cash',
                        'account_id' => $pettyCash->id,
                    ],
                    [
                        'project_id' => $project->id,
                        'purchase_date' => '2026-12-14',
                        'supplier_name' => 'TB Besi Jaya',
                        'material_name' => 'Besi 10mm 20 batang',
                        'total_amount' => 1560000,
                        'payment_type' => 'credit',
                        'due_date' => '2026-12-30',
                    ],
                ],
            ])
            ->assertRedirect();

        $this->assertSame(4, ConstructionPurchase::query()->where('project_id', $project->id)->count());

        // 9. Verify all Phase 1 Inertia pages render cleanly
        $this->actingAs($admin)->get(route('construction.index'))->assertOk();
        $this->actingAs($admin)->get(route('construction.projects.index'))->assertOk();
        $this->actingAs($admin)->get(route('construction.projects.show', $project))->assertOk();
        $this->actingAs($admin)->get(route('construction.purchases.index'))->assertOk();
        $this->actingAs($admin)->get(route('construction.finance.index'))->assertOk();
        $this->actingAs($admin)->get(route('construction.debts.index'))->assertOk();
        $this->actingAs($admin)->get(route('construction.master-data.index'))->assertOk();
    }

    public function test_field_worker_is_forbidden_from_construction_workspace_routes(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $fieldWorker = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $fieldWorker->id,
            'work_type' => 'lapangan',
        ]);

        $assigned = Project::factory()->create([
            'name' => 'Proyek Ditugaskan',
            'project_type' => 'pembangunan',
            'owner_id' => $admin->id,
        ]);
        $assigned->members()->attach($fieldWorker->id, ['role_in_project' => 'Mandor']);

        // Forbidden: all RIM Konstruksi routes are strictly Super Admin & Admin only
        $this->actingAs($fieldWorker)->get(route('construction.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.projects.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.projects.show', $assigned))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.purchases.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.finance.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.debts.index'))->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.master-data.index'))->assertForbidden();

        // Meanwhile Tim Lapangan still has full access to Proyek Lapangan in RIM Studio
        $this->actingAs($fieldWorker)->get(route('projects.field'))->assertOk();
        $this->actingAs($fieldWorker)->get(route('projects.field.show', $assigned))->assertOk();
    }
}
