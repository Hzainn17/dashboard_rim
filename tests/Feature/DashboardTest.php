<?php

namespace Tests\Feature;

use App\Models\Attendance;
use App\Models\DailyTask;
use App\Models\LeaveRequest;
use App\Models\Overtime;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login(): void
    {
        $response = $this->get('/dashboard');

        $response->assertRedirect('/login');
    }

    public function test_authenticated_user_can_view_dashboard(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->get('/dashboard');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->has('metrics')
            ->has('projects')
            ->has('calendarEvents')
            ->has('activities')
            ->has('officeSetting')
            ->has('projectOptions')
        );
    }

    public function test_dashboard_metrics_match_active_database_records_accurately(): void
    {
        $today = Carbon::today();

        // 1 SuperAdmin (excluded) + 1 Admin + 4 active Employees = 5 active non-super-admin personnel, plus 1 inactive employee (excluded)
        $superAdmin = User::factory()->superAdmin()->create();
        $regularAdmin = User::factory()->admin()->create();
        $employees = User::factory()->count(4)->create();
        $inactive = User::factory()->inactive()->create();

        // All 6 active personnel check in at office today (Super Admin should be excluded from both counts)
        foreach ([$superAdmin, $regularAdmin, ...$employees] as $person) {
            Attendance::factory()->create([
                'user_id' => $person->id,
                'date' => $today->format('Y-m-d'),
                'mode' => 'office',
                'status' => 'hadir',
            ]);
        }

        // Inactive user's attendance should not inflate count
        Attendance::factory()->create([
            'user_id' => $inactive->id,
            'date' => $today->format('Y-m-d'),
            'mode' => 'office',
            'status' => 'hadir',
        ]);

        // 1 active project + 1 survey project (survey should be tracked separately)
        Project::factory()->create([
            'owner_id' => $superAdmin->id,
            'status' => 'ongoing',
            'due_date' => $today->copy()->addDays(3),
        ]);
        Project::factory()->create([
            'owner_id' => $superAdmin->id,
            'status' => 'survey',
            'due_date' => $today->copy()->addDays(2),
        ]);

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('metrics.total_employees', 5)
                ->where('metrics.present_count', 5)
                ->where('metrics.site_visit_count', 0)
                ->where('metrics.active_projects_count', 1)
                ->where('metrics.survey_projects_count', 1)
                ->where('metrics.urgent_projects_count', 1)
            );
    }

    public function test_dashboard_exposes_monthly_hour_balance_and_recent_personal_requests(): void
    {
        $today = Carbon::today();
        $employee = User::factory()->create();
        $otherEmployee = User::factory()->create();

        Attendance::factory()->create([
            'user_id' => $employee->id,
            'date' => $today->format('Y-m-d'),
            'mode' => 'office',
            'is_weekend' => false,
            'status' => 'kurang_jam',
            'target_work_minutes' => 540,
            'actual_work_minutes' => 500,
            'shortage_minutes' => 40,
            'check_in_at' => $today->copy()->setTime(8, 40),
            'check_out_at' => $today->copy()->setTime(17, 0),
        ]);

        LeaveRequest::factory()->create([
            'user_id' => $employee->id,
            'type' => 'izin_terlambat',
            'start_date' => $today->format('Y-m-d'),
            'end_date' => $today->format('Y-m-d'),
            'estimated_arrival_time' => '08:40',
            'late_compensation_mode' => 'accumulate',
            'total_days' => 1,
            'status' => 'approved',
        ]);

        Overtime::factory()->create([
            'user_id' => $employee->id,
            'start_at' => $today->copy()->setTime(18, 0),
            'end_at' => $today->copy()->setTime(19, 30),
            'duration_minutes' => 90,
            'status' => 'pending',
        ]);

        // Another user's request must not leak into this employee's widget
        LeaveRequest::factory()->create([
            'user_id' => $otherEmployee->id,
            'type' => 'cuti',
            'start_date' => $today->format('Y-m-d'),
            'end_date' => $today->format('Y-m-d'),
            'total_days' => 1,
            'status' => 'pending',
        ]);

        $this->actingAs($employee)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('monthlyHourBalance.net_shortage_minutes', 40)
                ->where('monthlyHourBalance.late_permit_count', 1)
                ->where('teamDailyFocusSummary', null)
                ->has('recentPersonalRequests', 2)
            );
    }

    public function test_super_admin_dashboard_receives_team_daily_focus_summary(): void
    {
        $today = Carbon::today();
        $superAdmin = User::factory()->superAdmin()->create();
        $staffWithTasks = User::factory()->create(['name' => 'Alief Arsitek']);
        $staffWithoutTasks = User::factory()->create(['name' => 'Syifa Interior']);

        DailyTask::query()->create([
            'user_id' => $staffWithTasks->id,
            'work_date' => $today->format('Y-m-d'),
            'title' => 'Revisi denah lantai 2',
            'status' => 'review',
            'review_target' => 'owner',
        ]);
        DailyTask::query()->create([
            'user_id' => $staffWithTasks->id,
            'work_date' => $today->format('Y-m-d'),
            'title' => 'Finalisasi render fasad',
            'status' => 'done',
        ]);

        // Super Admin own task (if any) must not be counted inside staff summary
        DailyTask::query()->create([
            'user_id' => $superAdmin->id,
            'work_date' => $today->format('Y-m-d'),
            'title' => 'Internal owner note',
            'status' => 'in_progress',
        ]);

        $this->actingAs($superAdmin)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->has('bentoData.weekly_daily_series', 6)
                ->has('bentoData.project_distribution')
                ->has('bentoData.team_showcase')
                ->where('teamDailyFocusSummary.total_staff_count', 2)
                ->where('teamDailyFocusSummary.staff_with_plan_count', 1)
                ->where('teamDailyFocusSummary.missing_plan_count', 1)
                ->where('teamDailyFocusSummary.total_tasks_count', 2)
                ->where('teamDailyFocusSummary.done_count', 1)
                ->where('teamDailyFocusSummary.review_count', 1)
                ->where('teamDailyFocusSummary.members.0.id', $staffWithTasks->id)
                ->where('teamDailyFocusSummary.members.1.id', $staffWithoutTasks->id)
            );
    }
}
