<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\Employee;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ConstructionWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_super_admin_can_access_construction_dashboard_with_field_projects_and_financials(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();

        Project::factory()->create([
            'name' => 'Renovasi Villa Lembang',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'progress_percent' => 65,
            'estimated_budget' => 850000000,
            'owner_id' => $superAdmin->id,
        ]);

        // Planning-only project must not appear in RIM Konstruksi
        Project::factory()->create([
            'name' => 'Desain Rumah Minimalis',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'owner_id' => $superAdmin->id,
        ]);

        $this->actingAs($superAdmin)
            ->get(route('construction.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Index')
                ->where('canViewFinancials', true)
                ->where('stats.total_projects', 1)
                ->where('stats.in_progress_count', 1)
                ->where('stats.avg_progress_rate', 65)
                ->has('projects', 1)
                ->where('projects.0.name', 'Renovasi Villa Lembang')
                ->has('kpiSparklines.portfolio', 6)
                ->has('kpiSparklines.cash', 6)
                ->has('kpiSparklines.receivable', 6)
                ->has('kpiSparklines.profit', 6)
                ->has('cashflow12m', 12)
            );
    }

    public function test_regular_admin_can_access_construction_dashboard_with_financials(): void
    {
        $admin = User::factory()->admin()->create();

        Project::factory()->create([
            'name' => 'Pembangunan Ruko Dago',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 1200000000,
            'owner_id' => $admin->id,
        ]);

        $this->actingAs($admin)
            ->get(route('construction.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Construction/Index')
                ->where('canViewFinancials', true)
                ->where('stats.total_contract_value', 1200000000)
                ->has('projects', 1)
                ->where('projects.0.estimated_budget', 1200000000)
            );
    }

    public function test_field_worker_cannot_access_construction_workspace(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $fieldWorker = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $fieldWorker->id,
            'work_type' => 'lapangan',
        ]);

        $project = Project::factory()->create([
            'name' => 'Pembangunan Ruko Dago',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'owner_id' => $admin->id,
        ]);
        $project->members()->attach($fieldWorker->id, ['role_in_project' => 'Site Supervisor']);

        $this->actingAs($fieldWorker)
            ->get(route('construction.index'))
            ->assertForbidden();
    }

    public function test_regular_office_employee_cannot_access_construction_workspace(): void
    {
        $officeStaff = User::factory()->create();
        Employee::factory()->create([
            'user_id' => $officeStaff->id,
            'work_type' => 'kantor',
        ]);

        $this->actingAs($officeStaff)
            ->get(route('construction.index'))
            ->assertForbidden();
    }

    public function test_construction_notifications_are_strictly_scoped_to_construction_activities(): void
    {
        $admin = User::factory()->superAdmin()->create();

        ActivityLog::record(
            action: 'payroll.paid',
            description: 'Gaji studio dibayarkan',
            user: $admin,
        );

        ActivityLog::record(
            action: 'construction_purchase_created',
            description: 'Belanja besi beton tercatat',
            user: $admin,
        );

        $this->actingAs($admin)
            ->get(route('construction.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('constructionNotifications.activities', 1)
                ->where('constructionNotifications.activities.0.title', 'Belanja besi beton tercatat')
            );
    }
}
