<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\CalendarEvent;
use App\Models\DailyTask;
use App\Models\OfficeSetting;
use App\Models\Overtime;
use App\Models\Payroll;
use App\Models\PayrollItem;
use App\Models\PlanningQuote;
use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Models\ProjectStage;
use App\Models\ProjectTask;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_register_and_breeze_profile_routes_are_disabled(): void
    {
        $this->get('/register')->assertNotFound();
        $this->post('/register', [
            'name' => 'Intruder',
            'email' => 'intruder@example.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
        ])->assertNotFound();

        $user = User::factory()->create();
        $this->actingAs($user)->get('/profile')->assertNotFound();
        $this->actingAs($user)->patch('/profile', ['name' => 'Hacked'])->assertNotFound();
        $this->actingAs($user)->delete('/profile', ['password' => 'password'])->assertNotFound();
    }

    public function test_non_member_employee_cannot_mutate_another_projects_tasks_stages_or_updates(): void
    {
        $owner = User::factory()->admin()->create();
        $outsider = User::factory()->create(['role' => 'employee']);

        $project = Project::query()->create([
            'name' => 'Proyek Rahasia Klien A',
            'client_name' => 'Klien A',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'owner_id' => $owner->id,
        ]);

        $stage = ProjectStage::query()->create([
            'project_id' => $project->id,
            'name' => 'Konseptual',
            'order' => 1,
            'status' => 'active',
        ]);

        $task = ProjectTask::query()->create([
            'project_id' => $project->id,
            'stage_id' => $stage->id,
            'title' => 'Denah Lantai 1',
            'status' => 'todo',
            'priority' => 'medium',
            'order_column' => 1,
        ]);

        $this->actingAs($outsider)->post(route('projects.tasks.store', $project), [
            'title' => 'Injected Task',
            'status' => 'todo',
            'priority' => 'low',
        ])->assertForbidden();

        $this->actingAs($outsider)->put(route('projects.tasks.update', [$project, $task]), [
            'title' => 'Tampered',
            'status' => 'done',
            'priority' => 'high',
        ])->assertForbidden();

        $this->actingAs($outsider)->patch(route('projects.tasks.update-status', [$project, $task]), [
            'status' => 'done',
        ])->assertForbidden();

        $this->actingAs($outsider)->delete(route('projects.tasks.destroy', [$project, $task]))->assertForbidden();

        $this->actingAs($outsider)->post(route('projects.updates.store', $project), [
            'content' => 'Unauthorized update',
        ])->assertForbidden();

        $this->actingAs($outsider)->post(route('projects.stages.store', $project), [
            'name' => 'Injected Stage',
        ])->assertForbidden();

        $this->actingAs($outsider)->put(route('projects.stages.update', [$project, $stage]), [
            'name' => 'Tampered Stage',
            'status' => 'completed',
        ])->assertForbidden();

        $this->actingAs($outsider)->patch(route('projects.stages.reorder', $project), [
            'stage_ids' => [$stage->id],
        ])->assertForbidden();

        $this->actingAs($outsider)->delete(route('projects.stages.destroy', [$project, $stage]))->assertForbidden();
    }

    public function test_attendance_overtime_and_geofencing_cannot_be_manipulated(): void
    {
        $office = OfficeSetting::current();
        $user = User::factory()->create(['role' => 'employee']);

        // 1. Office check-in without GPS coords (even with distance_meters=0) must be rejected
        $this->actingAs($user)
            ->post(route('attendance.check-in'), [
                'mode' => 'office',
                'distance_meters' => 0,
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseCount('attendances', 0);

        // 2. Confirm checkout cannot overwrite an 'alpha' record
        $alphaAtt = Attendance::query()->create([
            'user_id' => $user->id,
            'date' => Carbon::yesterday(),
            'mode' => 'site_visit',
            'check_in_at' => Carbon::yesterday()->setTime(9, 0),
            'status' => 'alpha',
            'site_visit_status' => 'rejected',
        ]);

        $this->actingAs($user)
            ->post(route('attendance.confirm-checkout'), [
                'attendance_id' => $alphaAtt->id,
                'check_out_time' => '18:00',
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $alphaAtt->refresh();
        $this->assertSame('alpha', $alphaAtt->status);

        // 3. stopOvertime ignores client-supplied duration_minutes and blocks non-active overtime
        $overtime = Overtime::query()->create([
            'user_id' => $user->id,
            'source' => 'regular',
            'start_at' => now()->subMinutes(30),
            'task_description' => 'Render 3D',
            'status' => 'active',
        ]);

        $this->actingAs($user)
            ->post(route('attendance.overtime.stop', $overtime), [
                'duration_minutes' => 9999,
            ])
            ->assertRedirect();

        $overtime->refresh();
        $this->assertSame('pending', $overtime->status);
        $this->assertLessThanOrEqual(35, $overtime->duration_minutes);

        // Stopping again when already pending must not overwrite duration
        $this->actingAs($user)
            ->post(route('attendance.overtime.stop', $overtime), [
                'duration_minutes' => 5000,
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        // 4. Office check-in with valid office coords succeeds
        $this->actingAs($user)
            ->post(route('attendance.check-in'), [
                'mode' => 'office',
                'latitude' => $office->latitude,
                'longitude' => $office->longitude,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');
    }

    public function test_brand_signature_and_stamp_are_not_in_public_webroot(): void
    {
        $this->assertFileDoesNotExist(public_path('rim-signature.png'));
        $this->assertFileDoesNotExist(public_path('rim-stamp.png'));
        $this->assertFileExists(resource_path('assets/brand/rim-signature.png'));
        $this->assertFileExists(resource_path('assets/brand/rim-stamp.png'));
    }

    public function test_calendar_and_daily_task_kanban_sync_enforce_project_authorization(): void
    {
        $owner = User::factory()->admin()->create();
        $outsider = User::factory()->create(['role' => 'employee']);

        $project = Project::query()->create([
            'name' => 'Proyek Privat',
            'client_name' => 'Klien B',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'owner_id' => $owner->id,
        ]);

        // Outsider cannot create calendar event linked to inaccessible project
        $this->actingAs($outsider)->post(route('calendar.events.store'), [
            'title' => 'Meeting Rahasia',
            'type' => 'meeting',
            'start_date' => now()->format('Y-m-d'),
            'end_date' => now()->format('Y-m-d'),
            'project_id' => $project->id,
        ])->assertForbidden();

        // Outsider cannot toggle someone else's field schedule
        $event = CalendarEvent::query()->create([
            'title' => 'Perbaikan Atap',
            'type' => 'field_schedule',
            'start_at' => now(),
            'end_at' => now()->addHour(),
            'created_by' => $owner->id,
            'project_id' => $project->id,
        ]);

        $this->actingAs($outsider)->patch(route('calendar.events.toggle', $event), [
            'is_completed' => true,
        ])->assertForbidden();

        // Outsider cannot sync Kanban card on inaccessible project from DailyTask
        $kanban = ProjectTask::query()->create([
            'project_id' => $project->id,
            'title' => 'Kartu Privat',
            'status' => 'in_progress',
            'priority' => 'medium',
            'order_column' => 1,
        ]);

        $daily = DailyTask::query()->create([
            'user_id' => $outsider->id,
            'project_id' => $project->id,
            'project_task_id' => $kanban->id,
            'work_date' => today(),
            'title' => 'Subtask lama',
            'status' => 'in_progress',
            'assigned_by' => $outsider->id,
        ]);

        $this->actingAs($outsider)->patch(route('daily-tasks.update', $daily), [
            'status' => 'review',
            'sync_kanban_status' => 'review',
        ])->assertForbidden();
    }

    public function test_payroll_bank_csv_escapes_formula_injection(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $employee = User::factory()->create(['name' => '=CMD|"/C calc"!A0']);

        $payroll = Payroll::query()->create([
            'payroll_type' => 'regular',
            'period_month' => 11,
            'period_year' => 2026,
            'period_name' => 'November 2026',
            'start_date' => '2026-11-01',
            'end_date' => '2026-11-30',
            'status' => 'finalized',
            'total_employees' => 1,
            'total_gross' => 5000000,
            'total_deductions' => 0,
            'total_net' => 5000000,
            'generated_by' => $superAdmin->id,
        ]);

        PayrollItem::query()->create([
            'payroll_id' => $payroll->id,
            'user_id' => $employee->id,
            'base_salary' => 5000000,
            'net_salary' => 5000000,
            'bank_name' => 'BCA',
            'bank_account_holder' => '=SUM(1+1)',
            'bank_account_number' => '1234567890',
        ]);

        $response = $this->actingAs($superAdmin)->get(route('payroll.export-bank', $payroll));
        $response->assertOk();
        $csv = $response->streamedContent();

        $this->assertStringContainsString('"\'=CMD|', $csv);
        $this->assertStringContainsString('"\'=SUM(1+1)"', $csv);
    }

    public function test_client_brief_is_locked_after_submission_and_receipt_requires_paid_stage(): void
    {
        $admin = User::factory()->admin()->create();
        $project = Project::query()->create([
            'name' => 'Rumah Klien C',
            'client_name' => 'Klien C',
            'project_type' => 'perencanaan',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        $brief = ProjectClientBrief::query()->create([
            'project_id' => $project->id,
            'token' => 'test-lock-token-12345',
            'fields' => [['key' => 'notes', 'label' => 'Catatan', 'type' => 'text', 'required' => false]],
            'responses' => ['notes' => 'Jawaban asli'],
            'status' => 'submitted',
            'submitted_at' => now(),
        ]);

        // Public resubmission after submitted must be blocked with 403
        $this->post(route('brief.submit', $brief->token), [
            'answers' => ['notes' => 'Ditimpah penyerang'],
        ])->assertForbidden();

        // Planning quote receipt PDF for unpaid stage must be blocked with 422
        $quote = PlanningQuote::query()->create([
            'client_number' => 99,
            'document_kind' => 'main',
            'client_name' => 'PAK UNPAID',
            'project_title' => 'Rumah Unpaid',
            'quote_date' => today(),
            'dp_percent' => 35,
            't1_percent' => 35,
            't2_percent' => 30,
            'subtotal_amount' => 10000000,
            'contract_value' => 10000000,
            'status' => 'progress',
            'created_by' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.receipt', [$quote, 'dp']))
            ->assertStatus(422);
    }
}
