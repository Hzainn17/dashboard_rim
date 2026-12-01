<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class ClientBriefMultiStageTest extends TestCase
{
    use RefreshDatabase;

    public function test_project_has_three_independent_customizable_brief_stages_and_combined_pdf(): void
    {
        $admin = User::factory()->admin()->create();
        $project = Project::query()->create([
            'name' => 'Rumah Tinggal Pak Adi',
            'client_name' => 'Pak Adi',
            'project_type' => 'perencanaan',
            'building_type' => 'rumah_hunian',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        // 1. Opening project detail provisions all 3 stages (survey, conceptual, development)
        $this->actingAs($admin)
            ->get(route('projects.show', $project))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('clientBriefs', 3)
                ->where('clientBriefs.0.stage_key', 'survey')
                ->where('clientBriefs.1.stage_key', 'conceptual')
                ->where('clientBriefs.2.stage_key', 'development'));

        $briefs = ProjectClientBrief::allStagesForProject($project);
        $this->assertNotSame($briefs['survey']->token, $briefs['conceptual']->token);
        $this->assertNotSame($briefs['conceptual']->token, $briefs['development']->token);

        // 2. Admin can upload a reference image and attach it to a stage 2 (conceptual) question
        $refUpload = $this->actingAs($admin)
            ->post(route('projects.brief.reference-image', $project), [
                'stage_key' => 'conceptual',
                'image' => UploadedFile::fake()->image('referensi-plafon.jpg', 640, 480),
            ])
            ->assertOk()
            ->json();

        $this->assertArrayHasKey('url', $refUpload);
        $this->assertStringStartsWith('/brief/', $refUpload['url']);
        $this->assertStringEndsWith('.webp', $refUpload['url']);

        // Reference image is viewable by client filling the form & owner
        $this->get($refUpload['url'])->assertOk();

        $this->actingAs($admin)
            ->put(route('projects.brief.update', $project), [
                'stage_key' => 'conceptual',
                'fields' => [
                    [
                        'key' => 'kebutuhan_khusus_studio',
                        'section' => 'Kebutuhan Ruang',
                        'label' => 'Apakah butuh ruang kerja / studio khusus?',
                        'type' => 'text',
                        'required' => true,
                        'reference_images' => [$refUpload],
                    ],
                ],
            ])
            ->assertRedirect();

        $briefs['conceptual']->refresh();
        $this->assertCount(1, $briefs['conceptual']->fields);
        $this->assertSame('kebutuhan_khusus_studio', $briefs['conceptual']->fields[0]['key']);
        $this->assertCount(1, $briefs['conceptual']->fields[0]['reference_images'] ?? []);
        $this->assertGreaterThan(1, count($briefs['survey']->fresh()->fields));

        // 3. Client submits stage 2 form via its own public token
        $this->post(route('brief.submit', $briefs['conceptual']->token), [
            'answers' => [
                'kebutuhan_khusus_studio' => 'Ya, butuh ruang kerja 3x4m di lantai 2',
            ],
        ])->assertRedirect();

        $briefs['conceptual']->refresh();
        $this->assertSame('submitted', $briefs['conceptual']->status);
        $this->assertSame('draft', $briefs['development']->fresh()->status);

        // 4. Combined PDF (stage=all) renders cleanly for DED & RAB reference
        $pdf = $this->actingAs($admin)->get(route('projects.brief.print', [
            'project' => $project->id,
            'stage' => 'all',
            'download' => 1,
        ]));
        $pdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());
    }
}
