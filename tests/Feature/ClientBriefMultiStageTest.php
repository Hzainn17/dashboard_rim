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

    public function test_admin_can_unlock_submitted_brief_preserving_responses_and_allowing_client_resubmit(): void
    {
        $admin = User::factory()->admin()->create();
        $regularUser = User::factory()->create();

        $project = Project::query()->create([
            'name' => 'Rumah Tinggal Pak Budi',
            'client_name' => 'Pak Budi',
            'project_type' => 'perencanaan',
            'building_type' => 'rumah_hunian',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        $brief = ProjectClientBrief::forProject($project, 'survey');
        $brief->update([
            'fields' => [
                [
                    'key' => 'catatan_klien',
                    'section' => 'Umum',
                    'label' => 'Catatan Kebutuhan',
                    'type' => 'text',
                    'required' => true,
                ],
                [
                    'key' => 'catatan_tambahan',
                    'section' => 'Umum',
                    'label' => 'Catatan Tambahan',
                    'type' => 'text',
                    'required' => false,
                ],
            ],
        ]);

        $originalToken = $brief->token;

        // 1. Client submits initial brief -> form becomes locked
        $this->post(route('brief.submit', $originalToken), [
            'answers' => [
                'catatan_klien' => 'Ingin rumah 2 lantai gaya tropis',
            ],
        ])->assertRedirect();

        $brief->refresh();
        $this->assertSame('submitted', $brief->status);
        $this->assertNotNull($brief->submitted_at);

        // 2. Trying to submit again while locked is blocked (403)
        $this->post(route('brief.submit', $originalToken), [
            'answers' => [
                'catatan_klien' => 'Coba ubah saat terkunci',
            ],
        ])->assertForbidden();

        // 3. Unauthorized user cannot unlock
        $this->actingAs($regularUser)
            ->post(route('projects.brief.unlock', $project), ['stage_key' => 'survey'])
            ->assertForbidden();

        // 4. Admin unlocks form -> same token, existing answers preserved, submitted_at cleared
        $this->actingAs($admin)
            ->post(route('projects.brief.unlock', $project), ['stage_key' => 'survey'])
            ->assertRedirect();

        $brief->refresh();
        $this->assertSame('sent', $brief->status);
        $this->assertNull($brief->submitted_at);
        $this->assertSame($originalToken, $brief->token);
        $this->assertSame('Ingin rumah 2 lantai gaya tropis', $brief->responses['catatan_klien'] ?? null);

        // 5. Public form shows unlocked state with previous answers prefilled
        $this->get(route('brief.show', $originalToken))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('ClientBrief/Form')
                ->where('submittedAt', null)
                ->where('responses.catatan_klien', 'Ingin rumah 2 lantai gaya tropis')
            );

        // 6. Client updates & re-submits using the exact same link -> locks again
        $this->post(route('brief.submit', $originalToken), [
            'answers' => [
                'catatan_klien' => 'Ingin rumah 2 lantai gaya tropis modern',
                'catatan_tambahan' => 'Tambah mushola & taman belakang',
            ],
        ])->assertRedirect();

        $brief->refresh();
        $this->assertSame('submitted', $brief->status);
        $this->assertNotNull($brief->submitted_at);
        $this->assertSame('Ingin rumah 2 lantai gaya tropis modern', $brief->responses['catatan_klien'] ?? null);
        $this->assertSame('Tambah mushola & taman belakang', $brief->responses['catatan_tambahan'] ?? null);
    }
}
