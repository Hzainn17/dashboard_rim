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
            $this->assertCount(1, $snapshot['attendance']['workers']);
            $this->assertSame(700000, $snapshot['purchases']['total_spend']);
            $this->assertCount(1, $snapshot['purchases']['invoices']);
            $this->assertSame('TB Karya', $snapshot['purchases']['invoices'][0]['supplier_name']);

            $pdf = $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [$project, $report]));
            $pdf->assertOk();
            $this->assertStringStartsWith('%PDF-', $pdf->getContent());

            // Verify Project Hub overview & daily-reports deep link props
            $this->actingAs($admin)
                ->get(route('construction.projects.show', ['project' => $project->id, 'tab' => 'overview']))
                ->assertOk()
                ->assertInertia(fn ($page) => $page
                    ->component('Construction/Projects/Show')
                    ->has('overviewMeta.today_workers_present')
                    ->has('overviewMeta.weekly_avg_expense')
                );

            $this->actingAs($admin)
                ->get(route('construction.projects.show', [
                    'project' => $project->id,
                    'tab' => 'daily-reports',
                    'report_id' => $report->id,
                ]))
                ->assertOk()
                ->assertInertia(fn ($page) => $page
                    ->component('Construction/Projects/Show')
                    ->where('initialReportId', $report->id)
                    ->where('dailyReports.0.report_day_name', 'MINGGU')
                    ->where('dailyReports.0.report_date_short', '20 Des 2026')
                );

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
        $this->actingAs($admin)->patch(route('construction.projects.daily-reports.status', [$projectB, $reportA]), ['status' => 'final'])->assertNotFound();
    }

    public function test_holsite_parity_upgrades_worker_fields_two_step_attendance_pph21_and_lhp_draft_final(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $finance = app(ConstructionFinanceService::class);
        $createdPhotoPaths = [];

        try {
            $bank = ConstructionAccount::query()->create([
                'code' => 'BNK-0001',
                'name' => 'Bank Utama',
                'account_type' => 'bank',
                'opening_balance' => 20000000,
            ]);

            // 1. Worker with PTKP, Pay Cycle, Employment Type & Bank info
            $this->actingAs($admin)
                ->post(route('construction.workers.store'), [
                    'name' => 'Pak Hendro Mandor',
                    'role_type' => 'pengawas',
                    'specialty' => 'Sipil & Struktur',
                    'daily_rate' => 250000,
                    'overtime_hourly_rate' => 35000,
                    'pay_cycle' => 'daily',
                    'employment_type' => 'tetap',
                    'ptkp_status' => 'K/2',
                    'bank_name' => 'BCA',
                    'bank_account' => '1234567890',
                    'bank_account_holder' => 'Hendro Saputra',
                ])
                ->assertRedirect();

            $worker = ConstructionWorker::query()->where('name', 'Pak Hendro Mandor')->firstOrFail();
            $this->assertSame('K/2', $worker->ptkp_status);
            $this->assertSame('tetap', $worker->employment_type);
            $this->assertSame('BCA', $worker->bank_name);

            $project = Project::factory()->create([
                'project_code' => 'PRJ-030',
                'name' => 'Villa Setiabudi',
                'project_type' => 'pembangunan',
                'estimated_budget' => 100000000,
                'owner_id' => $admin->id,
            ]);

            $this->actingAs($admin)
                ->post(route('construction.projects.team.store', $project), [
                    'worker_id' => $worker->id,
                    'daily_rate' => 250000,
                    'overtime_hourly_rate' => 35000,
                ])
                ->assertRedirect();

            // 2. Two-step attendance: check_in -> check_out with deduction & duration calculation
            $this->actingAs($admin)
                ->post(route('construction.projects.attendance.save', $project), [
                    'attendance_date' => '2026-12-21',
                    'mode' => 'check_in',
                    'entries' => [
                        ['worker_id' => $worker->id, 'status' => 'present', 'clock_in' => '08:00', 'notes' => 'Hadir tepat waktu'],
                    ],
                ])
                ->assertRedirect();

            $this->actingAs($admin)
                ->post(route('construction.projects.attendance.save', $project), [
                    'attendance_date' => '2026-12-21',
                    'mode' => 'check_out',
                    'entries' => [
                        [
                            'worker_id' => $worker->id,
                            'status' => 'present',
                            'clock_out' => '17:00',
                            'overtime_hours' => 2,
                            'deduction_amount' => 20000,
                        ],
                    ],
                ])
                ->assertRedirect();

            $att = ConstructionWorkerAttendance::query()
                ->where('project_id', $project->id)
                ->where('worker_id', $worker->id)
                ->firstOrFail();

            $this->assertSame(540, $att->work_minutes);
            $this->assertSame(20000, $att->deduction_amount);
            // 250k base + 70k OT - 20k deduction = 300k
            $this->assertSame(300000, $att->total_wage);

            // Sick status resets wage & minutes to 0
            $this->actingAs($admin)
                ->post(route('construction.projects.attendance.save', $project), [
                    'attendance_date' => '2026-12-22',
                    'mode' => 'check_in',
                    'entries' => [
                        ['worker_id' => $worker->id, 'status' => 'sick'],
                    ],
                ])
                ->assertRedirect();

            $sickAtt = ConstructionWorkerAttendance::query()
                ->where('project_id', $project->id)
                ->whereDate('attendance_date', '2026-12-22')
                ->firstOrFail();
            $this->assertSame('sick', $sickAtt->status);
            $this->assertSame(0, $sickAtt->total_wage);

            // CSV export
            $csvRes = $this->actingAs($admin)->get(route('construction.projects.attendance.export', [
                'project' => $project->id,
                'date' => '2026-12-21',
            ]));
            $csvRes->assertOk();
            $this->assertStringContainsString('text/csv', (string) $csvRes->headers->get('Content-Type'));
            $this->assertStringContainsString('Pak Hendro Mandor', $csvRes->streamedContent());

            // 3. Payroll with cycle_type, PPh 21, other_deduction & kasbon FIFO
            $this->actingAs($admin)
                ->post(route('construction.projects.advances.store', $project), [
                    'worker_id' => $worker->id,
                    'account_id' => $bank->id,
                    'advance_date' => '2026-12-21',
                    'amount' => 100000,
                ])
                ->assertRedirect();

            $this->actingAs($admin)
                ->post(route('construction.projects.payrolls.store', $project), [
                    'period_start' => '2026-12-21',
                    'period_end' => '2026-12-22',
                    'payment_date' => '2026-12-23',
                    'cycle_type' => 'weekly',
                    'account_id' => $bank->id,
                    'items' => [
                        [
                            'worker_id' => $worker->id,
                            'days_worked' => 1,
                            'overtime_hours' => 2,
                            'base_wage' => 250000,
                            'overtime_wage' => 70000,
                            'bonus_amount' => 80000, // gross = 400k
                            'pph21_amount' => 25000,
                            'other_deduction' => 15000,
                            'kasbon_deduction' => 100000, // net = 400k - 25k - 15k - 100k = 260k
                        ],
                    ],
                ])
                ->assertRedirect();

            $payroll = ConstructionWagePayroll::query()->where('project_id', $project->id)->firstOrFail();
            $this->assertSame('weekly', $payroll->cycle_type);
            $this->assertSame(400000, $payroll->gross_total);
            $this->assertSame(25000, $payroll->pph21_total);
            $this->assertSame(15000, $payroll->other_deduction_total);
            $this->assertSame(100000, $payroll->kasbon_deduction_total);
            $this->assertSame(260000, $payroll->net_paid_total);

            // Actual cash outflow: Kasbon (100k) + Net Wage (260k) = 360k (zero double-counting!)
            $metrics = $finance->computeProjectMetrics($project);
            $this->assertSame(360000, $metrics['total_expenses']);

            $payrollPdf = $this->actingAs($admin)->get(route('construction.projects.payrolls.pdf', [$project, $payroll]));
            $payrollPdf->assertOk();
            $this->assertStringStartsWith('%PDF-', $payrollPdf->getContent());

            // 4. LHP Draft -> Final toggle + per-item Before/After photo binding
            $beforeImg = UploadedFile::fake()->image('item-before.png', 160, 120);
            $afterImg = UploadedFile::fake()->image('item-after.png', 160, 120);

            $this->actingAs($admin)
                ->post(route('construction.projects.daily-reports.store', $project), [
                    'report_date' => '2026-12-22',
                    'status' => 'draft',
                    'weather_morning' => 'cerah',
                    'weather_afternoon' => 'berawan',
                    'progress_percent' => 45,
                    'work_summary' => 'Pemasangan lantai granit ruang tamu.',
                    'work_items' => [
                        [
                            'title' => 'Pasang granit 60x60',
                            'area' => 'Ruang Tamu',
                            'volume' => '18 m²',
                            'status' => 'selesai',
                            'notes' => 'Nat rapi',
                        ],
                    ],
                    'new_photos' => [$beforeImg, $afterImg],
                    'new_photo_types' => ['before', 'after'],
                    'new_photo_captions' => ['Lantai awal', 'Lantai selesai'],
                    'new_photo_work_item_indices' => [0, 0],
                ])
                ->assertRedirect();

            $report = ConstructionDailyReport::query()->where('project_id', $project->id)->firstOrFail();
            $this->assertSame('draft', $report->status);
            $this->assertSame(0, $report->photos[0]['work_item_index']);
            $this->assertSame('Nat rapi', $report->work_items[0]['notes']);
            foreach ($report->photos ?? [] as $photo) {
                $createdPhotoPaths[] = public_path(ltrim($photo['url'], '/'));
            }

            // Toggle to final
            $this->actingAs($admin)
                ->patch(route('construction.projects.daily-reports.status', [$project, $report]), [
                    'status' => 'final',
                ])
                ->assertRedirect();

            $report->refresh();
            $this->assertSame('final', $report->status);

            $lhpPdf = $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [$project, $report]));
            $lhpPdf->assertOk();
            $this->assertStringStartsWith('%PDF-', $lhpPdf->getContent());
        } finally {
            foreach ($createdPhotoPaths as $path) {
                if (is_file($path)) {
                    File::delete($path);
                }
            }
        }
    }

    public function test_team_new_worker_bulk_detach_attendance_pdf_range_and_payroll_item_edit(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $this->actingAs($admin)->post(route('construction.master-data.seed'))->assertRedirect();

        $bank = ConstructionAccount::query()->where('account_type', 'bank')->firstOrFail();
        $bank->update(['opening_balance' => 50_000_000]);

        $project = Project::factory()->create([
            'project_code' => 'PRJ-088',
            'name' => 'Rumah Tim Test',
            'project_type' => 'pembangunan',
            'estimated_budget' => 300_000_000,
            'owner_id' => $admin->id,
        ]);

        // 1. Add new worker with extended Holsite fields
        $this->actingAs($admin)->post(route('construction.projects.team.store', $project), [
            'create_new' => true,
            'name' => 'Ahmad Subarjo',
            'role_type' => 'tukang',
            'pay_cycle' => 'daily',
            'employment_type' => 'harian',
            'bank_name' => 'BCA',
            'bank_account' => '1234567890',
            'ptkp_status' => 'K/1',
            'daily_rate' => 150_000,
        ])->assertRedirect()->assertSessionHas('success');

        $newWorker = ConstructionWorker::query()->where('name', 'Ahmad Subarjo')->firstOrFail();
        $this->assertSame('daily', $newWorker->pay_cycle);
        $this->assertSame('harian', $newWorker->employment_type);
        $this->assertSame('BCA', $newWorker->bank_name);
        $this->assertSame('1234567890', $newWorker->bank_account);
        $this->assertSame('K/1', $newWorker->ptkp_status);

        // Assign a second worker then bulk detach both
        $existingWorker = ConstructionWorker::query()->where('code', 'WRK-001')->firstOrFail();
        $this->actingAs($admin)->post(route('construction.projects.team.store', $project), [
            'worker_id' => $existingWorker->id,
            'daily_rate' => 160_000,
        ])->assertRedirect();

        $assignIds = ConstructionProjectWorker::query()
            ->where('project_id', $project->id)
            ->pluck('id')
            ->all();
        $this->assertCount(2, $assignIds);

        // 2. Seed attendance on two dates & verify PDF/CSV date-range export
        $this->actingAs($admin)->post(route('construction.projects.attendance.save', $project), [
            'attendance_date' => '2026-12-10',
            'mode' => 'full',
            'entries' => [[
                'worker_id' => $newWorker->id,
                'status' => 'present',
                'clock_in' => '08:00',
                'clock_out' => '17:00',
                'overtime_hours' => 1,
                'deduction_amount' => 0,
            ]],
        ])->assertRedirect();

        $this->actingAs($admin)->post(route('construction.projects.attendance.save', $project), [
            'attendance_date' => '2026-12-20',
            'mode' => 'full',
            'entries' => [[
                'worker_id' => $newWorker->id,
                'status' => 'present',
                'clock_in' => '08:00',
                'clock_out' => '17:00',
                'overtime_hours' => 0,
                'deduction_amount' => 0,
            ]],
        ])->assertRedirect();

        $csvResp = $this->actingAs($admin)->get(route('construction.projects.attendance.export', [
            'project' => $project->id,
            'from' => '2026-12-01',
            'to' => '2026-12-15',
        ]));
        $csvResp->assertOk();
        $csvBody = $csvResp->streamedContent();
        $this->assertStringContainsString('2026-12-10', $csvBody);
        $this->assertStringNotContainsString('2026-12-20', $csvBody);

        $pdfResp = $this->actingAs($admin)->get(route('construction.projects.attendance.export-pdf', [
            'project' => $project->id,
            'from' => '2026-12-01',
            'to' => '2026-12-31',
            'orientation' => 'landscape',
            'paper' => 'a4',
        ]));
        $pdfResp->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $pdfResp->headers->get('Content-Type'));

        // 3. Create payroll & edit a single worker's payroll item -> totals & linked tx update
        $this->actingAs($admin)->post(route('construction.projects.payrolls.store', $project), [
            'period_start' => '2026-12-10',
            'period_end' => '2026-12-20',
            'payment_date' => '2026-12-21',
            'cycle_type' => 'weekly',
            'account_id' => $bank->id,
            'items' => [[
                'worker_id' => $newWorker->id,
                'days_worked' => 2,
                'overtime_hours' => 1,
                'base_wage' => 300_000,
                'overtime_wage' => 25_000,
                'bonus_amount' => 0,
                'pph21_amount' => 0,
                'other_deduction' => 0,
                'kasbon_deduction' => 0,
            ]],
        ])->assertRedirect();

        $payroll = ConstructionWagePayroll::query()->where('project_id', $project->id)->firstOrFail();
        $item = $payroll->items()->firstOrFail();

        $this->actingAs($admin)->put(route('construction.projects.payrolls.items.update', [$project->id, $payroll->id, $item->id]), [
            'days_worked' => 3,
            'overtime_hours' => 2,
            'base_wage' => 450_000,
            'overtime_wage' => 50_000,
            'bonus_amount' => 100_000,
            'pph21_amount' => 10_000,
            'other_deduction' => 0,
            'notes' => 'Tambahan bonus lembur',
        ])->assertRedirect()->assertSessionHas('success');

        $item->refresh();
        $payroll->refresh();
        $this->assertSame(600_000, $item->gross_wage);
        $this->assertSame(590_000, $item->net_wage);
        $this->assertSame(600_000, $payroll->gross_total);
        $this->assertSame(590_000, $payroll->net_paid_total);
        $this->assertDatabaseHas('construction_transactions', [
            'id' => $payroll->transaction_id,
            'amount' => 590_000,
        ]);

        // Bulk detach both workers
        $this->actingAs($admin)
            ->post(route('construction.projects.team.bulk-destroy', $project), ['ids' => $assignIds])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(0, ConstructionProjectWorker::query()->where('project_id', $project->id)->count());
    }
}
