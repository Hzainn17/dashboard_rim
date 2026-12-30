<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\ConstructionAccount;
use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipment;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSubcontractPayment;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\Employee;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase3Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class ConstructionPhase3Test extends TestCase
{
    use RefreshDatabase;

    public function test_seed_defaults_and_master_equipment_crud(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->post(route('construction.master-data.seed'))
            ->assertRedirect();

        $this->assertSame(4, ConstructionEquipment::query()->count());
        $this->assertDatabaseHas('construction_equipments', ['code' => 'ALT-001', 'name' => 'Molen Beton 350L']);

        $this->actingAs($admin)
            ->post(route('construction.equipments.store'), [
                'name' => 'Genset 5000W',
                'category' => 'Mesin & Generator',
                'unit' => 'Unit',
                'specification' => '5kVA Silent',
                'ownership_type' => 'rental',
                'default_daily_rate' => 300000,
            ])
            ->assertRedirect();

        $eq = ConstructionEquipment::query()->where('code', 'ALT-005')->firstOrFail();
        $this->assertSame('Genset 5000W', $eq->name);

        $this->actingAs($admin)
            ->put(route('construction.equipments.update', $eq), [
                'name' => 'Genset Silent 5000W',
                'category' => 'Mesin & Generator',
                'unit' => 'Unit',
                'default_daily_rate' => 350000,
                'is_active' => true,
            ])
            ->assertRedirect();

        $this->assertSame(350000, $eq->fresh()->default_daily_rate);

        $this->actingAs($admin)
            ->delete(route('construction.equipments.destroy', $eq))
            ->assertRedirect();

        $this->assertDatabaseMissing('construction_equipments', ['id' => $eq->id]);
    }

    public function test_subcontract_progress_term_payment_and_reversal(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $finance = app(ConstructionFinanceService::class);

        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();
        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 100000000]);

        $project = Project::factory()->create([
            'project_code' => 'PRJ-040',
            'name' => 'Rumah 2 Lantai Cimahi',
            'project_type' => 'pembangunan',
            'estimated_budget' => 300000000,
            'owner_id' => $admin->id,
        ]);

        // Create SPK Rp 50M with 2 progress-conditioned terms
        $this->actingAs($admin)
            ->post(route('construction.projects.subcontracts.store', $project), [
                'vendor_name' => 'CV Baja Mandiri',
                'contract_type' => 'borongan',
                'scope_title' => 'Rangka Atap Baja Ringan',
                'contract_value' => 50000000,
                'retention_percent' => 5,
                'start_date' => '2026-12-01',
                'end_date' => '2026-12-30',
                'terms' => [
                    ['name' => 'DP 30%', 'percentage' => 30, 'amount' => 15000000, 'required_progress_percent' => 0],
                    ['name' => 'Pelunasan 70%', 'percentage' => 70, 'amount' => 35000000, 'required_progress_percent' => 100],
                ],
            ])
            ->assertRedirect();

        $spk = ConstructionSubcontract::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertSame(2, $spk->terms()->count());
        $dpTerm = $spk->terms()->where('name', 'DP 30%')->firstOrFail();

        // Creating an SPK auto-syncs a linked subcontract payable debt
        $syncedDebt = ConstructionDebt::query()
            ->where('source_type', 'subcontract')
            ->where('source_id', $spk->id)
            ->firstOrFail();
        $this->assertSame(50000000, $syncedDebt->total_amount);
        $this->assertSame(0, $syncedDebt->paid_amount);

        // Record progress 60%
        $this->actingAs($admin)
            ->post(route('construction.projects.subcontracts.progress.store', [$project, $spk]), [
                'progress_date' => '2026-12-10',
                'progress_percent' => 60,
                'notes' => 'Kuda-kuda terpasang',
            ])
            ->assertRedirect();

        $this->assertSame(60, $spk->fresh()->progress_percent);

        // Pay DP term -> posts 'subkon' expense
        $this->actingAs($admin)
            ->post(route('construction.projects.subcontracts.payments.store', [$project, $spk]), [
                'term_id' => $dpTerm->id,
                'account_id' => $bank->id,
                'payment_date' => '2026-12-11',
                'amount' => 15000000,
            ])
            ->assertRedirect();

        $payment = ConstructionSubcontractPayment::query()->where('subcontract_id', $spk->id)->firstOrFail();
        $this->assertSame(15000000, $finance->computeProjectMetrics($project)['expense_by_category']['subkon']);
        $this->assertSame(35000000, $spk->fresh()->remainingAmount());

        // Cannot delete SPK while payment exists
        $this->actingAs($admin)
            ->delete(route('construction.projects.subcontracts.destroy', [$project, $spk]))
            ->assertSessionHas('error');
        $this->assertDatabaseHas('construction_subcontracts', ['id' => $spk->id]);

        // Reverse payment -> restores balance & removes ledger expense
        $this->actingAs($admin)
            ->delete(route('construction.projects.subcontracts.payments.destroy', [$project, $spk, $payment]))
            ->assertRedirect();

        $this->assertSame(0, $finance->computeProjectMetrics($project)['expense_by_category']['subkon']);
        $this->assertSame(50000000, $spk->fresh()->remainingAmount());
    }

    public function test_equipment_rental_cash_credit_margin_invariant_and_reports_export(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $finance = app(ConstructionFinanceService::class);
        $phase3 = app(ConstructionPhase3Service::class);

        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();
        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 50000000]);
        $molen = ConstructionEquipment::query()->where('code', 'ALT-001')->firstOrFail();

        $project = Project::factory()->create([
            'project_code' => 'PRJ-050',
            'name' => 'Ruko Buah Batu',
            'project_type' => 'pembangunan',
            'estimated_budget' => 100000000,
            'owner_id' => $admin->id,
        ]);

        // Client payment income Rp 40M on 2026-12-05
        ConstructionTransaction::query()->create([
            'ref_no' => 'KWT-1226-0001',
            'account_id' => $bank->id,
            'project_id' => $project->id,
            'transaction_date' => '2026-12-05',
            'type' => 'income',
            'category' => 'pembayaran_klien',
            'amount' => 40000000,
            'description' => 'DP Klien',
        ]);

        // 1. Cash rental: 1 unit * 4 days * 250k = 1M
        $this->actingAs($admin)
            ->post(route('construction.projects.equipment.store', $project), [
                'equipment_id' => $molen->id,
                'equipment_name' => $molen->name,
                'vendor_name' => 'Rental Jaya',
                'account_id' => $bank->id,
                'rental_unit' => 'day',
                'quantity' => 1,
                'duration' => 4,
                'unit_rate' => 250000,
                'start_date' => '2026-12-08',
                'end_date' => '2026-12-12',
                'payment_type' => 'cash',
            ])
            ->assertRedirect();

        // 2. Credit rental: 10 sets * 1 month * 200k = 2M -> auto-debt
        $this->actingAs($admin)
            ->post(route('construction.projects.equipment.store', $project), [
                'equipment_name' => 'Scaffolding Set',
                'vendor_name' => 'Rental Perancah',
                'rental_unit' => 'month',
                'quantity' => 10,
                'duration' => 1,
                'unit_rate' => 200000,
                'start_date' => '2026-12-09',
                'end_date' => '2027-01-09',
                'payment_type' => 'credit',
                'due_date' => '2026-12-28',
            ])
            ->assertRedirect();

        $creditRental = ConstructionEquipmentRental::query()->where('payment_type', 'credit')->firstOrFail();
        $debt = ConstructionDebt::query()
            ->where('source_type', 'equipment_rental')
            ->where('source_id', $creditRental->id)
            ->firstOrFail();
        $this->assertSame(2000000, $debt->total_amount);

        // Est. Margin before paying debt: 100M - 1M cash - 2M debt = 97M
        $this->assertSame(97000000, $finance->computeProjectMetrics($project)['est_margin']);

        // Pay Rp 500k against equipment debt -> Est. Margin MUST stay 97M
        $this->actingAs($admin)
            ->post(route('construction.debts.pay', $debt), [
                'account_id' => $bank->id,
                'payment_date' => '2026-12-15',
                'amount' => 500000,
            ])
            ->assertRedirect();

        $this->assertSame(97000000, $finance->computeProjectMetrics($project)['est_margin']);

        // Mark credit rental returned
        $this->actingAs($admin)
            ->patch(route('construction.projects.equipment.return', [$project, $creditRental]), [
                'returned_at' => '2026-12-20',
                'notes' => 'Lengkap tanpa rusak',
            ])
            ->assertRedirect();
        $this->assertSame('returned', $creditRental->fresh()->status);

        // Verify comparative Project Report + PPh 4(2) Final (1.75% of 40M = 700,000)
        $report = $phase3->buildProjectReportData($project, '2026-12-01', '2026-12-31', 1.75);
        $this->assertSame(40000000, $report['current']['total_revenue']);
        $this->assertSame(1500000, $report['current']['sewa_alat']); // 1M cash + 500k debt payment
        $this->assertSame(700000, $report['current']['pph_final']);
        $this->assertSame(2200000, $report['current']['total_expenses']);
        $this->assertSame(37800000, $report['current']['net_profit']);
        $this->assertSame(1500000, $report['outstanding_liabilities']['total']);

        // Export PDF & CSV
        $pdf = $this->actingAs($admin)->get(route('construction.projects.reports.pdf', [
            'project' => $project->id,
            'section' => 'pnl',
            'from' => '2026-12-01',
            'to' => '2026-12-31',
            'pph_rate' => 1.75,
        ]));
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());

        $csv = $this->actingAs($admin)->get(route('construction.projects.reports.csv', [
            'project' => $project->id,
            'section' => 'pnl',
            'from' => '2026-12-01',
            'to' => '2026-12-31',
        ]));
        $csv->assertOk();
        $this->assertStringContainsString('text/csv', (string) $csv->headers->get('Content-Type'));
        $this->assertStringContainsString('PPh 4(2) Final', $csv->streamedContent());

        // Delete credit rental reverses debt & its payment transaction cleanly
        $this->actingAs($admin)
            ->delete(route('construction.projects.equipment.destroy', [$project, $creditRental]))
            ->assertRedirect();
        $this->assertDatabaseMissing('construction_debts', ['id' => $debt->id]);
        $this->assertSame(1000000, $finance->computeProjectMetrics($project)['expense_by_category']['sewa_alat']);

        // All Phase 3 Inertia tabs render cleanly
        foreach (['subcontractors', 'equipment', 'reports'] as $tab) {
            $this->actingAs($admin)->get(route('construction.projects.show', ['project' => $project->id, 'tab' => $tab]))->assertOk();
        }
    }

    public function test_authorization_and_cross_project_isolation_phase3(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $fieldWorker = User::factory()->create();
        Employee::factory()->create(['user_id' => $fieldWorker->id, 'work_type' => 'lapangan']);

        $projectA = Project::factory()->create(['project_type' => 'pembangunan', 'owner_id' => $admin->id]);
        $projectB = Project::factory()->create(['project_type' => 'pembangunan', 'owner_id' => $admin->id]);

        $spkA = ConstructionSubcontract::query()->create([
            'ref_no' => 'SPK-1226-0001',
            'project_id' => $projectA->id,
            'vendor_name' => 'Vendor A',
            'scope_title' => 'Atap',
            'contract_value' => 10000000,
            'start_date' => '2026-12-01',
        ]);
        $rentalA = ConstructionEquipmentRental::query()->create([
            'ref_no' => 'SWA-1226-0001',
            'project_id' => $projectA->id,
            'equipment_name' => 'Molen',
            'vendor_name' => 'Vendor A',
            'start_date' => '2026-12-01',
            'end_date' => '2026-12-05',
            'unit_rate' => 100000,
            'total_cost' => 400000,
        ]);

        // Field worker forbidden
        $this->actingAs($fieldWorker)->post(route('construction.equipments.store'), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.subcontracts.store', $projectA), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.equipment.store', $projectA), [])->assertForbidden();
        $this->actingAs($fieldWorker)->get(route('construction.projects.reports.pdf', $projectA))->assertForbidden();

        // Cross-project 404
        $this->actingAs($admin)->delete(route('construction.projects.subcontracts.destroy', [$projectB, $spkA]))->assertNotFound();
        $this->actingAs($admin)->delete(route('construction.projects.equipment.destroy', [$projectB, $rentalA]))->assertNotFound();
    }

    public function test_pnl_attributes_payroll_by_period_end_and_populates_all_section_kpis(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $phase3 = app(ConstructionPhase3Service::class);
        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();
        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();

        $project = Project::factory()->create([
            'project_code' => 'PRJ-099',
            'name' => 'Proyek Akrual Gaji',
            'project_type' => 'pembangunan',
            'estimated_budget' => 500_000_000,
            'owner_id' => $admin->id,
        ]);

        // Payroll for Nov 23-28, PAID in Dec 02 -> MUST count in November, NOT December
        ConstructionWagePayroll::query()->create([
            'ref_no' => 'PAY-1126-0001',
            'project_id' => $project->id,
            'period_start' => '2026-11-23',
            'period_end' => '2026-11-28',
            'payment_date' => '2026-12-02',
            'cycle_type' => 'weekly',
            'account_id' => $bank->id,
            'gross_total' => 4_830_000,
            'kasbon_deduction_total' => 0,
            'net_paid_total' => 4_830_000,
            'created_by' => $admin->id,
        ]);
        ConstructionTransaction::query()->create([
            'ref_no' => 'PAY-1126-0001',
            'account_id' => $bank->id,
            'project_id' => $project->id,
            'transaction_date' => '2026-12-02',
            'type' => 'expense',
            'category' => 'gaji_upah',
            'amount' => 4_830_000,
            'description' => 'Payroll Nov dibayar Des',
            'source_type' => 'wage_payroll',
        ]);

        // Payroll for Dec 01-05, PAID in Dec 07 -> counts in December
        ConstructionWagePayroll::query()->create([
            'ref_no' => 'PAY-1226-0001',
            'project_id' => $project->id,
            'period_start' => '2026-12-01',
            'period_end' => '2026-12-05',
            'payment_date' => '2026-12-07',
            'cycle_type' => 'weekly',
            'account_id' => $bank->id,
            'gross_total' => 13_785_000,
            'kasbon_deduction_total' => 0,
            'net_paid_total' => 13_785_000,
            'created_by' => $admin->id,
        ]);

        $decReport = $phase3->buildProjectReportData($project, '2026-12-01', '2026-12-31', 0.0);
        $this->assertSame(13_785_000, $decReport['current']['gaji_upah']);
        $this->assertSame(4_830_000, $decReport['previous']['gaji_upah']);
        $this->assertSame('2026-11-01', $decReport['prev_from']);
        $this->assertSame('2026-11-30', $decReport['prev_to']);

        // Confirm all 6 section_kpis keys exist
        foreach (['purchases', 'attendance', 'payroll', 'payments', 'subcontracts', 'equipment'] as $key) {
            $this->assertArrayHasKey($key, $decReport['section_kpis']);
        }
        $this->assertArrayHasKey('by_category', $decReport['outstanding_liabilities']);
        $this->assertArrayHasKey('attendance_daily', $decReport['slices']);
        $this->assertArrayHasKey('payroll_items', $decReport['slices']);
    }

    public function test_section_specific_report_pdf_csv_and_debt_loan_and_payment_delete(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $phase3 = app(ConstructionPhase3Service::class);
        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();
        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();

        $project = Project::factory()->create([
            'project_code' => 'PRJ-101',
            'name' => 'Proyek Export & Hutang',
            'project_type' => 'pembangunan',
            'estimated_budget' => 250_000_000,
            'owner_id' => $admin->id,
        ]);

        // 1. Verify tailored Blade PDF HTML per section
        $reportData = $phase3->buildProjectReportData($project, '2026-12-01', '2026-12-31', 0.0);
        $expectedHeadings = [
            'purchases' => 'Riwayat Pembelian Material',
            'attendance' => 'Rekapitulasi Absensi Per Pekerja',
            'payroll' => 'Riwayat Penggajian Pekerja',
            'payments' => 'Riwayat Pembayaran Klien',
            'subcontracts' => 'Daftar Kontrak Subkontraktor (SPK)',
            'equipment' => 'Daftar Sewa Alat Proyek',
        ];
        foreach ($expectedHeadings as $sec => $heading) {
            $html = view('construction.project-report-pdf', [
                'project' => $project,
                'report' => $reportData,
                'section' => $sec,
                'office' => null,
                'logoDataUri' => null,
                'stampDataUri' => null,
                'signatureDataUri' => null,
            ])->render();
            $this->assertStringContainsString($heading, $html, "PDF section {$sec} should render {$heading}");
            $this->assertStringNotContainsString('Laporan Laba Rugi Komparatif', $html);
        }

        // Inline PDF streaming works
        $inlinePdf = $this->actingAs($admin)->get(route('construction.projects.reports.pdf', [
            'project' => $project->id,
            'section' => 'attendance',
            'from' => '2026-12-01',
            'to' => '2026-12-31',
            'inline' => 1,
        ]));
        $inlinePdf->assertOk();
        $this->assertStringContainsString('inline;', (string) $inlinePdf->headers->get('content-disposition'));

        // Section-specific CSV headers
        $attCsv = $this->actingAs($admin)->get(route('construction.projects.reports.csv', [
            'project' => $project->id,
            'section' => 'attendance',
            'from' => '2026-12-01',
            'to' => '2026-12-31',
        ]));
        $attCsv->assertOk();
        $this->assertStringContainsString('Total Hari', $attCsv->streamedContent());

        // 2. Debt cash-in loan creates debt + income transaction
        $this->actingAs($admin)->post(route('construction.debts.store'), [
            'project_id' => $project->id,
            'direction' => 'payable',
            'category' => 'pinjaman',
            'record_mode' => 'cash_in',
            'account_id' => $bank->id,
            'counterparty_name' => 'Pak Hendra',
            'transaction_date' => '2026-12-10',
            'due_date' => '2027-01-10',
            'total_amount' => 25_000_000,
            'notes' => 'Pinjaman modal kerja',
        ])->assertRedirect();

        $debt = ConstructionDebt::query()->where('counterparty_name', 'Pak Hendra')->firstOrFail();
        $this->assertDatabaseHas('construction_transactions', [
            'source_type' => 'debt_loan',
            'source_id' => $debt->id,
            'type' => 'income',
            'amount' => 25_000_000,
        ]);

        // Record installment payment then delete it -> restores balance & removes tx
        $this->actingAs($admin)->post(route('construction.debts.pay', $debt), [
            'account_id' => $bank->id,
            'payment_date' => '2026-12-15',
            'amount' => 5_000_000,
            'notes' => 'Cicilan 1',
        ])->assertRedirect();

        $debt->refresh();
        $this->assertSame(20_000_000, $debt->remainingAmount());
        $payment = $debt->payments()->firstOrFail();
        $txId = $payment->transaction_id;

        $this->actingAs($admin)
            ->delete(route('construction.debts.payments.destroy', [$debt->id, $payment->id]))
            ->assertRedirect();

        $this->assertSame(25_000_000, $debt->fresh()->remainingAmount());
        $this->assertDatabaseMissing('construction_transactions', ['id' => $txId]);
    }

    public function test_project_material_csv_import_and_exports_work_without_double_counting(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();

        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 100_000_000]);

        $project = Project::factory()->create([
            'project_code' => 'PRJ-004',
            'name' => 'Tommy House Design and Construction',
            'project_type' => 'pembangunan',
            'estimated_budget' => 500_000_000,
            'owner_id' => $admin->id,
        ]);

        // Seed a Holsite nota-summary purchase placeholder (should be ignored once recap is imported)
        $finance = app(ConstructionFinanceService::class);
        $finance->recordPurchase([
            'project_id' => $project->id,
            'supplier_name' => 'MEGA BAJA',
            'account_id' => $bank->id,
            'purchase_date' => '2026-12-05',
            'payment_type' => 'cash',
            'notes' => 'Impor Holsite [Holsite:#1]',
            'items' => [[
                'material_name' => 'Belanja MEGA BAJA',
                'category' => 'Material',
                'quantity' => 1,
                'unit' => 'Nota',
                'unit_price' => 5_000_000,
                'discount_amount' => 0,
            ]],
        ], $admin->id);

        // Pre-import non-Nota purchase item (already represented in Holsite CSV snapshot -> must NOT be double-counted, only enriches purchase_date)
        $finance->recordPurchase([
            'project_id' => $project->id,
            'supplier_name' => 'Percetakan Lama',
            'account_id' => $bank->id,
            'purchase_date' => '2026-12-08',
            'payment_type' => 'cash',
            'notes' => 'Catatan lama sebelum impor CSV',
            'items' => [[
                'material_name' => 'Buang Berangkal',
                'category' => 'Kategori Lama',
                'quantity' => 4,
                'unit' => 'Rit',
                'unit_price' => 150_000,
                'discount_amount' => 0,
            ]],
        ], $admin->id);

        $this->travel(5)->seconds();

        $csvContent = implode("\n", [
            'Kode,Material,Kategori,Volume,Satuan,Harga Rata-rata,Total Nilai,Tanggal Pembelian',
            'ITM-040,Kaso 4/6 Borneo,Kayu & Triplek,67,Batang,45000,3015000,2026-12-10',
            'ITM-030,Batu Split,Semen & Beton,0.5,Truk,2800000,1400000,2026-12-12',
            'ITM-084,Buang Berangkal,Lainnya,4,Rit,150000,600000,',
            'ITM-017,"Kaso 2,5m",Kayu & Triplek,2,Kubik,850000,1700000,2026-12-14',
            'ITM-017,"Kaso 2,5m",Kayu & Triplek,15,Batang,12000,180000,2026-12-15',
            'ITM-108,"Tee 2""",Plumbing,1,Batang,10000,10000,2026-12-16',
            'TOTAL,,,89.5,,3767000,6905000,',
        ]);

        $file = UploadedFile::fake()->createWithContent('material-proyek.csv', $csvContent);

        $this->actingAs($admin)
            ->post(route('construction.projects.materials.import', $project), [
                'file' => $file,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        // Post-import purchase (strictly after CSV import -> MUST be merged on top cleanly)
        $this->travel(5)->seconds();
        $finance->recordPurchase([
            'project_id' => $project->id,
            'supplier_name' => 'TB Maju',
            'account_id' => $bank->id,
            'purchase_date' => '2026-12-20',
            'payment_type' => 'cash',
            'notes' => 'Pembelian baru setelah impor CSV',
            'items' => [[
                'material_name' => 'Kaso 4/6 Borneo',
                'category' => 'Kayu & Triplek',
                'quantity' => 10,
                'unit' => 'Batang',
                'unit_price' => 45_000,
                'discount_amount' => 0,
            ]],
        ], $admin->id);

        $inventory = $finance->computeProjectMaterialInventory($project);

        $this->assertTrue($inventory['has_imported_recap']);
        $this->assertSame(6, $inventory['item_types_count']);
        $this->assertSame(4, $inventory['categories_count']); // Kayu & Triplek, Semen & Beton, Lainnya, Plumbing ('Kategori Lama' excluded!)
        // 3.015.000 + 450.000 (post-import purchase) + 1.400.000 + 600.000 + 1.700.000 + 180.000 + 10.000 (pre-import purchases & TOTAL excluded)
        $this->assertSame(7_355_000, $inventory['total_spend']);
        $this->assertEquals(99.5, $inventory['total_volume']);

        // Pre-import purchase enriched purchase_date on matching imported item without adding qty/value
        $buangPre = collect($inventory['items'])->firstWhere('code', 'ITM-084');
        $this->assertSame('08 Des 2026', $buangPre['last_purchase_date_formatted']);
        $this->assertEquals(4.0, $buangPre['total_quantity']);
        $this->assertSame(600_000, $buangPre['total_value']);

        $kaso25Rows = collect($inventory['items'])->where('code', 'ITM-017')->values();
        $this->assertCount(2, $kaso25Rows);
        $this->assertEqualsCanonicalizing(['Kubik', 'Batang'], $kaso25Rows->pluck('unit')->all());

        $tee = collect($inventory['items'])->firstWhere('code', 'ITM-108');
        $this->assertNotNull($tee);
        $this->assertSame('Tee 2"', $tee['name']);

        $kaso = collect($inventory['items'])->firstWhere('code', 'ITM-040');
        $this->assertNotNull($kaso);
        $this->assertEquals(77.0, $kaso['total_quantity']);
        $this->assertSame('2026-12-20', $kaso['last_purchase_date']);
        $this->assertSame('20 Des 2026', $kaso['last_purchase_date_formatted']);
        $this->assertSame(2, $kaso['transactions_count']);

        // PDF Export
        $pdfResp = $this->actingAs($admin)->get(route('construction.projects.materials.pdf', [
            'project' => $project->id,
            'orientation' => 'landscape',
            'paper' => 'a4',
        ]));
        $pdfResp->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfResp->headers->get('Content-Type'));

        // CSV Export respects category filter & includes Tanggal Pembelian column
        $csvResp = $this->actingAs($admin)->get(route('construction.projects.materials.csv', [
            'project' => $project->id,
            'category' => 'Kayu & Triplek',
        ]));
        $csvResp->assertOk();
        $csvBody = $csvResp->streamedContent();
        $this->assertStringContainsString('Tanggal Pembelian', $csvBody);
        $this->assertStringContainsString('Kaso 4/6 Borneo', $csvBody);
        $this->assertStringContainsString('20 Des 2026', $csvBody);
        $this->assertStringNotContainsString('Batu Split', $csvBody);

        // Per-row edit on imported recap item updates purchase_date, category, quantity, total_value & avg_unit_price
        $buang = collect($inventory['items'])->firstWhere('code', 'ITM-084');
        $this->assertNotNull($buang);
        $this->assertNotNull($buang['import_id']);

        $this->actingAs($admin)
            ->put(route('construction.projects.materials.update', [$project->id, $buang['import_id']]), [
                'code' => 'ITM-084',
                'name' => 'Buang Berangkal',
                'category' => 'Trasportasi & Logistik',
                'unit' => 'Rit',
                'quantity' => 5,
                'total_value' => 750_000,
                'purchase_date' => '2026-12-18',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $inventoryAfterEdit = $finance->computeProjectMaterialInventory($project);
        $buangAfter = collect($inventoryAfterEdit['items'])->firstWhere('code', 'ITM-084');
        $this->assertSame('Trasportasi & Logistik', $buangAfter['category']);
        $this->assertSame('18 Des 2026', $buangAfter['last_purchase_date_formatted']);
        $this->assertEquals(5.0, $buangAfter['total_quantity']);
        $this->assertSame(150_000, $buangAfter['avg_unit_price']);

        // Native purchase-backed item category edit does not alter purchase total
        $this->actingAs($admin)
            ->patch(route('construction.projects.materials.update-category', $project), [
                'material_id' => null,
                'name' => 'Belanja MEGA BAJA',
                'unit' => 'Nota',
                'category' => 'Besi & Logam',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('construction_purchase_items', [
            'material_name' => 'Belanja MEGA BAJA',
            'category' => 'Besi & Logam',
            'total_price' => 5_000_000,
        ]);
    }

    public function test_notifications_are_isolated_between_studio_and_construction(): void
    {
        $admin = User::factory()->superAdmin()->create([
            'notifications_read_at' => null,
            'construction_notifications_read_at' => null,
        ]);

        ActivityLog::record(action: 'project.created', description: 'Studio log', user: $admin);
        ActivityLog::record(action: 'construction_purchase_created', description: 'Konstruksi log', user: $admin);

        // Studio page must NOT include construction logs
        $studioPage = $this->actingAs($admin)->get(route('dashboard'));
        $studioPage->assertOk();
        $studioNotifs = $studioPage->viewData('page')['props']['notifications'];
        $this->assertNotEmpty($studioNotifs);
        $this->assertTrue(collect($studioNotifs)->every(fn ($n) => ! str_contains($n['title'], 'Konstruksi log')));

        // Mark construction notifications read must NOT mark studio notifications read
        $this->actingAs($admin)
            ->post(route('notifications.mark-read'), ['scope' => 'construction'])
            ->assertRedirect();

        $admin->refresh();
        $this->assertNotNull($admin->construction_notifications_read_at);
        $this->assertNull($admin->notifications_read_at);

        // Construction page must NOT include studio logs in notifications prop
        $consPage = $this->actingAs($admin)->get(route('construction.index'));
        $consPage->assertOk();
        $consProps = $consPage->viewData('page')['props'];
        $this->assertSame([], $consProps['notifications']);
        $consActivities = $consProps['constructionNotifications']['activities'];
        $this->assertNotEmpty($consActivities);
        $this->assertTrue(collect($consActivities)->every(fn ($n) => ! str_contains($n['title'], 'Studio log')));
    }

    public function test_purchase_partial_upfront_payment_multi_receipts_and_update(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();

        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 50_000_000]);

        $project = Project::factory()->create([
            'project_code' => 'PRJ-077',
            'name' => 'Rumah Test Pembelian',
            'project_type' => 'pembangunan',
            'estimated_budget' => 300_000_000,
            'owner_id' => $admin->id,
        ]);

        // 1. Create purchase with partial upfront payment + 2 receipt images
        $file1 = UploadedFile::fake()->image('nota1.jpg');
        $file2 = UploadedFile::fake()->image('nota2.jpg');

        $this->actingAs($admin)->post(route('construction.purchases.store'), [
            'project_id' => $project->id,
            'supplier_name' => 'TB Barokah',
            'account_id' => $bank->id,
            'purchase_date' => '2026-12-21',
            'invoice_number' => 'INV-001',
            'payment_type' => 'cash',
            'paid_amount' => 400_000,
            'receipts' => [$file1, $file2],
            'items' => [[
                'material_name' => 'Semen Tiga Roda',
                'category' => 'Semen & Beton',
                'quantity' => 10,
                'unit' => 'Sak',
                'unit_price' => 100_000,
                'discount_amount' => 0,
            ]],
        ])->assertRedirect()->assertSessionHas('success');

        $purchase = ConstructionPurchase::query()->where('supplier_name', 'TB Barokah')->firstOrFail();
        $this->assertSame('credit', $purchase->payment_type);
        $this->assertSame(1_000_000, $purchase->total_amount);
        $this->assertCount(2, $purchase->resolvedReceiptUrls());

        $debt = ConstructionDebt::query()->where('source_type', 'purchase')->where('source_id', $purchase->id)->firstOrFail();
        $this->assertSame(400_000, (int) $debt->paid_amount);
        $this->assertSame(600_000, $debt->remainingAmount());

        // 2. Update purchase (keep 1 receipt, update item qty to 12 -> total 1.2M)
        $keptUrl = $purchase->resolvedReceiptUrls()[0];
        $this->actingAs($admin)->put(route('construction.purchases.update', $purchase), [
            'supplier_name' => 'TB Barokah Jaya',
            'purchase_date' => '2026-12-22',
            'invoice_number' => 'INV-001-REV',
            'existing_receipt_urls' => [$keptUrl],
            'items' => [[
                'material_name' => 'Semen Tiga Roda',
                'category' => 'Semen & Beton',
                'quantity' => 12,
                'unit' => 'Sak',
                'unit_price' => 100_000,
                'discount_amount' => 0,
            ]],
        ])->assertRedirect()->assertSessionHas('success');

        $purchase->refresh();
        $this->assertSame('TB Barokah Jaya', $purchase->supplier_name);
        $this->assertSame(1_200_000, $purchase->total_amount);
        $this->assertCount(1, $purchase->resolvedReceiptUrls());
        $this->assertSame(1_200_000, (int) $debt->fresh()->total_amount);
        $this->assertSame(800_000, $debt->fresh()->remainingAmount());
    }

    public function test_subcontract_holsite_direct_payment_progress_edit_complete_attachments_and_multi_proof(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();
        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 200_000_000]);

        $project = Project::factory()->create([
            'project_code' => 'PRJ-088',
            'name' => 'Rumah Test Subkon Holsite',
            'project_type' => 'pembangunan',
            'estimated_budget' => 500_000_000,
            'owner_id' => $admin->id,
        ]);

        // 1. Direct payment subcontract forces retention = 0 and auto-creates 1 Pelunasan Kontrak term
        $this->actingAs($admin)->post(route('construction.projects.subcontracts.store', $project), [
            'vendor_name' => 'Mang Budi Ramdani',
            'contract_type' => 'borongan',
            'payment_type' => 'direct',
            'scope_title' => 'Sipil dan Arsitektur',
            'contract_value' => 120_000_000,
            'retention_percent' => 10,
            'start_date' => '2026-11-13',
            'end_date' => '2027-07-13',
            'payment_schedule_date' => '2026-12-20',
        ])->assertRedirect()->assertSessionHas('success');

        $spk = ConstructionSubcontract::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertSame('direct', $spk->payment_type);
        $this->assertSame(0.0, (float) $spk->retention_percent);
        $this->assertSame(1, $spk->terms()->count());
        $term = $spk->terms()->firstOrFail();
        $this->assertSame('Pelunasan Kontrak', $term->name);
        $this->assertSame(120_000_000, $term->amount);
        $this->assertSame('2026-12-20', $term->target_date?->format('Y-m-d'));

        // 2. Edit subcontract updates progress_percent directly
        $this->actingAs($admin)->put(route('construction.projects.subcontracts.update', [$project, $spk]), [
            'vendor_name' => 'Mang Budi Ramdani',
            'contract_type' => 'borongan',
            'payment_type' => 'direct',
            'scope_title' => 'Sipil, Arsitektur & MEP',
            'contract_value' => 120_000_000,
            'start_date' => '2026-11-13',
            'end_date' => '2027-07-13',
            'status' => 'active',
            'progress_percent' => 45,
        ])->assertRedirect()->assertSessionHas('success');

        $spk->refresh();
        $this->assertSame(45, $spk->progress_percent);
        $this->assertSame('Sipil, Arsitektur & MEP', $spk->scope_title);

        // 3. Upload multiple SPK attachments & delete the first one
        $att1 = UploadedFile::fake()->create('spk-signed.pdf', 120, 'application/pdf');
        $att2 = UploadedFile::fake()->image('rab-lampiran.jpg');

        $this->actingAs($admin)->post(route('construction.projects.subcontracts.attachments.store', [$project, $spk]), [
            'files' => [$att1, $att2],
        ])->assertRedirect()->assertSessionHas('success');

        $spk->refresh();
        $this->assertCount(2, $spk->attachments);
        $firstFilePath = public_path(ltrim($spk->attachments[0]['url'], '/'));
        $secondFileUrl = $spk->attachments[1]['url'];
        $this->assertFileExists($firstFilePath);

        $this->actingAs($admin)->delete(route('construction.projects.subcontracts.attachments.destroy', [$project, $spk, 0]))
            ->assertRedirect()->assertSessionHas('success');

        $spk->refresh();
        $this->assertCount(1, $spk->attachments);
        $this->assertSame($secondFileUrl, $spk->attachments[0]['url']);
        $this->assertFileDoesNotExist($firstFilePath);

        // Clean up remaining fake attachment
        $secondFilePath = public_path(ltrim($secondFileUrl, '/'));
        if (file_exists($secondFilePath)) {
            @unlink($secondFilePath);
        }

        // 4. Record payment with multiple transfer proof photos
        $p1 = UploadedFile::fake()->image('tf-1.jpg');
        $p2 = UploadedFile::fake()->image('tf-2.png');

        $this->actingAs($admin)->post(route('construction.projects.subcontracts.payments.store', [$project, $spk]), [
            'term_id' => $term->id,
            'account_id' => $bank->id,
            'payment_date' => '2026-12-29',
            'amount' => 8_000_000,
            'notes' => 'Transfer bertahap 1',
            'proofs' => [$p1, $p2],
        ])->assertRedirect()->assertSessionHas('success');

        $payment = ConstructionSubcontractPayment::query()->where('subcontract_id', $spk->id)->firstOrFail();
        $this->assertSame(8_000_000, $payment->amount);
        $this->assertCount(2, $payment->proof_urls);
        $this->assertSame($payment->proof_urls[0], $payment->proof_url);

        foreach ($payment->proof_urls as $url) {
            $fp = public_path(ltrim($url, '/'));
            if (file_exists($fp)) {
                @unlink($fp);
            }
        }

        // 5. Mark contract completed (1-click action)
        $this->actingAs($admin)->patch(route('construction.projects.subcontracts.complete', [$project, $spk]))
            ->assertRedirect()->assertSessionHas('success');

        $spk->refresh();
        $this->assertSame('completed', $spk->status);
        $this->assertSame(100, $spk->progress_percent);
    }
}
