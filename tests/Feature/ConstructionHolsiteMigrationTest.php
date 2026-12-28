<?php

namespace Tests\Feature;

use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionDebt;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAttendance;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase3Service;
use App\Services\HolsiteCsvImportService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ConstructionHolsiteMigrationTest extends TestCase
{
    use RefreshDatabase;

    private function csvUpload(string $filename, string $content): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($filename, $content);
    }

    public function test_migration_page_requires_admin_and_renders_for_admin(): void
    {
        $employee = User::factory()->create(['role' => 'employee']);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($employee)
            ->get(route('construction.office.migration'))
            ->assertForbidden();

        $this->actingAs($admin)
            ->get(route('construction.office.migration'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Office/Migration')
                ->has('projects')
                ->has('accounts'));
    }

    public function test_holsite_csv_import_populates_all_modules_and_is_idempotent(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $project = Project::factory()->create([
            'name' => 'Tommy House Design & Construction',
            'client_name' => 'Bpk. Tommy',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 1016800000,
            'owner_id' => $admin->id,
        ]);

        $pembayaranCsv = implode("\n", [
            'Tanggal,Klien,Kategori,Milestone,Jumlah,Metode,Referensi',
            '2026-12-13,Tommy,Termin,Down Payment,25040000,Bank BCA,',
            '2026-12-11,Tommy,Termin,Down Payment,30000000,Bank BCA,',
            '2026-12-02,Tommy,Termin,Down Payment,50000000,Bank BCA,',
            'TOTAL,,,,105040000,,',
        ]);

        $pembelianCsv = implode("\n", [
            'Tanggal,No. Invoice,Supplier,Subtotal,Diskon,PPN,Total,Terbayar,Sisa,Metode,Status',
            '2026-12-21,,Bintang Putra,90000,0,0,90000,90000,0,Annisa Intan Kencana,Paid',
            '2026-12-21,,Bintang Putra,176000,0,0,176000,176000,0,Annisa Intan Kencana,Paid',
            '2026-12-21,,AMSTG,2100000,0,0,2100000,2100000,0,Annisa Intan Kencana,Paid',
            'TOTAL,,,2366000,0,0,2366000,2366000,0,-,Paid',
        ]);

        $absensiCsv = implode("\n", [
            'Tanggal,Pekerja,Jabatan,Status,Masuk,Keluar,Lembur (jam),Nominal Lembur,Gaji Hari Ini',
            '2026-12-19,Mang Nur,Tukang,hadir,07:00,16:00,0,0,150000',
            '2026-12-19,Mang Atep,Kenek,hadir,07:00,16:00,0,0,130000',
            '2026-12-18,Mang Atep,Kenek,izin,,,0,0,0',
            '2026-12-10,Mang Atep,Kenek,hadir,12:00,16:00,0,0,65000',
        ]);

        $payrollCsv = implode("\n", [
            'Periode Akhir,Pekerja,Jabatan,PTKP,Tipe,Gaji Bruto,Potongan Kasbon,Gaji Bersih,Status,Dibayar',
            '2026-12-19,Mang Nur,Tukang,K/2,mingguan,900000,0,900000,Paid,2026-12-22',
            '2026-12-19,Mang Atep,Kenek,K/2,mingguan,520000,0,520000,Paid,2026-12-22',
            'TOTAL,,,,,1420000,0,1420000,Unpaid,',
        ]);

        $subkonCsv = implode("\n", [
            'Subkontraktor,Lingkup Pekerjaan,Mulai,Selesai,Nilai Kontrak,Terbayar (Periode),Terbayar s.d. Akhir Periode,Sisa Hutang,Retensi (%),Retensi Ditahan (Rp),Progress (%),Termin Lunas,Total Termin,Status',
            'Mang Budi Ramdani,Sipil dan Arsitektur,2026-11-13T00:00:00.000Z,2027-07-13T00:00:00.000Z,120000000,0,8000000,112000000,0,0,0,0,1,Aktif',
            'TOTAL,,,,120000000,0,8000000,112000000,0,0,0,0,1,',
        ]);

        $materialCsv = implode("\n", [
            'Kode,Material / Item,Kategori,Satuan,Harga Rata-Rata',
            'ITM-029,Pasir Beton,Semen & Beton,TRUK,2200000',
        ]);

        $payload = [
            'project_id' => $project->id,
            'estimated_budget' => 1016800000,
            'retention_percent' => 0,
            'pembayaran_csv' => $this->csvUpload('pembayaran-proyek.csv', $pembayaranCsv),
            'pembelian_csv' => $this->csvUpload('pembelian-proyek.csv', $pembelianCsv),
            'absensi_csv' => $this->csvUpload('absensi-proyek.csv', $absensiCsv),
            'payroll_csv' => $this->csvUpload('payroll-proyek.csv', $payrollCsv),
            'subkontraktor_csv' => $this->csvUpload('subkontraktor-proyek.csv', $subkonCsv),
            'material_csv' => $this->csvUpload('material-proyek.csv', $materialCsv),
        ];

        $this->actingAs($admin)
            ->post(route('construction.office.migration.store'), $payload)
            ->assertRedirect(route('construction.office.migration'))
            ->assertSessionHas('migration_summary', function (array $summary): bool {
                return $summary['payments_imported'] === 3
                    && $summary['purchases_imported'] === 3
                    && $summary['attendances_saved'] === 4
                    && $summary['payrolls_imported'] === 1
                    && $summary['subcontracts_imported'] === 1
                    && $summary['materials_upserted'] === 1;
            });

        $this->assertSame(105040000, (int) ConstructionClientPayment::query()->where('project_id', $project->id)->sum('amount'));
        $this->assertSame(2366000, (int) ConstructionPurchase::query()->where('project_id', $project->id)->sum('total_amount'));
        $this->assertSame(1420000, (int) ConstructionWagePayroll::query()->where('project_id', $project->id)->sum('net_paid_total'));
        $this->assertSame(1, ConstructionSubcontract::query()->where('project_id', $project->id)->count());
        $this->assertSame(112000000, (int) ConstructionDebt::query()->where('project_id', $project->id)->get()->sum(fn (ConstructionDebt $d): int => $d->remainingAmount()));
        $this->assertTrue(ConstructionMaterial::query()->where('name', 'Pasir Beton')->exists());
        $this->assertSame('K/2', ConstructionWorker::query()->where('name', 'Mang Nur')->value('ptkp_status'));
        $this->assertSame(
            'half_day',
            ConstructionWorkerAttendance::query()
                ->where('project_id', $project->id)
                ->whereDate('attendance_date', '2026-12-10')
                ->value('status')
        );
        $this->assertSame(
            'permit',
            ConstructionWorkerAttendance::query()
                ->where('project_id', $project->id)
                ->whereDate('attendance_date', '2026-12-18')
                ->value('status')
        );

        // Re-uploading the exact same CSVs must be idempotent
        $repeatPayload = [
            'project_id' => $project->id,
            'pembayaran_csv' => $this->csvUpload('pembayaran-proyek.csv', $pembayaranCsv),
            'pembelian_csv' => $this->csvUpload('pembelian-proyek.csv', $pembelianCsv),
            'payroll_csv' => $this->csvUpload('payroll-proyek.csv', $payrollCsv),
            'subkontraktor_csv' => $this->csvUpload('subkontraktor-proyek.csv', $subkonCsv),
        ];

        $this->actingAs($admin)
            ->post(route('construction.office.migration.store'), $repeatPayload)
            ->assertRedirect(route('construction.office.migration'))
            ->assertSessionHas('migration_summary', function (array $summary): bool {
                return $summary['payments_imported'] === 0
                    && $summary['payments_skipped'] === 3
                    && $summary['purchases_imported'] === 0
                    && $summary['purchases_skipped'] === 3
                    && $summary['payrolls_imported'] === 0
                    && $summary['payrolls_skipped'] === 1
                    && $summary['subcontracts_imported'] === 0
                    && $summary['subcontracts_skipped'] === 1;
            });

        $this->assertSame(3, ConstructionClientPayment::query()->where('project_id', $project->id)->count());
        $this->assertSame(3, ConstructionPurchase::query()->where('project_id', $project->id)->count());
        $this->assertSame(1, ConstructionWagePayroll::query()->where('project_id', $project->id)->count());
        $this->assertSame(1, ConstructionSubcontract::query()->where('project_id', $project->id)->count());

        // Regression: personal bank account imported from Holsite must be classified as 'bank' (BNK-xxxx)
        $annisaAccount = ConstructionAccount::query()->where('name', 'Annisa Intan Kencana')->firstOrFail();
        $this->assertSame('bank', $annisaAccount->account_type);
        $this->assertStringStartsWith('BNK-', $annisaAccount->code);

        // Regression: subcontract linked to ConstructionDebt must not be double-counted in report liabilities
        $phase3 = app(ConstructionPhase3Service::class);
        $report = $phase3->buildProjectReportData($project, '2026-11-01', '2026-12-31', 0);
        $this->assertSame(112000000, $report['outstanding_liabilities']['total']);
        $this->assertSame(0, $report['current']['pph_final']);

        // Regression: controller defaults PPh 4(2) rate to 0%
        $this->actingAs($admin)
            ->get(route('construction.projects.show', ['project' => $project->id, 'tab' => 'reports']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('projectReport.pph_rate', 0));

        // Regression: paying a subcontract term syncs linked ConstructionDebt paid_amount & metrics
        $finance = app(ConstructionFinanceService::class);
        $subcontract = ConstructionSubcontract::query()->where('project_id', $project->id)->firstOrFail();
        $term = $subcontract->terms()->firstOrFail();
        $bank = ConstructionAccount::query()->where('name', 'Bank BCA')->firstOrFail();

        $payment = $phase3->recordSubcontractPayment($subcontract, [
            'term_id' => $term->id,
            'account_id' => $bank->id,
            'payment_date' => '2026-12-20',
            'amount' => 12000000,
        ], $admin->id);

        $debt = ConstructionDebt::query()
            ->where('source_type', 'subcontract')
            ->where('source_id', $subcontract->id)
            ->firstOrFail();

        $this->assertSame(20000000, $debt->fresh()->paid_amount);
        $this->assertSame(100000000, $finance->computeProjectMetrics($project)['unpaid_payables']);

        $phase3->deleteSubcontractPayment($payment);
        $this->assertSame(8000000, $debt->fresh()->paid_amount);
        $this->assertSame(112000000, $finance->computeProjectMetrics($project)['unpaid_payables']);
    }

    public function test_account_update_persists_account_type_instrument_and_card_color(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $account = ConstructionAccount::query()->create([
            'code' => 'KAS-0099',
            'name' => 'Annisa Intan Kencana',
            'account_type' => 'petty_cash',
            'bank_name' => 'Kas Lapangan',
            'opening_balance' => 1000000,
            'is_active' => true,
        ]);

        $this->actingAs($admin)
            ->put(route('construction.accounts.update', $account), [
                'name' => 'Annisa Intan Kencana',
                'account_type' => 'bank',
                'instrument_type' => 'bank',
                'card_color' => 'indigo',
                'bank_name' => 'Bank BCA',
                'account_number' => '7751201790',
                'opening_balance' => 15000000,
            ])
            ->assertRedirect();

        $fresh = $account->fresh();
        $this->assertSame('bank', $fresh->account_type);
        $this->assertSame('bank', $fresh->instrument_type);
        $this->assertSame('indigo', $fresh->card_color);
        $this->assertSame('Bank BCA', $fresh->bank_name);
        $this->assertSame('7751201790', $fresh->account_number);
        $this->assertSame(15000000, $fresh->opening_balance);

        $computed = collect(app(ConstructionFinanceService::class)->computeAccountBalances()['accounts'])
            ->firstWhere('id', $account->id);

        $this->assertNotNull($computed);
        $this->assertSame('bank', $computed['instrument_type']);
        $this->assertSame('indigo', $computed['card_color']);
    }

    public function test_merge_account_moves_all_records_and_prevents_csv_duplicate_by_bank_name(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::factory()->create([
            'name' => 'Tommy House Merge Test',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 1016800000,
            'owner_id' => $admin->id,
        ]);

        $primary = ConstructionAccount::query()->create([
            'code' => 'BNK-0001',
            'name' => 'Annisa Intan Kencana',
            'account_type' => 'bank',
            'bank_name' => 'Bank BCA',
            'opening_balance' => 15000000,
            'is_active' => true,
        ]);

        $dupBank = ConstructionAccount::query()->create([
            'code' => 'BNK-0002',
            'name' => 'Bank BCA',
            'account_type' => 'bank',
            'bank_name' => 'Bank BCA',
            'opening_balance' => 15000000,
            'is_active' => true,
        ]);

        $dupKas = ConstructionAccount::query()->create([
            'code' => 'KAS-0001',
            'name' => 'Annisa Intan Kencana',
            'account_type' => 'petty_cash',
            'opening_balance' => 0,
            'is_active' => true,
        ]);

        ConstructionTransaction::query()->create([
            'ref_no' => 'KWT-1226-9001',
            'account_id' => $dupBank->id,
            'project_id' => $project->id,
            'transaction_date' => '2026-12-10',
            'type' => 'income',
            'category' => 'pembayaran_klien',
            'amount' => 205040000,
            'description' => 'Pembayaran Klien Test',
        ]);

        ConstructionTransaction::query()->create([
            'ref_no' => 'PRC-1226-9001',
            'account_id' => $dupKas->id,
            'project_id' => $project->id,
            'transaction_date' => '2026-12-11',
            'type' => 'expense',
            'category' => 'pembelian_material',
            'amount' => 88347296,
            'description' => 'Belanja Material Test',
        ]);

        $this->actingAs($admin)
            ->post(route('construction.accounts.merge', $dupBank), [
                'target_account_id' => $primary->id,
                'include_opening_balance' => false,
            ])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post(route('construction.accounts.merge', $dupKas), [
                'target_account_id' => $primary->id,
                'include_opening_balance' => false,
            ])
            ->assertRedirect();

        $this->assertDatabaseMissing('construction_accounts', ['id' => $dupBank->id]);
        $this->assertDatabaseMissing('construction_accounts', ['id' => $dupKas->id]);
        $this->assertSame(2, ConstructionTransaction::query()->where('account_id', $primary->id)->count());

        $balances = app(ConstructionFinanceService::class)->computeAccountBalances();
        $primaryRow = collect($balances['accounts'])->firstWhere('id', $primary->id);
        $this->assertSame(131692704, $primaryRow['balance']);
        $this->assertSame(15000000, $balances['company_virtual_balance']);

        // Importing CSV with Metode = "Bank BCA" must reuse BNK-0001 instead of creating BNK-0002
        $tmpCsv = tempnam(sys_get_temp_dir(), 'holsite_pay_');
        file_put_contents($tmpCsv, implode("\n", [
            'Tanggal,Klien,Kategori,Milestone,Jumlah,Metode,Referensi',
            '2026-12-15,Tommy,Termin,Termin 2,10000000,Bank BCA,',
        ]));

        try {
            $summary = app(HolsiteCsvImportService::class)->importForProject(
                $project,
                ['pembayaran' => $tmpCsv],
                [],
                $admin->id,
            );
            $this->assertSame(0, $summary['accounts_created']);
            $this->assertSame(1, ConstructionAccount::query()->count());
        } finally {
            @unlink($tmpCsv);
        }
    }

    public function test_project_directory_update_status_and_delete(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::factory()->create([
            'project_code' => 'PRJ-090',
            'name' => 'Rumah Awal',
            'client_name' => 'Pak Awal',
            'project_type' => 'pembangunan',
            'construction_type' => 'Bangunan Baru',
            'status' => 'ongoing',
            'progress_percent' => 35,
            'estimated_budget' => 101680000,
            'start_date' => '2026-11-13',
            'due_date' => '2027-08-13',
            'owner_id' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->put(route('construction.projects.update', $project), [
                'name' => 'Tommy House Design & Construction',
                'client_name' => 'Bpk. Tommy',
                'location' => 'Bandung, Gedebage',
                'construction_type' => 'Renovasi',
                'owner_id' => $admin->id,
                'start_date' => '2026-11-13',
                'due_date' => '2027-08-13',
                'estimated_budget' => 1016800000,
                'retention_percent' => 5,
                'status' => 'ongoing',
                'progress_percent' => 40,
            ])
            ->assertRedirect();

        $fresh = $project->fresh();
        $this->assertSame('Tommy House Design & Construction', $fresh->name);
        $this->assertSame('Renovasi', $fresh->construction_type);
        $this->assertSame(1016800000, (int) $fresh->estimated_budget);
        $this->assertSame(40, (int) $fresh->progress_percent);

        $this->actingAs($admin)
            ->patch(route('construction.projects.status', $project), [
                'status' => 'done',
            ])
            ->assertRedirect();

        $this->assertSame('done', $project->fresh()->status);
        $this->assertSame(100, (int) $project->fresh()->progress_percent);

        $this->actingAs($admin)
            ->delete(route('construction.projects.destroy', $project))
            ->assertRedirect();

        $this->assertSoftDeleted('projects', ['id' => $project->id]);
    }
}
