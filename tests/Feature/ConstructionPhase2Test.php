<?php

namespace Tests\Feature;

use App\Models\ConstructionAccount;
use App\Models\ConstructionDailyReport;
use App\Models\ConstructionProjectWorker;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAdvance;
use App\Models\ConstructionWorkerAttendance;
use App\Models\Employee;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase2Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class ConstructionPhase2Test extends TestCase
{
    use RefreshDatabase;

    public function test_seed_defaults_and_master_worker_crud(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->post(route('construction.master-data.seed'))
            ->assertRedirect();

        $this->assertSame(4, ConstructionWorker::query()->count());
        $this->assertDatabaseHas('construction_workers', ['code' => 'WRK-001', 'role_type' => 'mandor']);
        $this->assertDatabaseHas('construction_workers', ['code' => 'WRK-004', 'role_type' => 'kenek']);

        // Create WRK-005
        $this->actingAs($admin)
            ->post(route('construction.workers.store'), [
                'name' => 'Pak Asep Keramik',
                'role_type' => 'tukang',
                'specialty' => 'Keramik & Granit',
                'phone' => '081299990001',
                'daily_rate' => 190000,
                'overtime_hourly_rate' => 28000,
            ])
            ->assertRedirect();

        $worker = ConstructionWorker::query()->where('code', 'WRK-005')->firstOrFail();
        $this->assertSame('Pak Asep Keramik', $worker->name);
        $this->assertSame(190000, $worker->daily_rate);

        // Update worker
        $this->actingAs($admin)
            ->put(route('construction.workers.update', $worker), [
                'name' => 'Pak Asep Granit',
                'role_type' => 'tukang',
                'specialty' => 'Granit 60x60',
                'daily_rate' => 200000,
                'overtime_hourly_rate' => 30000,
                'is_active' => true,
            ])
            ->assertRedirect();

        $worker->refresh();
        $this->assertSame('Pak Asep Granit', $worker->name);
        $this->assertSame(200000, $worker->daily_rate);

        // Delete unreferenced worker
        $this->actingAs($admin)
            ->delete(route('construction.workers.destroy', $worker))
            ->assertRedirect();

        $this->assertDatabaseMissing('construction_workers', ['id' => $worker->id]);
    }

    public function test_team_attendance_kasbon_payroll_invariants_and_reversal(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $finance = app(ConstructionFinanceService::class);

        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();

        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 50000000]);

        $project = Project::factory()->create([
            'project_code' => 'PRJ-010',
            'name' => 'Rumah Minimalis Lembang',
            'project_type' => 'pembangunan',
            'estimated_budget' => 100000000,
            'owner_id' => $admin->id,
        ]);

        $mandor = ConstructionWorker::query()->where('code', 'WRK-001')->firstOrFail();

        // Assign existing master worker with custom project rate override (Rp 250k / 35k OT)
        $this->actingAs($admin)
            ->post(route('construction.projects.team.store', $project), [
                'worker_id' => $mandor->id,
                'role_in_project' => 'Mandor Lapangan',
                'daily_rate' => 250000,
                'overtime_hourly_rate' => 35000,
                'joined_at' => '2026-12-01',
            ])
            ->assertRedirect();

        // Quick-create & assign a new worker in one request
        $this->actingAs($admin)
            ->post(route('construction.projects.team.store', $project), [
                'create_new' => true,
                'name' => 'Ujang Tukang',
                'role_type' => 'tukang',
                'role_in_project' => 'Tukang Batu',
                'daily_rate' => 180000,
                'overtime_hourly_rate' => 25000,
                'joined_at' => '2026-12-01',
            ])
            ->assertRedirect();

        $ujang = ConstructionWorker::query()->where('name', 'Ujang Tukang')->firstOrFail();
        $this->assertSame(2, ConstructionProjectWorker::query()->where('project_id', $project->id)->count());

        // Daily attendance batch save:
        // Mandor: present (1.0 * 250k) + 2h OT (70k) = 320k
        // Ujang: half_day (0.5 * 180k = 90k) + 0h OT = 90k
        $this->actingAs($admin)
            ->post(route('construction.projects.attendance.save', $project), [
                'attendance_date' => '2026-12-15',
                'entries' => [
                    [
                        'worker_id' => $mandor->id,
                        'status' => 'present',
                        'clock_in' => '08:00',
                        'clock_out' => '19:00',
                        'overtime_hours' => 2,
                    ],
                    [
                        'worker_id' => $ujang->id,
                        'status' => 'half_day',
                        'clock_in' => '08:00',
                        'clock_out' => '12:00',
                        'overtime_hours' => 0,
                    ],
                ],
            ])
            ->assertRedirect();

        $this->assertSame(2, ConstructionWorkerAttendance::query()->where('project_id', $project->id)->count());
        $mandorAtt = ConstructionWorkerAttendance::query()
            ->where('project_id', $project->id)
            ->where('worker_id', $mandor->id)
            ->firstOrFail();
        $this->assertSame(320000, $mandorAtt->total_wage);

        // Idempotent update: mark Ujang absent -> overtime forced to 0, wage = 0
        $this->actingAs($admin)
            ->post(route('construction.projects.attendance.save', $project), [
                'attendance_date' => '2026-12-15',
                'entries' => [
                    [
                        'worker_id' => $ujang->id,
                        'status' => 'absent',
                        'overtime_hours' => 3,
                    ],
                ],
            ])
            ->assertRedirect();

        $this->assertSame(2, ConstructionWorkerAttendance::query()->where('project_id', $project->id)->count());
        $ujangAtt = ConstructionWorkerAttendance::query()
            ->where('project_id', $project->id)
            ->where('worker_id', $ujang->id)
            ->firstOrFail();
        $this->assertSame(0, $ujangAtt->total_wage);
        $this->assertEquals(0.0, $ujangAtt->overtime_hours);

        // Day 2 attendance for Mandor: present = 250k (Total 2 days = 570k gross)
        $this->actingAs($admin)
            ->post(route('construction.projects.attendance.save', $project), [
                'attendance_date' => '2026-12-16',
                'entries' => [
                    [
                        'worker_id' => $mandor->id,
                        'status' => 'present',
                        'clock_in' => '08:00',
                        'clock_out' => '17:00',
                        'overtime_hours' => 0,
                    ],
                ],
            ])
            ->assertRedirect();

        // Disburse Kasbon Rp 200,000 to Mandor -> posts 'kasbon' expense immediately
        $this->actingAs($admin)
            ->post(route('construction.projects.advances.store', $project), [
                'worker_id' => $mandor->id,
                'account_id' => $bank->id,
                'advance_date' => '2026-12-16',
                'amount' => 200000,
                'notes' => 'Uang makan',
            ])
            ->assertRedirect();

        $advance = ConstructionWorkerAdvance::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertSame(200000, $advance->remainingAmount());

        // Weekly Payroll: Mandor gross = 500k base + 70k OT + 30k bonus = 600k, deduct 200k kasbon -> net paid 400k
        $this->actingAs($admin)
            ->post(route('construction.projects.payrolls.store', $project), [
                'period_start' => '2026-12-15',
                'period_end' => '2026-12-16',
                'payment_date' => '2026-12-17',
                'account_id' => $bank->id,
                'notes' => 'Payroll minggu 1',
                'items' => [
                    [
                        'worker_id' => $mandor->id,
                        'days_worked' => 2,
                        'overtime_hours' => 2,
                        'base_wage' => 500000,
                        'overtime_wage' => 70000,
                        'bonus_amount' => 30000,
                        'kasbon_deduction' => 200000,
                    ],
                ],
            ])
            ->assertRedirect();

        $payroll = ConstructionWagePayroll::query()->where('project_id', $project->id)->firstOrFail();
        $this->assertSame(600000, $payroll->gross_total);
        $this->assertSame(200000, $payroll->kasbon_deduction_total);
        $this->assertSame(400000, $payroll->net_paid_total);

        // Zero double counting invariant:
        // Total expenses = Kasbon (200k) + Net Wage Paid (400k) = 600k!
        $metrics = $finance->computeProjectMetrics($project);
        $this->assertSame(200000, $metrics['expense_by_category']['kasbon']);
        $this->assertSame(400000, $metrics['expense_by_category']['gaji_upah']);
        $this->assertSame(600000, $metrics['total_expenses']);
        $this->assertSame(99400000, $metrics['est_margin']);

        $balances = $finance->computeAccountBalances();
        $this->assertSame(49400000, $balances['bank_cash']);
        $this->assertSame(-600000, $balances['project_virtual_balances'][$project->id]);

        // Advance is now fully settled and cannot be deleted directly
        $advance->refresh();
        $this->assertSame('settled', $advance->computedStatus());
        $this->assertSame(0, $advance->remainingAmount());

        $this->actingAs($admin)
            ->delete(route('construction.projects.advances.destroy', [$project, $advance]))
            ->assertSessionHas('error');
        $this->assertDatabaseHas('construction_worker_advances', ['id' => $advance->id]);

        // Slip Upah PDF starts with %PDF-
        $pdf = $this->actingAs($admin)->get(route('construction.projects.payrolls.pdf', [$project, $payroll]));
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());

        // Delete payroll -> reverses gaji_upah transaction & restores advance remaining amount
        $this->actingAs($admin)
            ->delete(route('construction.projects.payrolls.destroy', [$project, $payroll]))
            ->assertRedirect();

        $advance->refresh();
        $this->assertSame(0, $advance->repaid_amount);
        $this->assertSame(200000, $advance->remainingAmount());
        $this->assertSame(
            0,
            ConstructionTransaction::query()->where('project_id', $project->id)->where('category', 'gaji_upah')->count(),
        );
        $this->assertSame(200000, $finance->computeProjectMetrics($project)['total_expenses']);
    }

    public function test_daily_report_auto_snapshot_photos_progress_sync_and_pdf(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $phase2 = app(ConstructionPhase2Service::class);
        $createdPhotoPaths = [];

        try {
            $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();
            $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
            $worker = ConstructionWorker::query()->where('code', 'WRK-001')->firstOrFail();

            $project = Project::factory()->create([
                'project_code' => 'PRJ-020',
                'name' => 'Renovasi Ruko Dago',
                'project_type' => 'pembangunan',
                'estimated_budget' => 150000000,
                'progress_percent' => 10,
                'owner_id' => $admin->id,
            ]);

            $this->actingAs($admin)
                ->post(route('construction.projects.team.store', $project), [
                    'worker_id' => $worker->id,
                    'daily_rate' => 220000,
                    'overtime_hourly_rate' => 30000,
                ])
                ->assertRedirect();

            $this->actingAs($admin)
                ->post(route('construction.projects.attendance.save', $project), [
                    'attendance_date' => '2026-12-20',
                    'entries' => [
                        ['worker_id' => $worker->id, 'status' => 'present', 'overtime_hours' => 1],
                    ],
                ])
                ->assertRedirect();

            $this->actingAs($admin)
                ->post(route('construction.purchases.store'), [
                    'project_id' => $project->id,
                    'supplier_name' => 'TB Karya',
                    'account_id' => $bank->id,
                    'purchase_date' => '2026-12-20',
                    'payment_type' => 'cash',
                    'items' => [
                        [
                            'material_name' => 'Semen 50kg',
                            'category' => 'Struktur',
                            'quantity' => 10,
                            'unit' => 'Sak',
                            'unit_price' => 70000,
                        ],
                    ],
                ])
                ->assertRedirect();

            $beforeImg = UploadedFile::fake()->image('before.png', 200, 150);
            $afterImg = UploadedFile::fake()->image('after.png', 200, 150);

            $this->actingAs($admin)
                ->post(route('construction.projects.daily-reports.store', $project), [
                    'report_date' => '2026-12-20',
                    'weather_morning' => 'cerah',
                    'weather_afternoon' => 'hujan_ringan',
                    'progress_percent' => 35,
                    'sync_project_progress' => true,
                    'work_summary' => 'Plesteran dinding utama selesai sebagian.',
                    'work_items' => [
                        ['title' => 'Plesteran dinding barat', 'area' => 'Lt 1', 'volume' => '25 m²', 'status' => 'selesai'],
                    ],
                    'issues' => 'Hujan ringan pukul 15:30.',
                    'tomorrow_plan' => 'Lanjut acian dinding barat.',
                    'new_photos' => [$beforeImg, $afterImg],
                    'new_photo_types' => ['before', 'after'],
                    'new_photo_captions' => ['Sebelum plester', 'Sesudah plester'],
                ])
                ->assertRedirect();

            $project->refresh();
            $this->assertSame(35, $project->progress_percent);

            $report = ConstructionDailyReport::query()->where('project_id', $project->id)->firstOrFail();
            $this->assertCount(2, $report->photos ?? []);
            foreach ($report->photos ?? [] as $photo) {
                $createdPhotoPaths[] = public_path(ltrim($photo['url'], '/'));
            }

            $snapshot = $phase2->buildDailyReportAutoSnapshot($project, '2026-12-20');
            $this->assertSame(1, $snapshot['attendance']['total_workers_present']);
            $this->assertSame(250000, $snapshot['attendance']['total_wage']);
            $this->assertSame(700000, $snapshot['purchases']['total_spend']);

            $pdf = $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [$project, $report]));
            $pdf->assertOk();
            $this->assertStringStartsWith('%PDF-', $pdf->getContent());

            // Verify Project Hub tabs & Master Data page render cleanly
            $this->actingAs($admin)->get(route('construction.master-data.index'))->assertOk();
            foreach (['team', 'attendance', 'payroll', 'daily-reports'] as $tab) {
                $this->actingAs($admin)->get(route('construction.projects.show', ['project' => $project->id, 'tab' => $tab]))->assertOk();
            }
        } finally {
            foreach ($createdPhotoPaths as $path) {
                if (is_file($path)) {
                    File::delete($path);
                }
            }
        }
    }

    public function test_authorization_and_cross_project_isolation(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $fieldWorker = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $fieldWorker->id,
            'work_type' => 'lapangan',
        ]);

        $projectA = Project::factory()->create(['project_type' => 'pembangunan', 'owner_id' => $admin->id]);
        $projectB = Project::factory()->create(['project_type' => 'pembangunan', 'owner_id' => $admin->id]);
        $bank = ConstructionAccount::query()->create([
            'code' => 'BNK-0001',
            'name' => 'Bank Test',
            'account_type' => 'bank',
            'opening_balance' => 10000000,
        ]);
        $worker = ConstructionWorker::query()->create([
            'code' => 'WRK-001',
            'name' => 'Tukang Test',
            'role_type' => 'tukang',
            'daily_rate' => 150000,
        ]);
        $assignmentA = ConstructionProjectWorker::query()->create([
            'project_id' => $projectA->id,
            'worker_id' => $worker->id,
            'daily_rate' => 150000,
        ]);
        $advanceA = ConstructionWorkerAdvance::query()->create([
            'ref_no' => 'KSB-1226-0001',
            'project_id' => $projectA->id,
            'worker_id' => $worker->id,
            'account_id' => $bank->id,
            'advance_date' => '2026-12-20',
            'amount' => 100000,
        ]);
        $payrollA = ConstructionWagePayroll::query()->create([
            'ref_no' => 'UPH-1226-0001',
            'project_id' => $projectA->id,
            'period_start' => '2026-12-14',
            'period_end' => '2026-12-20',
            'payment_date' => '2026-12-20',
            'account_id' => $bank->id,
        ]);
        $reportA = ConstructionDailyReport::query()->create([
            'ref_no' => 'LHP-1226-0001',
            'project_id' => $projectA->id,
            'report_date' => '2026-12-20',
            'work_summary' => 'Test LHP',
        ]);

        // Field worker forbidden from all Phase 2 endpoints
        $this->actingAs($fieldWorker)->post(route('construction.workers.store'), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.team.store', $projectA), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.attendance.save', $projectA), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.advances.store', $projectA), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.payrolls.store', $projectA), [])->assertForbidden();
        $this->actingAs($fieldWorker)->post(route('construction.projects.daily-reports.store', $projectA), [])->assertForbidden();

        // Cross-project isolation returns 404
        $this->actingAs($admin)->delete(route('construction.projects.team.destroy', [$projectB, $assignmentA]))->assertNotFound();
        $this->actingAs($admin)->delete(route('construction.projects.advances.destroy', [$projectB, $advanceA]))->assertNotFound();
        $this->actingAs($admin)->delete(route('construction.projects.payrolls.destroy', [$projectB, $payrollA]))->assertNotFound();
        $this->actingAs($admin)->get(route('construction.projects.payrolls.pdf', [$projectB, $payrollA]))->assertNotFound();
        $this->actingAs($admin)->delete(route('construction.projects.daily-reports.destroy', [$projectB, $reportA]))->assertNotFound();
        $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [$projectB, $reportA]))->assertNotFound();
    }
}
