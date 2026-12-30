<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\CalendarEvent;
use App\Models\Employee;
use App\Models\LeaveRequest;
use App\Models\OfficeSetting;
use App\Models\Overtime;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AttendanceModuleTest extends TestCase
{
    use RefreshDatabase;

    public function test_employee_can_check_in_and_check_out_with_shortage_calculation(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-20 08:00:00'));
        $office = OfficeSetting::current();
        $user = User::factory()->create();

        $this->actingAs($user)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $user->id,
            'mode' => 'office',
            'status' => 'hadir',
        ]);

        Carbon::setTestNow(Carbon::parse('2026-11-20 16:00:00'));
        $this->actingAs($user)
            ->post('/attendance/check-out', [
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $user->id,
            'actual_work_minutes' => 480,
            'shortage_minutes' => 60,
            'status' => 'kurang_jam',
        ]);

        // Re-check-in on the same day should update existing row without UniqueConstraintViolationException
        $this->actingAs($user)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect();

        $this->assertSame(1, Attendance::query()->where('user_id', $user->id)->count());
        Carbon::setTestNow();
    }

    public function test_check_in_is_blocked_when_day_is_auto_locked_ganti_hari(): void
    {
        $user = User::factory()->create();

        Attendance::query()->create([
            'user_id' => $user->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'target_work_minutes' => 0,
            'shortage_minutes' => 0,
            'status' => 'ganti_hari',
            'notes' => 'Libur pengganti kerja akhir pekan',
        ]);

        $this->actingAs($user)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'distance_meters' => 25,
            ])
            ->assertSessionHas('error');
    }

    public function test_admin_approving_weekend_day_off_exchange_auto_locks_selected_weekday(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $exchangeDate = Carbon::today()->addDays(4)->format('Y-m-d');

        $weekendAttendance = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::yesterday()->format('Y-m-d'),
            'mode' => 'office',
            'is_weekend' => true,
            'compensation_type' => 'day_off_exchange',
            'exchange_date' => $exchangeDate,
            'compensation_status' => 'pending',
            'check_in_at' => Carbon::yesterday()->setTime(9, 0),
            'check_out_at' => Carbon::yesterday()->setTime(17, 0),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 480,
            'shortage_minutes' => 0,
            'status' => 'hadir',
        ]);

        $this->actingAs($admin)
            ->patch("/attendance/approvals/site-visit/{$weekendAttendance->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $employee->id,
            'date' => $exchangeDate.' 00:00:00',
            'status' => 'ganti_hari',
            'target_work_minutes' => 0,
        ]);
    }

    public function test_employee_can_start_and_stop_overtime_and_admin_can_approve(): void
    {
        $office = OfficeSetting::current();
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        $this->actingAs($employee)
            ->post('/attendance/overtime/start', [
                'project_id' => $project->id,
                'task_description' => 'Revisi gambar denah lantai 2',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect();

        $overtime = Overtime::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertSame('active', $overtime->status);

        $this->actingAs($employee)
            ->post("/attendance/overtime/{$overtime->id}/stop")
            ->assertRedirect();

        $this->assertSame('pending', $overtime->fresh()->status);

        $this->actingAs($admin)
            ->patch("/attendance/approvals/overtime/{$overtime->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $this->assertSame('approved', $overtime->fresh()->status);
    }

    public function test_admin_can_view_approvals_and_monitoring_pages(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $this->actingAs($admin)
            ->get('/attendance/approvals')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Approvals')
                ->has('siteVisits')
                ->has('leaveRequests')
                ->has('overtimes')
                ->has('counts')
            );

        $this->actingAs($admin)
            ->get('/attendance/monitoring')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->has('todayTracker')
                ->has('monthlyRecap')
                ->has('recentLogs')
                ->has('overtimeLogs')
            );
    }

    public function test_admin_can_manually_input_or_adjust_overtime_in_monitoring(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        $this->actingAs($admin)
            ->post('/attendance/monitoring/adjust', [
                'adjust_type' => 'overtime',
                'user_id' => $employee->id,
                'date' => Carbon::today()->format('Y-m-d'),
                'project_id' => $project->id,
                'start_time' => '19:00',
                'duration_minutes' => 180,
                'status' => 'approved',
                'task_description' => 'Lembur render interior untuk presentasi klien',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('overtimes', [
            'user_id' => $employee->id,
            'project_id' => $project->id,
            'source' => 'manual',
            'duration_minutes' => 180,
            'status' => 'approved',
        ]);
    }

    public function test_employee_can_request_check_in_adjustment_and_admin_can_approve(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();

        // Employee checked in at 09:15 but arrived at 08:00
        $attendance = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => Carbon::today()->setTime(9, 15),
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        $this->actingAs($employee)
            ->post('/attendance/adjustment', [
                'adjustment_type' => 'check_in',
                'date' => Carbon::today()->format('Y-m-d'),
                'adjusted_check_in_time' => '08:00',
                'notes' => 'Sudah standby sejak jam 8 pagi, koordinasi denah dengan Lead',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'id' => $attendance->id,
            'adjustment_type' => 'check_in',
            'adjustment_status' => 'pending',
            'adjustment_reason' => 'Sudah standby sejak jam 8 pagi, koordinasi denah dengan Lead',
        ]);

        $this->actingAs($admin)
            ->patch("/attendance/approvals/adjustment/{$attendance->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $updated = $attendance->fresh();
        $this->assertSame('approved', $updated->adjustment_status);
        $this->assertSame('08:00', $updated->check_in_at->format('H:i'));
    }

    public function test_employee_can_confirm_checkout_for_past_unclosed_attendance(): void
    {
        $employee = User::factory()->create();
        $yesterday = Carbon::yesterday();

        $unclosed = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => $yesterday->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => $yesterday->copy()->setTime(8, 30),
            'check_out_at' => null,
            'target_work_minutes' => 540,
            'status' => 'hadir',
            'is_auto_closed' => true,
        ]);

        $this->actingAs($employee)
            ->post('/attendance/confirm-checkout', [
                'attendance_id' => $unclosed->id,
                'check_out_time' => '17:30',
                'notes' => 'Lupa checkout langsung pulang kemarin',
            ])
            ->assertRedirect();

        $refreshed = $unclosed->fresh();
        $this->assertNotNull($refreshed->check_out_at);
        $this->assertSame('17:30', $refreshed->check_out_at->format('H:i'));
        $this->assertSame(540, $refreshed->actual_work_minutes);
        $this->assertSame(0, $refreshed->shortage_minutes);
        $this->assertSame('hadir', $refreshed->status);
        $this->assertFalse($refreshed->is_auto_closed);
    }

    public function test_attendance_auto_close_command_closes_unclosed_sessions_and_marks_for_confirmation(): void
    {
        $employee = User::factory()->create();
        $yesterday = Carbon::yesterday();

        $unclosed = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => $yesterday->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => $yesterday->copy()->setTime(8, 0),
            'check_out_at' => null,
            'target_work_minutes' => 540,
            'status' => 'hadir',
            'is_auto_closed' => false,
        ]);

        $this->artisan('attendance:auto-close')->assertSuccessful();

        $refreshed = $unclosed->fresh();
        $this->assertTrue($refreshed->is_auto_closed);
        $this->assertNotNull($refreshed->check_out_at);
        $this->assertSame('17:00', $refreshed->check_out_at->format('H:i'));
        $this->assertSame(540, $refreshed->actual_work_minutes);
        $this->assertSame(0, $refreshed->shortage_minutes);

        // Employee sees unclosedPastAttendance in Inertia shared props on dashboard
        $this->actingAs($employee)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.unclosedPastAttendance.id', $unclosed->id)
            );
    }

    public function test_employee_can_split_checkout_and_immediately_start_overtime(): void
    {
        $this->travelTo(Carbon::today()->setTime(19, 0));

        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        // Employee checked in at 08:00 (11 hours ago)
        $attendance = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => Carbon::today()->setTime(8, 0),
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        $office = OfficeSetting::current();
        $this->actingAs($employee)
            ->post('/attendance/checkout-and-overtime', [
                'project_id' => $project->id,
                'task_description' => 'Lembur asistensi gambar tender malam',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect();

        $refreshedAtt = $attendance->fresh();
        $this->assertNotNull($refreshedAtt->check_out_at);
        // Regular work should be capped at exact 9 hours (17:00)
        $this->assertSame('17:00', $refreshedAtt->check_out_at->format('H:i'));
        $this->assertSame(540, $refreshedAtt->actual_work_minutes);
        $this->assertSame(0, $refreshedAtt->shortage_minutes);
        $this->assertSame('hadir', $refreshedAtt->status);

        // Active overtime session should be created immediately
        $overtime = Overtime::query()->where('user_id', $employee->id)->where('status', 'active')->first();
        $this->assertNotNull($overtime);
        $this->assertSame($project->id, $overtime->project_id);
        $this->assertSame('Lembur asistensi gambar tender malam', $overtime->task_description);
    }

    public function test_employee_cannot_start_overtime_twice_in_same_day(): void
    {
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        Overtime::query()->create([
            'user_id' => $employee->id,
            'project_id' => $project->id,
            'source' => 'regular',
            'start_at' => Carbon::today()->setTime(19, 0),
            'end_at' => Carbon::today()->setTime(20, 0),
            'duration_minutes' => 60,
            'task_description' => 'Sesi lembur pertama',
            'status' => 'pending',
        ]);

        $this->actingAs($employee)
            ->post('/attendance/overtime/start', [
                'project_id' => $project->id,
                'task_description' => 'Mencoba lembur kedua hari yang sama',
            ])
            ->assertSessionHas('error');

        $this->assertSame(1, Overtime::query()->where('user_id', $employee->id)->count());
    }

    public function test_employee_cannot_start_overtime_when_on_leave_today(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        $this->actingAs($employee)
            ->post('/attendance/leave-requests', [
                'type' => 'izin',
                'start_date' => Carbon::today()->format('Y-m-d'),
                'end_date' => Carbon::today()->format('Y-m-d'),
                'reason' => 'Keperluan keluarga mendadak',
            ])
            ->assertRedirect();

        $leave = LeaveRequest::query()->where('user_id', $employee->id)->firstOrFail();

        $this->actingAs($admin)
            ->patch("/attendance/approvals/leave/{$leave->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $leave = LeaveRequest::query()->where('user_id', $employee->id)->firstOrFail();

        $this->actingAs($admin)
            ->patch("/attendance/approvals/leave/{$leave->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $this->actingAs($employee)
            ->post('/attendance/overtime/start', [
                'project_id' => $project->id,
                'task_description' => 'Coba lembur saat izin hari ini',
            ])
            ->assertSessionHas('error');

        $this->assertSame(0, Overtime::query()->where('user_id', $employee->id)->count());
    }

    public function test_weekend_compensation_is_strictly_determined_by_calendar_day_and_work_type(): void
    {
        $office = OfficeSetting::current();

        // 1. Wednesday (weekday): office worker cannot spoof is_weekend=true
        Carbon::setTestNow(Carbon::parse('2026-11-18 08:05:00')); // Wednesday
        $officeWorker = User::factory()->create();
        $officeWorker->employee()->create([
            'employee_code' => 'RIM-OFF-1',
            'position' => 'Arsitek',
            'department' => 'Perencanaan',
            'work_type' => 'kantor',
            'join_date' => '2026-01-01',
            'base_salary' => 8_000_000,
        ]);

        $this->actingAs($officeWorker)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
                'is_weekend' => true,
                'compensation_type' => 'day_off_exchange',
                'exchange_date' => '2026-11-23',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $officeWorker->id,
            'is_weekend' => false,
            'compensation_type' => 'none',
            'compensation_status' => 'none',
        ]);

        // 2. Saturday: office worker IS off-day, field worker IS regular workday
        Carbon::setTestNow(Carbon::parse('2026-11-21 08:05:00')); // Saturday
        $officeWorker2 = User::factory()->create();
        $officeWorker2->employee()->create([
            'employee_code' => 'RIM-OFF-2',
            'position' => 'Drafter',
            'department' => 'Perencanaan',
            'work_type' => 'kantor',
            'join_date' => '2026-01-01',
            'base_salary' => 6_000_000,
        ]);

        $this->actingAs($officeWorker2)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
                'compensation_type' => 'day_off_exchange',
                'exchange_date' => '2026-11-25',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $officeWorker2->id,
            'is_weekend' => true,
            'compensation_type' => 'day_off_exchange',
            'compensation_status' => 'pending',
        ]);

        $fieldWorker = User::factory()->create();
        $fieldWorker->employee()->create([
            'employee_code' => 'RIM-FLD-1',
            'position' => 'Site Supervisor',
            'department' => 'Pembangunan',
            'work_type' => 'lapangan',
            'join_date' => '2026-01-01',
            'base_salary' => 7_000_000,
        ]);

        $this->actingAs($fieldWorker)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $fieldWorker->id,
            'is_weekend' => false,
            'compensation_type' => 'none',
        ]);

        // 3. Sunday: field worker IS off-day
        Carbon::setTestNow(Carbon::parse('2026-11-22 08:05:00')); // Sunday
        $this->actingAs($fieldWorker)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
                'compensation_type' => 'overtime',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $fieldWorker->id,
            'date' => '2026-11-22 00:00:00',
            'is_weekend' => true,
            'compensation_type' => 'overtime',
            'compensation_status' => 'pending',
        ]);

        Carbon::setTestNow();
    }

    public function test_site_visit_requires_photo_and_project_while_notes_are_optional(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-25 08:15:00'));
        OfficeSetting::current();
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        // Missing photo and project -> validation errors
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
            ])
            ->assertSessionHasErrors(['site_visit_project_id', 'site_visit_photo']);

        // Project + photo without notes -> succeeds and stores photo URL
        $photo = UploadedFile::fake()->image('site.jpg', 640, 480);

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
                'site_visit_project_id' => $project->id,
                'site_visit_photo' => $photo,
            ])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $att = Attendance::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertSame('site_visit', $att->mode);
        $this->assertSame($project->id, $att->site_visit_project_id);
        $this->assertNull($att->notes);
        $this->assertNotNull($att->site_visit_photo_url);
        $this->assertStringStartsWith('/attendance/site-visit-photo/', (string) $att->site_visit_photo_url);
        $this->actingAs($employee)->get((string) $att->site_visit_photo_url)->assertOk();
    }

    public function test_office_overtime_blocks_outside_radius_while_site_visit_overtime_is_allowed(): void
    {
        $setting = OfficeSetting::current();
        $setting->update([
            'latitude' => -6.200000,
            'longitude' => 106.816666,
            'radius_meters' => 100,
        ]);

        $admin = User::factory()->admin()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        // 1. Office mode employee outside radius -> blocked
        $officeEmp = User::factory()->create();
        Attendance::query()->create([
            'user_id' => $officeEmp->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => Carbon::today()->setTime(8, 0),
            'check_out_at' => Carbon::today()->setTime(17, 0),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        $this->actingAs($officeEmp)
            ->post('/attendance/overtime/start', [
                'project_id' => $project->id,
                'task_description' => 'Coba lembur dari rumah',
                'latitude' => -6.250000,
                'longitude' => 106.850000,
            ])
            ->assertSessionHas('error');

        $this->assertSame(0, Overtime::query()->where('user_id', $officeEmp->id)->count());

        // 2. Site visit employee outside office radius -> allowed (pending admin approval)
        $siteEmp = User::factory()->create();
        Attendance::query()->create([
            'user_id' => $siteEmp->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'site_visit',
            'site_visit_project_id' => $project->id,
            'check_in_at' => Carbon::today()->setTime(8, 0),
            'check_out_at' => Carbon::today()->setTime(17, 0),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 540,
            'status' => 'site_visit',
        ]);

        $this->actingAs($siteEmp)
            ->post('/attendance/overtime/start', [
                'project_id' => $project->id,
                'task_description' => 'Lembur pengawasan cor lapangan',
                'latitude' => -6.250000,
                'longitude' => 106.850000,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(1, Overtime::query()->where('user_id', $siteEmp->id)->count());
    }

    public function test_field_employee_only_sees_construction_projects_for_site_visit(): void
    {
        OfficeSetting::current();
        $fieldEmployee = User::factory()->create();
        Employee::factory()->field()->create(['user_id' => $fieldEmployee->id]);
        $officeEmployee = User::factory()->create();
        Employee::factory()->create(['user_id' => $officeEmployee->id]);

        $planningProject = Project::factory()->create();
        $constructionProject = Project::factory()->construction()->create();
        Project::factory()->construction()->create(['status' => 'done']);

        $this->actingAs($fieldEmployee)
            ->get('/attendance')
            ->assertInertia(fn (Assert $page) => $page
                ->has('siteVisitProjects', 1)
                ->where('siteVisitProjects.0.id', $constructionProject->id)
                ->where('siteVisitProjects.0.group', 'lapangan')
                ->has('projects', 1)
                ->where('projects.0.id', $constructionProject->id)
                ->where('auth.workType', 'lapangan'));

        $this->actingAs($officeEmployee)
            ->get('/attendance')
            ->assertInertia(fn (Assert $page) => $page
                ->has('siteVisitProjects', 2)
                ->where('siteVisitProjects.0.id', $constructionProject->id)
                ->where('siteVisitProjects.1.id', $planningProject->id)
                ->where('siteVisitProjects.1.group', 'perencanaan')
                ->has('projects', 1)
                ->where('projects.0.id', $planningProject->id));
    }

    public function test_field_employee_cannot_site_visit_a_planning_only_project(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-25 08:15:00'));
        OfficeSetting::current();
        $fieldEmployee = User::factory()->create();
        Employee::factory()->field()->create(['user_id' => $fieldEmployee->id]);
        $planningProject = Project::factory()->create();
        $constructionProject = Project::factory()->construction()->create();

        $this->actingAs($fieldEmployee)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
                'site_visit_project_id' => $planningProject->id,
                'site_visit_photo' => UploadedFile::fake()->image('site.jpg'),
            ])
            ->assertSessionHas('error');

        $this->assertDatabaseMissing('attendances', ['user_id' => $fieldEmployee->id]);

        $this->actingAs($fieldEmployee)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
                'site_visit_project_id' => $constructionProject->id,
                'site_visit_photo' => UploadedFile::fake()->image('site.jpg'),
            ])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $fieldEmployee->id,
            'site_visit_project_id' => $constructionProject->id,
        ]);
    }

    public function test_field_employee_has_8_hour_target_and_saturday_is_a_working_day(): void
    {
        OfficeSetting::current();
        $fieldEmployee = User::factory()->create();
        Employee::factory()->field()->create(['user_id' => $fieldEmployee->id]);
        $officeEmployee = User::factory()->create();
        Employee::factory()->create(['user_id' => $officeEmployee->id]);
        $constructionProject = Project::factory()->construction()->create();

        // Friday (weekday): 8 hours (08:00-16:00 = 480m) for field worker
        Carbon::setTestNow(Carbon::parse('2026-11-20 08:00:00'));

        $this->actingAs($fieldEmployee)
            ->get('/attendance')
            ->assertInertia(fn (Assert $page) => $page
                ->where('isWeekendToday', false)
                ->where('officeSetting.standard_work_hours', 8)
                ->where('auth.targetWorkHours', 8)
                ->where('auth.targetWorkMinutes', 480));

        // Saturday: working day for field worker with 6-hour target (08:00-14:00 = 360m), weekend for office worker (9 hours = 540m)
        Carbon::setTestNow(Carbon::parse('2026-11-21 08:00:00'));

        $this->actingAs($fieldEmployee)
            ->get('/attendance')
            ->assertInertia(fn (Assert $page) => $page
                ->where('isWeekendToday', false)
                ->where('officeSetting.standard_work_hours', 6)
                ->where('auth.targetWorkHours', 6)
                ->where('auth.targetWorkMinutes', 360));

        $this->actingAs($fieldEmployee)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
                'site_visit_project_id' => $constructionProject->id,
                'site_visit_photo' => UploadedFile::fake()->image('site.jpg'),
            ])
            ->assertSessionHasNoErrors();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $fieldEmployee->id,
            'target_work_minutes' => 360,
            'is_weekend' => false,
        ]);

        // Field worker checks out at 14:00 (after 6 hours on Saturday) -> zero shortage
        Carbon::setTestNow(Carbon::parse('2026-11-21 14:00:00'));
        $this->actingAs($fieldEmployee)
            ->post('/attendance/check-out')
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $fieldEmployee->id,
            'actual_work_minutes' => 360,
            'shortage_minutes' => 0,
        ]);

        // Office worker on Saturday is treated as weekend
        $this->actingAs($officeEmployee)
            ->get('/attendance')
            ->assertInertia(fn (Assert $page) => $page
                ->where('isWeekendToday', true)
                ->where('officeSetting.standard_work_hours', 9));

        // Sunday is off-day for field worker too
        Carbon::setTestNow(Carbon::parse('2026-11-22 08:00:00'));

        $this->actingAs($fieldEmployee)
            ->get('/attendance')
            ->assertInertia(fn (Assert $page) => $page
                ->where('isWeekendToday', true));

        Carbon::setTestNow();
    }

    public function test_office_checkout_requires_office_gps_radius_unless_site_visit_photo_proof_is_submitted(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-25 08:15:00'));
        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
        ]);

        $superAdmin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $superAdmin->id]);

        // Employee checks in at office inside radius
        $this->actingAs($employee)->post('/attendance/check-in', [
            'mode' => 'office',
            'latitude' => -6.1755000,
            'longitude' => 106.8271528,
        ])->assertSessionHas('success');

        // 1. Attempting normal office check-out outside radius (~1.5km away) -> blocked
        $this->actingAs($employee)->post('/attendance/check-out', [
            'simulated_minutes' => 540,
            'latitude' => -6.1900000,
            'longitude' => 106.8271528,
        ])->assertSessionHas('error');

        $attendance = Attendance::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertNull($attendance->check_out_at);

        // 2. Attempting site visit checkout without photo -> validation error
        $this->actingAs($employee)->post('/attendance/check-out', [
            'simulated_minutes' => 540,
            'checkout_site_visit' => true,
            'site_visit_project_id' => $project->id,
        ])->assertSessionHasErrors('site_visit_photo');

        // 3. Site visit checkout WITH project + photo succeeds and enters Pusat Approval
        $photo = UploadedFile::fake()->image('pulang_site_visit.jpg', 640, 480);
        $this->actingAs($employee)->post('/attendance/check-out', [
            'simulated_minutes' => 540,
            'checkout_site_visit' => true,
            'site_visit_project_id' => $project->id,
            'site_visit_photo' => $photo,
            'notes' => 'Selesai survey lokasi Pak Dede',
        ])->assertSessionHas('success');

        $attendance->refresh();
        $this->assertNotNull($attendance->check_out_at);
        $this->assertSame($project->id, $attendance->site_visit_project_id);
        $this->assertSame('pending', $attendance->site_visit_status);
        $this->assertStringStartsWith('/attendance/site-visit-photo/', (string) $attendance->site_visit_photo_url);

        // Clean up uploaded test file
        $uploadedPath = storage_path('app/private/site-visits/'.basename((string) $attendance->site_visit_photo_url));
        if (file_exists($uploadedPath)) {
            @unlink($uploadedPath);
        }

        // Verify it appears in Super Admin's Pusat Approval -> Site Visit tab
        $this->actingAs($superAdmin)
            ->get('/attendance/approvals')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('counts.site_visit_pending', 1)
                ->has('siteVisits', 1)
            );
    }

    public function test_split_checkout_and_overtime_requires_exceeded_work_hours_and_office_gps_radius(): void
    {
        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
        ]);

        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        // Checked in at 08:00; currently 10:30 (only 2.5 hours, not yet forgotten checkout)
        $this->travelTo(Carbon::today()->setTime(10, 30));
        Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => Carbon::today()->setTime(8, 0),
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        // 1. Blocked before regular work hours are met
        $this->actingAs($employee)
            ->post('/attendance/checkout-and-overtime', [
                'project_id' => $project->id,
                'task_description' => 'Terlalu cepat lembur',
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('error');

        // 2. Travel to 19:00 (forgot checkout) but outside office radius -> blocked
        $this->travelTo(Carbon::today()->setTime(19, 0));
        $this->actingAs($employee)
            ->post('/attendance/checkout-and-overtime', [
                'project_id' => $project->id,
                'task_description' => 'Lembur dari luar kantor',
                'latitude' => -6.1900000,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('error');

        // 3. At 19:00 AND inside office radius -> allowed
        $this->actingAs($employee)
            ->post('/attendance/checkout-and-overtime', [
                'project_id' => $project->id,
                'task_description' => 'Lembur di studio setelah lupa checkout',
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        $this->assertDatabaseHas('overtimes', [
            'user_id' => $employee->id,
            'project_id' => $project->id,
            'status' => 'active',
        ]);
    }

    public function test_approving_check_in_only_adjustment_does_not_auto_checkout_employee(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();

        $attendance = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'check_in_at' => Carbon::today()->setTime(9, 30),
            'check_out_at' => null,
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        // Even if client accidentally submits adjusted_check_out_time on a check_in-only request
        $this->actingAs($employee)
            ->post('/attendance/adjustment', [
                'adjustment_type' => 'check_in',
                'date' => Carbon::today()->format('Y-m-d'),
                'adjusted_check_in_time' => '08:00',
                'adjusted_check_out_time' => '17:00',
                'notes' => 'Lupa absen masuk jam 8',
            ])
            ->assertRedirect();

        $attendance->refresh();
        $this->assertNull($attendance->adjusted_check_out_at);

        $this->actingAs($admin)
            ->patch("/attendance/approvals/adjustment/{$attendance->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $attendance->refresh();
        $this->assertSame('08:00', $attendance->check_in_at->format('H:i'));
        $this->assertNull($attendance->check_out_at);
        $this->assertNull($attendance->actual_work_minutes);
    }

    public function test_super_admin_receives_live_pending_approval_count_in_sidebar_badges(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $regularAdmin = User::factory()->admin()->create();
        $employee = User::factory()->create();

        // 1 pending adjustment + 1 pending leave = 2 pending approvals
        Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->format('Y-m-d'),
            'mode' => 'office',
            'adjustment_type' => 'check_in',
            'adjustment_status' => 'pending',
            'status' => 'hadir',
        ]);

        LeaveRequest::query()->create([
            'user_id' => $employee->id,
            'type' => 'izin',
            'start_date' => Carbon::today()->format('Y-m-d'),
            'end_date' => Carbon::today()->format('Y-m-d'),
            'total_days' => 1,
            'reason' => 'Keperluan keluarga',
            'status' => 'pending',
        ]);

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('sidebarBadges.approvals', 2)
            );

        // Regular Admin does not see approval badge count
        $this->actingAs($regularAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('sidebarBadges.approvals', 0)
            );
    }

    public function test_office_checkin_and_checkout_are_blocked_when_browser_gps_is_denied(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-25 08:15:00'));
        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
        ]);

        $employee = User::factory()->create();

        // 1. Check-in office WITHOUT GPS coordinates (browser denied location) -> blocked!
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
            ])
            ->assertSessionHas('error');

        $this->assertDatabaseCount('attendances', 0);

        // 2. Check-in office WITH valid GPS inside radius -> succeeds
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        // 3. Check-out office WITHOUT GPS coordinates (browser denied location) -> blocked!
        $this->actingAs($employee)
            ->post('/attendance/check-out', [
                'simulated_minutes' => 540,
            ])
            ->assertSessionHas('error');

        $attendance = Attendance::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertNull($attendance->check_out_at);
    }

    public function test_employee_cannot_re_checkin_after_already_checking_out_today(): void
    {
        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
        ]);

        $employee = User::factory()->create();
        $checkInTime = Carbon::today()->setTime(8, 11);
        $checkOutTime = Carbon::today()->setTime(17, 11);

        $attendance = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today(),
            'mode' => 'office',
            'check_in_at' => $checkInTime,
            'check_out_at' => $checkOutTime,
            'work_minutes' => 540,
            'shortage_minutes' => 0,
            'status' => 'hadir',
        ]);

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('error');

        $attendance->refresh();
        $this->assertSame('08:11', $attendance->check_in_at->format('H:i'));
        $this->assertSame('17:11', $attendance->check_out_at->format('H:i'));
    }

    public function test_wfh_requires_super_admin_pre_approval_and_allows_remote_checkin_checkout(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-25 08:15:00'));

        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
        ]);

        $superAdmin = User::factory()->create(['role' => 'super_admin']);
        $employee = User::factory()->create(['role' => 'employee']);

        // 1. Cannot check-in WFH without approved WFH request
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'wfh',
            ])
            ->assertSessionHas('error');

        $this->assertDatabaseCount('attendances', 0);

        // 2. Employee submits WFH request -> still pending, cannot check-in WFH yet
        $this->actingAs($employee)
            ->post('/attendance/leave-requests', [
                'type' => 'wfh',
                'start_date' => '2026-11-25',
                'end_date' => '2026-11-25',
                'reason' => 'Menunggu teknisi listrik di rumah sambil menyelesaikan DED',
            ])
            ->assertSessionHas('success');

        $wfhRequest = LeaveRequest::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertSame('wfh', $wfhRequest->type);
        $this->assertSame('pending', $wfhRequest->status);

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'wfh',
            ])
            ->assertSessionHas('error');

        // 3. Super Admin approves WFH -> does NOT auto-lock day as non-working leave!
        $this->actingAs($superAdmin)
            ->patch("/attendance/approvals/leave/{$wfhRequest->id}", [
                'action' => 'approve',
            ])
            ->assertSessionHas('success');

        $this->assertDatabaseCount('attendances', 0);

        // 4. Employee checks in WFH from home (far outside 100m office radius) -> succeeds!
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'wfh',
                'latitude' => -6.9174639,
                'longitude' => 107.6191228,
                'notes' => 'Fokus revisi gambar denah & tampak',
            ])
            ->assertSessionHas('success');

        $attendance = Attendance::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertSame('wfh', $attendance->mode);
        $this->assertSame('hadir', $attendance->status);
        $this->assertSame(540, $attendance->target_work_minutes);

        // 5. Employee checks out WFH after 9 hours without office GPS lock -> succeeds as 'hadir'!
        Carbon::setTestNow(Carbon::parse('2026-11-25 17:20:00'));

        $this->actingAs($employee)
            ->post('/attendance/check-out', [
                'simulated_minutes' => 545,
            ])
            ->assertSessionHas('success');

        $attendance->refresh();
        $this->assertNotNull($attendance->check_out_at);
        $this->assertSame('hadir', $attendance->status);
        $this->assertSame(0, $attendance->shortage_minutes);

        Carbon::setTestNow();
    }

    public function test_employee_cannot_check_in_before_8_am_and_can_check_in_at_8_am_sharp(): void
    {
        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
            'standard_work_hours' => 9,
        ]);

        $employee = User::factory()->create();

        // 1. At 07:35:00 WIB -> allowed! Recorded check-in stays 07:35, but work starts counting at 08:00 WIB
        Carbon::setTestNow(Carbon::parse('2026-11-25 07:35:00'));

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        $att = Attendance::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertSame('07:35', $att->check_in_at->format('H:i'));
        $this->assertSame('08:00', $att->effectiveCheckInAt()->format('H:i'));

        // At 07:45 WIB (still before 08:00), elapsed_seconds must remain 0
        Carbon::setTestNow(Carbon::parse('2026-11-25 07:45:00'));
        $this->actingAs($employee)
            ->get('/attendance')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('todayAttendance.elapsed_seconds', 0)
                ->where('auth.secondsUntilCheckInOpen', 0)
            );

        // 2. Checking out at 16:35 WIB (9h from 07:35, but only 8h35m from 08:00) -> 25m shortage!
        Carbon::setTestNow(Carbon::parse('2026-11-25 16:35:00'));
        $this->actingAs($employee)
            ->post('/attendance/check-out', [
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        $att->refresh();
        $this->assertSame(515, $att->actual_work_minutes);
        $this->assertSame(25, $att->shortage_minutes);
        $this->assertSame('kurang_jam', $att->status);

        // 3. Another employee checks in at 07:35 and checks out at 17:00 WIB -> full 9h (540m), 0 shortage!
        $employee2 = User::factory()->create();
        Carbon::setTestNow(Carbon::parse('2026-11-25 07:35:00'));
        $this->actingAs($employee2)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        Carbon::setTestNow(Carbon::parse('2026-11-25 17:00:00'));
        $this->actingAs($employee2)
            ->post('/attendance/check-out', [
                'latitude' => -6.1754500,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        $att2 = Attendance::query()->where('user_id', $employee2->id)->firstOrFail();
        $this->assertSame(540, $att2->actual_work_minutes);
        $this->assertSame(0, $att2->shortage_minutes);
        $this->assertSame('hadir', $att2->status);

        Carbon::setTestNow();
    }

    public function test_exact_target_checkout_time_never_triggers_shortage_due_to_checkin_seconds(): void
    {
        OfficeSetting::query()->updateOrCreate([], [
            'office_name' => 'RIM Studio',
            'latitude' => -6.1753924,
            'longitude' => 106.8271528,
            'radius_meters' => 100,
            'standard_work_hours' => 9,
        ]);

        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();

        // 1. Confirm past checkout with exact HH:MM target (check-in 08:15:37 -> input 17:15 -> 540 mins, 0 shortage)
        Carbon::setTestNow(Carbon::parse('2026-12-03 09:00:00'));

        $pastUnclosed = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => '2026-12-02',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-12-02 08:15:37'),
            'check_out_at' => null,
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        $this->actingAs($employee)
            ->post('/attendance/confirm-checkout', [
                'attendance_id' => $pastUnclosed->id,
                'check_out_time' => '17:15',
            ])
            ->assertSessionHas('success');

        $pastUnclosed->refresh();
        $this->assertSame(540, $pastUnclosed->actual_work_minutes);
        $this->assertSame(0, $pastUnclosed->shortage_minutes);
        $this->assertSame('hadir', $pastUnclosed->status);

        // 2. Approved checkout adjustment with exact HH:MM target (check-in 08:20:48 -> adjusted 17:20 -> 540 mins, 0 shortage)
        $adjustedAtt = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => '2026-12-01',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-12-01 08:20:48'),
            'target_work_minutes' => 540,
            'adjustment_type' => 'check_out',
            'adjustment_status' => 'pending',
            'adjusted_check_out_at' => Carbon::parse('2026-12-01 17:20:00'),
            'status' => 'hadir',
        ]);

        $this->actingAs($admin)
            ->patch("/attendance/approvals/adjustment/{$adjustedAtt->id}", [
                'action' => 'approve',
            ])
            ->assertSessionHas('success');

        $adjustedAtt->refresh();
        $this->assertSame(540, $adjustedAtt->actual_work_minutes);
        $this->assertSame(0, $adjustedAtt->shortage_minutes);
        $this->assertSame('hadir', $adjustedAtt->status);

        // 3. Live check-out at exact target minute (check-in 08:10:45 -> check-out 17:10:05 -> 540 mins, 0 shortage)
        $todayAtt = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => '2026-12-03',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-12-03 08:10:45'),
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        Carbon::setTestNow(Carbon::parse('2026-12-03 17:10:05'));

        $this->actingAs($employee)
            ->post('/attendance/check-out', [
                'latitude' => -6.1753924,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        $todayAtt->refresh();
        $this->assertSame(540, $todayAtt->actual_work_minutes);
        $this->assertSame(0, $todayAtt->shortage_minutes);
        $this->assertSame('hadir', $todayAtt->status);

        // 4. Checking out genuinely 1 minute early (08:10:45 -> 17:09:55) still flags 1 minute shortage
        $employee2 = User::factory()->create();
        $earlyAtt = Attendance::query()->create([
            'user_id' => $employee2->id,
            'date' => '2026-12-03',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-12-03 08:10:45'),
            'target_work_minutes' => 540,
            'status' => 'hadir',
        ]);

        Carbon::setTestNow(Carbon::parse('2026-12-03 17:09:55'));

        $this->actingAs($employee2)
            ->post('/attendance/check-out', [
                'latitude' => -6.1753924,
                'longitude' => 106.8271528,
            ])
            ->assertSessionHas('success');

        $earlyAtt->refresh();
        $this->assertSame(539, $earlyAtt->actual_work_minutes);
        $this->assertSame(1, $earlyAtt->shortage_minutes);
        $this->assertSame('kurang_jam', $earlyAtt->status);

        Carbon::setTestNow();
    }

    public function test_field_worker_site_visit_auto_approves_and_compresses_photo_to_webp_while_office_worker_stays_pending(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-03 08:30:00'));

        $admin = User::factory()->superAdmin()->create();
        $fieldWorker = User::factory()->create();
        Employee::factory()->for($fieldWorker)->create([
            'work_type' => 'lapangan',
        ]);

        $officeWorker = User::factory()->create();
        Employee::factory()->for($officeWorker)->create([
            'work_type' => 'kantor',
        ]);

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
        ]);

        // 1. Field worker checks in site visit -> auto-approved + compressed to WebP
        $this->actingAs($fieldWorker)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
                'site_visit_project_id' => $project->id,
                'site_visit_photo' => UploadedFile::fake()->image('lapangan.jpg', 1600, 1200),
                'latitude' => -6.9175,
                'longitude' => 107.6191,
                'notes' => 'Pengawasan cor sloof',
            ])
            ->assertSessionHas('success');

        $fieldAtt = Attendance::query()->where('user_id', $fieldWorker->id)->firstOrFail();
        $this->assertSame('approved', $fieldAtt->site_visit_status);
        $this->assertNotNull($fieldAtt->approved_at);
        $this->assertNotNull($fieldAtt->site_visit_photo_url);

        $fieldFilename = basename((string) parse_url((string) $fieldAtt->site_visit_photo_url, PHP_URL_PATH));
        $fieldFilePath = storage_path("app/private/site-visits/{$fieldFilename}");
        $this->assertFileExists($fieldFilePath);
        if (function_exists('imagewebp')) {
            $this->assertStringEndsWith('.webp', $fieldFilename);
        }

        // 2. Office worker checks in site visit -> stays pending for Pusat Approval
        $this->actingAs($officeWorker)
            ->post('/attendance/check-in', [
                'mode' => 'site_visit',
                'site_visit_project_id' => $project->id,
                'site_visit_photo' => UploadedFile::fake()->image('survey.jpg', 1200, 900),
                'notes' => 'Survey lapangan',
            ])
            ->assertSessionHas('success');

        $officeAtt = Attendance::query()->where('user_id', $officeWorker->id)->firstOrFail();
        $this->assertSame('pending', $officeAtt->site_visit_status);
        $this->assertNull($officeAtt->approved_at);

        $officeFilename = basename((string) parse_url((string) $officeAtt->site_visit_photo_url, PHP_URL_PATH));
        $officeFilePath = storage_path("app/private/site-visits/{$officeFilename}");
        $this->assertFileExists($officeFilePath);

        // Cleanup test files
        @unlink($fieldFilePath);
        @unlink($officeFilePath);
        Carbon::setTestNow();
    }

    public function test_prune_site_visit_photos_command_removes_old_files_and_keeps_recent_and_records(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-03 02:30:00'));

        $employee = User::factory()->create();
        $dir = storage_path('app/private/site-visits');
        if (! is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        $oldName = 'test-old-'.uniqid().'.webp';
        $recentName = 'test-recent-'.uniqid().'.webp';
        $oldPath = "{$dir}/{$oldName}";
        $recentPath = "{$dir}/{$recentName}";
        file_put_contents($oldPath, 'old-photo');
        file_put_contents($recentPath, 'recent-photo');

        $oldAtt = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->subDays(65)->format('Y-m-d'),
            'mode' => 'site_visit',
            'status' => 'site_visit',
            'site_visit_status' => 'approved',
            'site_visit_photo_url' => route('attendance.site-visit-photo', ['filename' => $oldName], false),
        ]);

        $recentAtt = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => Carbon::today()->subDays(10)->format('Y-m-d'),
            'mode' => 'site_visit',
            'status' => 'site_visit',
            'site_visit_status' => 'approved',
            'site_visit_photo_url' => route('attendance.site-visit-photo', ['filename' => $recentName], false),
        ]);

        $this->artisan('attendance:prune-site-visit-photos', ['--days' => 60])
            ->assertExitCode(0);

        // Old physical file deleted & URL cleared, record preserved
        $this->assertFileDoesNotExist($oldPath);
        $oldAtt->refresh();
        $this->assertNull($oldAtt->site_visit_photo_url);
        $this->assertSame('site_visit', $oldAtt->status);

        // Recent file & URL untouched
        $this->assertFileExists($recentPath);
        $recentAtt->refresh();
        $this->assertNotNull($recentAtt->site_visit_photo_url);

        @unlink($recentPath);
        Carbon::setTestNow();
    }

    public function test_recalculate_shortages_command_repairs_historical_seconds_bug_without_touching_genuine_shortages(): void
    {
        $employee = User::factory()->create();

        // 1. Historical buggy record: 08:36:47 -> 17:36:00 was stored as 539 min / 1 min shortage / kurang_jam
        $buggyRecord = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => '2026-11-19',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-11-19 08:36:47'),
            'check_out_at' => Carbon::parse('2026-11-19 17:36:00'),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 539,
            'shortage_minutes' => 1,
            'status' => 'kurang_jam',
        ]);

        // 2. Genuine early checkout: 08:30:00 -> 16:30:00 (480 min / 60 min shortage) must remain untouched
        $genuineShortage = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => '2026-11-18',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-11-18 08:30:00'),
            'check_out_at' => Carbon::parse('2026-11-18 16:30:00'),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 480,
            'shortage_minutes' => 60,
            'status' => 'kurang_jam',
        ]);

        $this->artisan('attendance:recalculate-shortages')
            ->assertExitCode(0);

        $buggyRecord->refresh();
        $this->assertSame(540, $buggyRecord->actual_work_minutes);
        $this->assertSame(0, $buggyRecord->shortage_minutes);
        $this->assertSame('hadir', $buggyRecord->status);

        $genuineShortage->refresh();
        $this->assertSame(480, $genuineShortage->actual_work_minutes);
        $this->assertSame(60, $genuineShortage->shortage_minutes);
        $this->assertSame('kurang_jam', $genuineShortage->status);
    }

    public function test_monitoring_and_csv_export_exclude_super_admin(): void
    {
        $superAdmin = User::factory()->superAdmin()->create(['name' => 'Admin RIM']);
        $regularAdmin = User::factory()->admin()->create(['name' => 'Hilma Admin']);
        $staff = User::factory()->create(['name' => 'Syifa Arsitek']);

        $this->actingAs($superAdmin)
            ->get(route('attendance.monitoring'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->where('todayTracker.total_team', 2)
                ->has('monthlyRecap', 2)
                ->where('monthlyRecap', fn ($rows) => collect($rows)->pluck('user_id')->doesntContain($superAdmin->id)
                    && collect($rows)->pluck('user_id')->contains($regularAdmin->id)
                    && collect($rows)->pluck('user_id')->contains($staff->id))
                ->where('employees', fn ($rows) => collect($rows)->pluck('id')->doesntContain($superAdmin->id))
            );

        $csvResponse = $this->actingAs($superAdmin)->get(route('attendance.monitoring.export'));
        $csvResponse->assertOk();
        $csv = $csvResponse->streamedContent();
        $this->assertStringNotContainsString('Admin RIM', $csv);
        $this->assertStringContainsString('Hilma Admin', $csv);
        $this->assertStringContainsString('Syifa Arsitek', $csv);
    }

    public function test_monitoring_returns_exact_overtime_rate_and_amount_for_whatsapp_recap(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $staff = User::factory()->create(['name' => 'Reza Hardi']);
        Employee::factory()->create([
            'user_id' => $staff->id,
            'position' => 'Site Supervisor',
            'overtime_rate_per_hour' => 30000,
        ]);

        Overtime::query()->create([
            'user_id' => $staff->id,
            'start_at' => Carbon::today()->setTime(18, 0),
            'end_at' => Carbon::today()->setTime(20, 30),
            'duration_minutes' => 150,
            'source' => 'manual',
            'task_description' => 'Pengawasan pengecoran lantai 2',
            'status' => 'approved',
        ]);

        $this->actingAs($superAdmin)
            ->get(route('attendance.monitoring', [
                'month' => Carbon::today()->month,
                'year' => Carbon::today()->year,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->where('monthlyRecap.0.user_id', $staff->id)
                ->where('monthlyRecap.0.overtime_minutes', 150)
                ->where('monthlyRecap.0.overtime_hours', 2.5)
                ->where('monthlyRecap.0.overtime_rate_per_hour', 30000)
                ->where('monthlyRecap.0.overtime_amount', 75000)
            );
    }

    public function test_employee_can_submit_izin_terlambat_without_locking_checkin_or_consuming_leave_quota(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-10 08:15:00'));
        $office = OfficeSetting::current();
        $employee = User::factory()->create();

        // Missing estimated_arrival_time should fail validation
        $this->actingAs($employee)
            ->post(route('attendance.leave.store'), [
                'type' => 'izin_terlambat',
                'start_date' => '2026-11-10',
                'reason' => 'Antar keluarga ke klinik pagi',
            ])
            ->assertSessionHasErrors('estimated_arrival_time');

        // Valid submission succeeds
        $this->actingAs($employee)
            ->post(route('attendance.leave.store'), [
                'type' => 'izin_terlambat',
                'start_date' => '2026-11-10',
                'estimated_arrival_time' => '09:30',
                'reason' => 'Antar keluarga ke klinik pagi',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('leave_requests', [
            'user_id' => $employee->id,
            'type' => 'izin_terlambat',
            'start_date' => '2026-11-10 00:00:00',
            'end_date' => '2026-11-10 00:00:00',
            'estimated_arrival_time' => '09:30',
            'total_days' => 1,
            'status' => 'pending',
        ]);

        // Duplicate late permit on the same date is rejected cleanly
        $this->actingAs($employee)
            ->post(route('attendance.leave.store'), [
                'type' => 'izin_terlambat',
                'start_date' => '2026-11-10',
                'estimated_arrival_time' => '10:00',
                'reason' => 'Pengajuan ganda',
            ])
            ->assertSessionHas('error');

        // Shared props show todayLatePermit and do NOT lock check-in or reduce annual leave quota
        $this->actingAs($employee)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.hasLeaveToday', false)
                ->where('auth.todayLatePermit.estimated_arrival_time', '09:30')
                ->where('auth.todayLatePermit.status', 'pending')
                ->where('leaveQuota.used_days', 0)
            );

        // Employee can still check in normally when arriving late
        Carbon::setTestNow(Carbon::parse('2026-11-10 09:30:00'));
        $this->actingAs($employee)
            ->post(route('attendance.check-in'), [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('attendances', [
            'user_id' => $employee->id,
            'mode' => 'office',
            'status' => 'hadir',
        ]);

        Carbon::setTestNow();
    }

    public function test_super_admin_approving_izin_terlambat_as_accumulate_offsets_shortage_within_same_month_and_resets_next_month(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-10 08:30:00'));
        $office = OfficeSetting::current();
        $superAdmin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();

        $latePermit = LeaveRequest::query()->create([
            'user_id' => $employee->id,
            'type' => 'izin_terlambat',
            'start_date' => '2026-11-10',
            'end_date' => '2026-11-10',
            'estimated_arrival_time' => '09:00',
            'total_days' => 1,
            'reason' => 'Ban motor bocor di jalan',
            'status' => 'pending',
        ]);

        // Super Admin approves as accumulate (must NOT lock attendance)
        $this->actingAs($superAdmin)
            ->patch(route('attendance.approvals.leave', $latePermit), [
                'action' => 'approve',
                'late_compensation_mode' => 'accumulate',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('leave_requests', [
            'id' => $latePermit->id,
            'status' => 'approved',
            'late_compensation_mode' => 'accumulate',
        ]);
        $this->assertSame(0, Attendance::query()->where('user_id', $employee->id)->count());

        // Day 1 (Nov 10): arrives 09:00, leaves at normal 17:00 => 480m worked, 60m shortage
        Carbon::setTestNow(Carbon::parse('2026-11-10 09:00:00'));
        $this->actingAs($employee)->post(route('attendance.check-in'), [
            'mode' => 'office',
            'latitude' => $office->latitude,
            'longitude' => $office->longitude,
        ]);

        Carbon::setTestNow(Carbon::parse('2026-11-10 17:00:00'));
        $this->actingAs($employee)->post(route('attendance.check-out'), [
            'latitude' => $office->latitude,
            'longitude' => $office->longitude,
        ]);

        $this->assertDatabaseHas('attendances', [
            'user_id' => $employee->id,
            'actual_work_minutes' => 480,
            'shortage_minutes' => 60,
            'status' => 'kurang_jam',
        ]);

        // Day 2 & Day 3: works 08:00 -> 17:30 (+30m surplus each day = +60m total)
        foreach (['2026-11-11', '2026-11-12'] as $dateStr) {
            Attendance::query()->create([
                'user_id' => $employee->id,
                'date' => $dateStr,
                'mode' => 'office',
                'is_weekend' => false,
                'check_in_at' => Carbon::parse("{$dateStr} 08:00:00"),
                'check_out_at' => Carbon::parse("{$dateStr} 17:30:00"),
                'target_work_minutes' => 540,
                'actual_work_minutes' => 570,
                'shortage_minutes' => 0,
                'status' => 'hadir',
            ]);
        }

        // Balance in November is fully paid off (raw 60, surplus 60, offset 60, net 0)
        Carbon::setTestNow(Carbon::parse('2026-11-12 18:00:00'));
        $this->actingAs($employee)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('monthlyHourBalance.raw_shortage_minutes', 60)
                ->where('monthlyHourBalance.surplus_minutes', 60)
                ->where('monthlyHourBalance.offset_minutes', 60)
                ->where('monthlyHourBalance.net_shortage_minutes', 0)
                ->where('monthlyHourBalance.late_permit_count', 1)
            );

        // Next month (December) resets automatically to 0
        Carbon::setTestNow(Carbon::parse('2026-12-01 09:00:00'));
        $this->actingAs($employee)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('monthlyHourBalance.raw_shortage_minutes', 0)
                ->where('monthlyHourBalance.surplus_minutes', 0)
                ->where('monthlyHourBalance.net_shortage_minutes', 0)
                ->where('monthlyHourBalance.late_permit_count', 0)
            );

        Carbon::setTestNow();
    }

    public function test_super_admin_approving_izin_terlambat_as_excused_counts_hours_from_eight_am_and_recalculates_retroactively(): void
    {
        $office = OfficeSetting::current();
        $superAdmin = User::factory()->superAdmin()->create();
        $employeeA = User::factory()->create();
        $employeeB = User::factory()->create();

        // Case A: Approved as excused BEFORE checkout
        Carbon::setTestNow(Carbon::parse('2026-11-16 09:30:00'));
        $permitA = LeaveRequest::query()->create([
            'user_id' => $employeeA->id,
            'type' => 'izin_terlambat',
            'start_date' => '2026-11-16',
            'end_date' => '2026-11-16',
            'estimated_arrival_time' => '09:30',
            'total_days' => 1,
            'reason' => 'Kontrol dokter gigi pagi',
            'status' => 'pending',
        ]);

        $this->actingAs($superAdmin)
            ->patch(route('attendance.approvals.leave', $permitA), [
                'action' => 'approve',
                'late_compensation_mode' => 'excused',
            ])
            ->assertRedirect();

        $this->actingAs($employeeA)->post(route('attendance.check-in'), [
            'mode' => 'office',
            'latitude' => $office->latitude,
            'longitude' => $office->longitude,
        ]);

        Carbon::setTestNow(Carbon::parse('2026-11-16 17:00:00'));
        $this->actingAs($employeeA)->post(route('attendance.check-out'), [
            'latitude' => $office->latitude,
            'longitude' => $office->longitude,
        ]);

        $this->assertDatabaseHas('attendances', [
            'user_id' => $employeeA->id,
            'actual_work_minutes' => 540,
            'shortage_minutes' => 0,
            'status' => 'hadir',
        ]);

        // Case B: Employee already checked out first (shortage recorded), then Super Admin approves as excused
        $attB = Attendance::query()->create([
            'user_id' => $employeeB->id,
            'date' => '2026-11-16',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-11-16 09:30:00'),
            'check_out_at' => Carbon::parse('2026-11-16 17:00:00'),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 450,
            'shortage_minutes' => 90,
            'status' => 'kurang_jam',
        ]);

        $permitB = LeaveRequest::query()->create([
            'user_id' => $employeeB->id,
            'type' => 'izin_terlambat',
            'start_date' => '2026-11-16',
            'end_date' => '2026-11-16',
            'estimated_arrival_time' => '09:30',
            'total_days' => 1,
            'reason' => 'Urusan darurat keluarga',
            'status' => 'pending',
        ]);

        $this->actingAs($superAdmin)
            ->patch(route('attendance.approvals.leave', $permitB), [
                'action' => 'approve',
                'late_compensation_mode' => 'excused',
            ])
            ->assertRedirect();

        $attB->refresh();
        $this->assertSame(540, $attB->actual_work_minutes);
        $this->assertSame(0, $attB->shortage_minutes);
        $this->assertSame('hadir', $attB->status);

        Carbon::setTestNow();
    }

    public function test_monitoring_displays_today_late_permits_and_accumulated_shortage_balance(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-11-18 09:00:00'));
        $superAdmin = User::factory()->superAdmin()->create();
        $staff = User::factory()->create(['name' => 'Alief Arsitek']);

        LeaveRequest::query()->create([
            'user_id' => $staff->id,
            'type' => 'izin_terlambat',
            'start_date' => '2026-11-18',
            'end_date' => '2026-11-18',
            'estimated_arrival_time' => '09:30',
            'late_compensation_mode' => 'accumulate',
            'total_days' => 1,
            'reason' => 'Antar anak sekolah',
            'status' => 'approved',
        ]);

        // 90m shortage on Nov 16, partially offset by 30m surplus on Nov 17 => net 60m
        Attendance::query()->create([
            'user_id' => $staff->id,
            'date' => '2026-11-16',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-11-16 09:30:00'),
            'check_out_at' => Carbon::parse('2026-11-16 17:00:00'),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 450,
            'shortage_minutes' => 90,
            'status' => 'kurang_jam',
        ]);

        Attendance::query()->create([
            'user_id' => $staff->id,
            'date' => '2026-11-17',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-11-17 08:00:00'),
            'check_out_at' => Carbon::parse('2026-11-17 17:30:00'),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 570,
            'shortage_minutes' => 0,
            'status' => 'hadir',
        ]);

        $this->actingAs($superAdmin)
            ->get(route('attendance.monitoring', ['month' => 11, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->has('todayLatePermits', 1)
                ->where('todayLatePermits.0.user_name', 'Alief Arsitek')
                ->where('todayLatePermits.0.estimated_arrival_time', '09:30')
                ->where('todayLatePermits.0.late_compensation_mode', 'accumulate')
                ->where('monthlyRecap.0.raw_shortage_minutes', 90)
                ->where('monthlyRecap.0.surplus_minutes', 30)
                ->where('monthlyRecap.0.offset_minutes', 30)
                ->where('monthlyRecap.0.net_shortage_minutes', 60)
                ->where('monthlyRecap.0.shortage_minutes', 60)
                ->where('monthlyRecap.0.late_permit_count', 1)
            );

        Carbon::setTestNow();
    }

    public function test_super_admin_can_change_weekend_compensation_option_between_overtime_and_day_off(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create(['name' => 'Avyra Maritza']);
        Employee::factory()->create(['user_id' => $employee->id]);

        $weekendDate = '2026-12-19'; // Saturday
        $exchangeDate = '2026-12-22'; // Tuesday

        $weekendAttendance = Attendance::query()->create([
            'user_id' => $employee->id,
            'date' => $weekendDate,
            'mode' => 'office',
            'is_weekend' => true,
            'compensation_type' => 'overtime',
            'compensation_status' => 'pending',
            'check_in_at' => Carbon::parse("{$weekendDate} 11:33:00"),
            'check_out_at' => Carbon::parse("{$weekendDate} 20:33:00"),
            'target_work_minutes' => 540,
            'actual_work_minutes' => 540,
            'shortage_minutes' => 0,
            'status' => 'hadir',
        ]);

        Overtime::query()->create([
            'attendance_id' => $weekendAttendance->id,
            'user_id' => $employee->id,
            'source' => 'weekend',
            'start_at' => Carbon::parse("{$weekendDate} 11:33:00"),
            'end_at' => Carbon::parse("{$weekendDate} 20:33:00"),
            'duration_minutes' => 540,
            'task_description' => 'Lembur weekend awal',
            'status' => 'pending',
        ]);

        // Regular employee is forbidden
        $this->actingAs($employee)
            ->patch(route('attendance.approvals.weekend-option', $weekendAttendance), [
                'compensation_type' => 'day_off_exchange',
                'exchange_date' => $exchangeDate,
            ])
            ->assertForbidden();

        // Super Admin switches overtime -> day_off_exchange (approved)
        $this->actingAs($superAdmin)
            ->patch(route('attendance.approvals.weekend-option', $weekendAttendance), [
                'compensation_type' => 'day_off_exchange',
                'exchange_date' => $exchangeDate,
                'compensation_status' => 'approved',
                'notes' => 'Disepakati ganti hari Selasa',
            ])
            ->assertRedirect();

        $weekendAttendance->refresh();
        $this->assertSame('day_off_exchange', $weekendAttendance->compensation_type);
        $this->assertSame($exchangeDate, $weekendAttendance->exchange_date?->format('Y-m-d'));
        $this->assertSame('approved', $weekendAttendance->compensation_status);

        // Old weekend Overtime row must be deleted & new Ganti Hari row must be auto-locked
        $this->assertDatabaseMissing('overtimes', [
            'attendance_id' => $weekendAttendance->id,
            'source' => 'weekend',
        ]);
        $this->assertDatabaseHas('attendances', [
            'user_id' => $employee->id,
            'date' => "{$exchangeDate} 00:00:00",
            'status' => 'ganti_hari',
        ]);

        // Super Admin switches back to overtime via Koreksi Absen (manualAdjust)
        $this->actingAs($superAdmin)
            ->post(route('attendance.monitoring.adjust'), [
                'adjust_type' => 'attendance',
                'user_id' => $employee->id,
                'date' => $weekendDate,
                'mode' => 'office',
                'status' => 'hadir',
                'check_in_time' => '10:00',
                'check_out_time' => '18:00',
                'is_weekend' => true,
                'compensation_type' => 'overtime',
                'compensation_status' => 'approved',
                'notes' => 'Koreksi kembali menjadi uang lembur weekend',
            ])
            ->assertRedirect();

        // Old auto-locked Ganti Hari must be removed & approved weekend Overtime must exist
        $this->assertDatabaseMissing('attendances', [
            'user_id' => $employee->id,
            'date' => "{$exchangeDate} 00:00:00",
            'status' => 'ganti_hari',
        ]);
        $this->assertDatabaseHas('overtimes', [
            'attendance_id' => $weekendAttendance->id,
            'source' => 'weekend',
            'status' => 'approved',
            'duration_minutes' => 480,
        ]);
    }

    public function test_monitoring_exposes_employee_payday_schedule_derived_from_join_date(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-21 09:00:00'));

        $superAdmin = User::factory()->superAdmin()->create();
        $latePay = User::factory()->create(['name' => 'Budi Tanggal 25']);
        Employee::factory()->create([
            'user_id' => $latePay->id,
            'join_date' => '2025-03-25',
            'work_type' => 'kantor',
        ]);
        $earlyPay = User::factory()->create(['name' => 'Ani Tanggal 05']);
        Employee::factory()->create([
            'user_id' => $earlyPay->id,
            'join_date' => '2024-06-05',
            'work_type' => 'lapangan',
            'overtime_rate_per_hour' => '0.00',
        ]);

        Overtime::query()->create([
            'user_id' => $earlyPay->id,
            'source' => 'regular',
            'start_at' => Carbon::parse('2026-12-10 19:00:00'),
            'end_at' => Carbon::parse('2026-12-10 21:00:00'),
            'duration_minutes' => 120,
            'task_description' => 'Lembur pengecekan progres',
            'status' => 'approved',
        ]);

        $this->actingAs($superAdmin)
            ->get(route('attendance.monitoring', ['month' => 12, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->has('paydaySchedule', 2)
                ->where('paydaySchedule.0.name', 'Ani Tanggal 05')
                ->where('paydaySchedule.0.payday_day', 5)
                ->where('paydaySchedule.0.payday_status', 'passed')
                ->where('paydaySchedule.0.overtime_hours', 2)
                ->where('paydaySchedule.0.overtime_rate_per_hour', 25000)
                ->where('paydaySchedule.0.overtime_amount', 50000)
                ->where('paydaySchedule.1.name', 'Budi Tanggal 25')
                ->where('paydaySchedule.1.payday_day', 25)
                ->where('paydaySchedule.1.payday_status', 'soon')
                ->where('paydaySchedule.1.payday_days_remaining', 4)
            );

        Carbon::setTestNow();
    }

    public function test_manual_site_visit_adjustment_marks_site_visit_status_approved(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create(['name' => 'Reza Hardi']);

        $this->actingAs($superAdmin)
            ->post(route('attendance.monitoring.adjust'), [
                'adjust_type' => 'attendance',
                'user_id' => $employee->id,
                'date' => '2026-12-17',
                'mode' => 'site_visit',
                'status' => 'site_visit',
                'check_in_time' => '08:00',
                'check_out_time' => '16:00',
                'notes' => 'Sistem mengalami gangguan',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', [
            'user_id' => $employee->id,
            'date' => '2026-12-17 00:00:00',
            'mode' => 'site_visit',
            'status' => 'site_visit',
            'site_visit_status' => 'approved',
        ]);
    }

    public function test_approvals_and_monitoring_include_resolved_employee_photo_urls(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-21 09:00:00'));

        $superAdmin = User::factory()->superAdmin()->create();
        $syifa = User::factory()->create(['name' => 'Syifa Alfira Hasanah']);
        Employee::factory()->create([
            'user_id' => $syifa->id,
            'join_date' => '2024-05-05',
            'work_type' => 'kantor',
        ]);

        $reza = User::factory()->create([
            'name' => 'Reza Hardi',
            'portrait_url' => '/images/team/tim-07-cutout.png',
        ]);
        Employee::factory()->create([
            'user_id' => $reza->id,
            'join_date' => '2024-05-10',
            'work_type' => 'lapangan',
        ]);

        Attendance::query()->create([
            'user_id' => $reza->id,
            'date' => '2026-12-21',
            'mode' => 'site_visit',
            'is_weekend' => false,
            'site_visit_status' => 'pending',
            'check_in_at' => Carbon::parse('2026-12-21 08:15:00'),
            'target_work_minutes' => 480,
            'status' => 'site_visit',
        ]);

        Attendance::query()->create([
            'user_id' => $syifa->id,
            'date' => '2026-12-20',
            'mode' => 'office',
            'is_weekend' => false,
            'check_in_at' => Carbon::parse('2026-12-20 08:00:00'),
            'target_work_minutes' => 540,
            'status' => 'hadir',
            'adjustment_type' => 'check_out',
            'adjustment_status' => 'pending',
            'adjusted_check_out_time' => '17:00',
            'adjustment_reason' => 'Lupa check-out',
        ]);

        LeaveRequest::query()->create([
            'user_id' => $syifa->id,
            'type' => 'izin_terlambat',
            'start_date' => '2026-12-21',
            'end_date' => '2026-12-21',
            'estimated_arrival_time' => '09:30',
            'total_days' => 1,
            'reason' => 'Ban bocor di jalan',
            'status' => 'pending',
        ]);

        Overtime::query()->create([
            'user_id' => $syifa->id,
            'source' => 'regular',
            'start_at' => Carbon::parse('2026-12-19 19:00:00'),
            'end_at' => Carbon::parse('2026-12-19 21:00:00'),
            'duration_minutes' => 120,
            'task_description' => 'Finalisasi gambar kerja',
            'status' => 'approved',
        ]);

        $this->actingAs($superAdmin)
            ->get(route('attendance.approvals'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Approvals')
                ->where('siteVisits.0.user_name', 'Reza Hardi')
                ->where('siteVisits.0.user_photo_url', '/images/team/tim-07-cutout.png')
                ->where('leaveRequests.0.user_name', 'Syifa Alfira Hasanah')
                ->where('leaveRequests.0.user_photo_url', '/images/team/syifa-cutout.png')
                ->where('overtimes.0.user_name', 'Syifa Alfira Hasanah')
                ->where('overtimes.0.user_photo_url', '/images/team/syifa-cutout.png')
                ->where('adjustments.0.user_name', 'Syifa Alfira Hasanah')
                ->where('adjustments.0.user_photo_url', '/images/team/syifa-cutout.png')
            );

        $this->actingAs($superAdmin)
            ->get(route('attendance.monitoring', ['month' => 12, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->where('monthlyRecap.0.name', 'Syifa Alfira Hasanah')
                ->where('monthlyRecap.0.photo_url', '/images/team/syifa-cutout.png')
                ->where('monthlyRecap.1.name', 'Reza Hardi')
                ->where('monthlyRecap.1.photo_url', '/images/team/tim-07-cutout.png')
                ->where('paydaySchedule.0.name', 'Syifa Alfira Hasanah')
                ->where('paydaySchedule.0.photo_url', '/images/team/syifa-cutout.png')
                ->where('paydaySchedule.1.name', 'Reza Hardi')
                ->where('paydaySchedule.1.photo_url', '/images/team/tim-07-cutout.png')
                ->where('todayLatePermits.0.user_photo_url', '/images/team/syifa-cutout.png')
                ->where('recentLogs.0.user_photo_url', '/images/team/tim-07-cutout.png')
                ->where('overtimeLogs.0.user_photo_url', '/images/team/syifa-cutout.png')
                ->where('employees.0.photo_url', '/images/team/syifa-cutout.png')
                ->where('employees.1.photo_url', '/images/team/tim-07-cutout.png')
            );

        Carbon::setTestNow();
    }

    public function test_national_holiday_locks_attendance_and_overtime_while_cuti_bersama_does_not(): void
    {
        $office = OfficeSetting::current();
        $user = User::factory()->create();
        $project = Project::factory()->create();

        // 2026-12-24 is Cuti Bersama Hari Raya Natal -> attendance remains OPEN (no cuti bersama lock)
        Carbon::setTestNow(Carbon::parse('2026-12-24 08:10:00'));

        $this->actingAs($user)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('todayHoliday', null)
                ->where('auth.todayHoliday', null)
            );

        $this->actingAs($user)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('success');

        // 2026-12-25 is Hari Raya Natal (Libur Nasional) -> attendance & overtime are LOCKED
        Carbon::setTestNow(Carbon::parse('2026-12-25 08:10:00'));

        $this->actingAs($user)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('todayHoliday.name', 'Hari Raya Natal')
                ->where('todayHoliday.kind', 'national')
                ->where('auth.todayHoliday.name', 'Hari Raya Natal')
            );

        $this->actingAs($user)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('error');

        $this->assertDatabaseMissing('attendances', [
            'user_id' => $user->id,
            'date' => '2026-12-25 00:00:00',
        ]);

        $this->actingAs($user)
            ->post('/attendance/overtime/start', [
                'project_id' => $project->id,
                'task_description' => 'Coba lembur di hari libur nasional',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('error');

        Carbon::setTestNow();
    }

    public function test_calendar_studio_holiday_automatically_locks_attendance_and_deleting_unlocks_it(): void
    {
        $office = OfficeSetting::current();
        $admin = User::factory()->admin()->create();
        $employee = User::factory()->create();

        // 2026-12-28 (Monday, regular working day)
        Carbon::setTestNow(Carbon::parse('2026-12-28 08:15:00'));

        $this->actingAs($admin)
            ->post(route('calendar.events.store'), [
                'title' => 'Libur Mendadak Studio',
                'type' => 'holiday',
                'start_date' => '2026-12-28',
                'end_date' => '2026-12-29',
            ])
            ->assertRedirect();

        $this->actingAs($employee)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('todayHoliday.name', 'Libur Mendadak Studio')
                ->where('todayHoliday.kind', 'studio')
                ->where('auth.todayHoliday.name', 'Libur Mendadak Studio')
            );

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('error');

        // Second day of the multi-day sudden holiday is also locked
        Carbon::setTestNow(Carbon::parse('2026-12-29 08:15:00'));

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('error');

        $holidayEvent = CalendarEvent::query()->where('type', 'holiday')->firstOrFail();

        $this->actingAs($admin)
            ->delete(route('calendar.events.destroy', $holidayEvent))
            ->assertRedirect();

        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('success');

        Carbon::setTestNow();
    }

    public function test_leave_request_spanning_national_and_calendar_holiday_excludes_holiday_days(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();

        // Add sudden studio holiday on 2026-12-28 (Monday)
        CalendarEvent::query()->create([
            'title' => 'Libur Studio Akhir Tahun',
            'type' => 'holiday',
            'start_at' => Carbon::parse('2026-12-28 00:00:00'),
            'end_at' => Carbon::parse('2026-12-28 23:59:59'),
            'is_all_day' => true,
            'created_by' => $admin->id,
        ]);

        // Range 2026-12-24 (Thu, Cuti Bersama -> workday) .. 2026-12-29 (Tue):
        // Working days: Dec 24 (Thu), Dec 29 (Tue) = 2 days.
        // Excluded: Dec 25 (Libur Nasional), Dec 26 (Sat), Dec 27 (Sun), Dec 28 (Libur Studio).
        $this->actingAs($employee)
            ->post('/attendance/leave-requests', [
                'type' => 'cuti',
                'start_date' => '2026-12-24',
                'end_date' => '2026-12-29',
                'reason' => 'Liburan keluarga akhir tahun',
            ])
            ->assertRedirect();

        $leave = LeaveRequest::query()->where('user_id', $employee->id)->firstOrFail();
        $this->assertSame(2, $leave->total_days);

        $this->actingAs($admin)
            ->patch("/attendance/approvals/leave/{$leave->id}", [
                'action' => 'approve',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('attendances', ['user_id' => $employee->id, 'date' => '2026-12-24 00:00:00', 'status' => 'cuti']);
        $this->assertDatabaseHas('attendances', ['user_id' => $employee->id, 'date' => '2026-12-29 00:00:00', 'status' => 'cuti']);
        $this->assertDatabaseMissing('attendances', ['user_id' => $employee->id, 'date' => '2026-12-25 00:00:00']);
        $this->assertDatabaseMissing('attendances', ['user_id' => $employee->id, 'date' => '2026-12-28 00:00:00']);
    }

    public function test_attendance_index_exposes_national_and_studio_holidays_excluding_cuti_bersama_and_field_worker_flag(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-10 09:00:00'));

        $admin = User::factory()->superAdmin()->create();
        $studioUser = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $studioUser->id,
            'work_type' => 'kantor',
        ]);

        $fieldUser = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $fieldUser->id,
            'work_type' => 'lapangan',
        ]);

        $customHoliday = CalendarEvent::query()->create([
            'title' => 'Libur Dadakan Renovasi Studio',
            'type' => 'holiday',
            'start_at' => Carbon::parse('2026-12-18 00:00:00'),
            'end_at' => Carbon::parse('2026-12-18 23:59:59'),
            'is_all_day' => true,
            'created_by' => $admin->id,
        ]);

        $this->actingAs($studioUser)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Index')
                ->where('isFieldWorker', false)
                ->has('attendanceHolidays.2026-12-25')
                ->where('attendanceHolidays.2026-12-25.kind', 'national')
                ->missing('attendanceHolidays.2026-12-24')
                ->has('attendanceHolidays.2026-12-18')
                ->where('attendanceHolidays.2026-12-18.kind', 'studio')
                ->where('attendanceHolidays.2026-12-18.name', 'Libur Dadakan Renovasi Studio')
                ->where('attendanceHolidays.2026-12-18.event_id', $customHoliday->id)
            );

        $this->actingAs($fieldUser)
            ->get(route('attendance.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Index')
                ->where('isFieldWorker', true)
                ->has('attendanceHolidays.2026-12-25')
                ->missing('attendanceHolidays.2026-12-24')
            );

        Carbon::setTestNow();
    }

    public function test_super_admin_can_create_and_delete_sudden_holiday_from_monitoring_and_locks_checkin(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-12-15 08:00:00'));

        $admin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create();
        $office = OfficeSetting::current();

        // Non-super-admin cannot create or delete sudden holidays
        $this->actingAs($employee)
            ->post(route('attendance.monitoring.holidays.store'), [
                'title' => 'Libur Tidak Sah',
                'start_date' => '2026-12-15',
            ])
            ->assertForbidden();

        // Super admin creates a sudden holiday
        $this->actingAs($admin)
            ->post(route('attendance.monitoring.holidays.store'), [
                'title' => 'Libur Dadakan Operasional',
                'start_date' => '2026-12-15',
                'end_date' => '2026-12-15',
                'description' => 'Cuaca ekstrem',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $event = CalendarEvent::query()
            ->where('type', 'holiday')
            ->where('title', 'Libur Dadakan Operasional')
            ->firstOrFail();

        // Monitoring includes monthHolidays (excluding Cuti Bersama 2026-12-24) and customHolidays
        $this->actingAs($admin)
            ->get(route('attendance.monitoring', ['month' => 12, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Attendance/Monitoring')
                ->has('monthHolidays.2026-12-25')
                ->where('monthHolidays.2026-12-25.kind', 'national')
                ->missing('monthHolidays.2026-12-24')
                ->has('monthHolidays.2026-12-15')
                ->where('monthHolidays.2026-12-15.kind', 'studio')
                ->where('monthHolidays.2026-12-15.event_id', $event->id)
                ->has('customHolidays', 1)
                ->where('customHolidays.0.id', $event->id)
                ->where('customHolidays.0.in_viewed_month', true)
            );

        // Employee check-in is locked on that sudden holiday
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('error');

        // Non-super-admin cannot delete
        $this->actingAs($employee)
            ->delete(route('attendance.monitoring.holidays.destroy', $event))
            ->assertForbidden();

        // Super admin deletes the sudden holiday
        $this->actingAs($admin)
            ->delete(route('attendance.monitoring.holidays.destroy', $event))
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('calendar_events', ['id' => $event->id]);

        // Employee can now check in again
        $this->actingAs($employee)
            ->post('/attendance/check-in', [
                'mode' => 'office',
                'latitude' => (float) $office->latitude,
                'longitude' => (float) $office->longitude,
            ])
            ->assertSessionHas('success');

        Carbon::setTestNow();
    }
}
