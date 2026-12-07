<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectClientEvaluation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ClientEvaluationTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_super_admin_can_access_evaluations_and_see_project_evaluation_panel(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $regularAdmin = User::factory()->admin()->create();
        $employee = User::factory()->create();

        $project = Project::factory()->create([
            'owner_id' => $superAdmin->id,
            'project_type' => 'perencanaan',
            'status' => 'done',
        ]);
        $project->members()->attach($employee->id, ['role_in_project' => 'Lead Architect']);

        // Regular admin & employee are blocked from all evaluation management routes
        foreach ([$regularAdmin, $employee] as $nonSuperAdmin) {
            $this->actingAs($nonSuperAdmin)->get('/evaluations')->assertForbidden();
            $this->actingAs($nonSuperAdmin)->get('/evaluations/export')->assertForbidden();
            $this->actingAs($nonSuperAdmin)->post("/projects/{$project->id}/evaluation/send")->assertForbidden();
            $this->actingAs($nonSuperAdmin)->post("/projects/{$project->id}/evaluation/regenerate")->assertForbidden();

            // Project detail page leaks zero clientEvaluation data to non-super-admins
            $this->actingAs($nonSuperAdmin)
                ->get("/projects/{$project->id}")
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->component('Projects/Show')
                    ->where('clientEvaluation', null)
                );
        }

        // Super Admin receives the evaluation summary panel on planning project detail
        $this->actingAs($superAdmin)
            ->get("/projects/{$project->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Projects/Show')
                ->where('clientEvaluation.status', 'draft')
                ->has('clientEvaluation.public_url')
            );
    }

    public function test_planning_evaluation_end_to_end_submission_lock_recap_and_csv_export(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $lead = User::factory()->create(['name' => 'Alief Arsitek']);

        $planningProject = Project::factory()->create([
            'owner_id' => $superAdmin->id,
            'name' => 'Rumah Pak Erly',
            'client_name' => 'Pak Erly',
            'client_phone' => '081234567890',
            'project_type' => 'perencanaan',
            'status' => 'done',
        ]);
        $planningProject->members()->attach($lead->id, ['role_in_project' => 'Lead Architect']);

        // Construction / field projects (pembangunan & desain_bangun) are excluded from planning evaluations
        $fieldProject = Project::factory()->create([
            'owner_id' => $superAdmin->id,
            'project_type' => 'pembangunan',
            'status' => 'done',
        ]);
        $designBuildProject = Project::factory()->create([
            'owner_id' => $superAdmin->id,
            'project_type' => 'desain_bangun',
            'status' => 'done',
        ]);

        $this->actingAs($superAdmin)
            ->post("/projects/{$fieldProject->id}/evaluation/send")
            ->assertSessionHas('error');

        $this->actingAs($superAdmin)
            ->post("/projects/{$designBuildProject->id}/evaluation/send")
            ->assertSessionHas('error');

        // 1. Super Admin generates and marks planning evaluation link as sent
        $this->actingAs($superAdmin)
            ->post("/projects/{$planningProject->id}/evaluation/send")
            ->assertSessionHas('success');

        $evaluation = ProjectClientEvaluation::query()
            ->where('project_id', $planningProject->id)
            ->firstOrFail();

        $this->assertSame('sent', $evaluation->status);
        $this->assertNotNull($evaluation->sent_at);

        // 2. Client (unauthenticated guest) opens public feedback form
        $this->get("/feedback/{$evaluation->token}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('ClientEvaluation/Form')
                ->where('status', 'sent')
                ->where('project.name', 'Rumah Pak Erly')
                ->where('project.client_name', 'Pak Erly')
            );

        // 3. Client submits ratings and notes
        $this->post("/feedback/{$evaluation->token}", [
            'respondent_name' => 'Pak Erly & Bu Febby',
            'rating_design' => 5,
            'rating_communication' => 5,
            'rating_timeliness' => 4,
            'rating_transparency' => 5,
            'rating_overall' => 5,
            'recommendation' => 'yes',
            'liked_most' => 'Desain rapi dan sangat komunikatif.',
            'improvement_notes' => '=HYPERLINK("http://evil.test","Revisi") perlu jadwal lebih awal',
            'testimonial_permission' => 'public_named',
        ])->assertSessionHas('success');

        $evaluation->refresh();
        $this->assertSame('submitted', $evaluation->status);
        $this->assertNotNull($evaluation->submitted_at);
        $this->assertSame(4.8, $evaluation->averageScore());
        $this->assertSame('Pak Erly & Bu Febby', $evaluation->respondent_name);

        // 4. Duplicate submission is blocked and original ratings remain intact
        $this->post("/feedback/{$evaluation->token}", [
            'rating_design' => 1,
            'rating_communication' => 1,
            'rating_timeliness' => 1,
            'rating_transparency' => 1,
            'rating_overall' => 1,
            'recommendation' => 'no',
            'testimonial_permission' => 'internal',
        ])->assertSessionHas('error');

        $this->assertSame(5, $evaluation->fresh()->rating_overall);

        // 5. Super Admin views evaluation recap dashboard
        $this->actingAs($superAdmin)
            ->get('/evaluations')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Evaluations/Index')
                ->where('summary.total_planning_projects', 1)
                ->where('summary.submitted_count', 1)
                ->where('summary.average_overall', 5)
                ->where('summary.recommend_rate', 100)
                ->where('summary.aspects.timeliness', 4)
                ->has('evaluations', 1)
                ->where('evaluations.0.project_name', 'Rumah Pak Erly')
                ->where('evaluations.0.pic_name', 'Alief Arsitek')
                ->where('evaluations.0.average_score', 4.8)
            );

        // 6. CSV export succeeds and escapes formula injection
        $csvResponse = $this->actingAs($superAdmin)
            ->get('/evaluations/export')
            ->assertOk();

        $csvContent = $csvResponse->streamedContent();
        $this->assertStringContainsString('Rumah Pak Erly', $csvContent);
        $this->assertStringContainsString("'=HYPERLINK", $csvContent);
    }
}
