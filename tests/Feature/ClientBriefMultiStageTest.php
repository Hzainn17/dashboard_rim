<?php

namespace Tests\Feature;

use App\Models\OfficeSetting;
use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class ClientBriefMultiStageTest extends TestCase
{
    use RefreshDatabase;

    public function test_project_has_two_independent_customizable_brief_stages_and_combined_pdf(): void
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

        // 1. Opening project detail provisions 2 clean stages (survey, development)
        $this->actingAs($admin)
            ->get(route('projects.show', $project))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('clientBriefs', 2)
                ->where('clientBriefs.0.stage_key', 'survey')
                ->where('clientBriefs.1.stage_key', 'development'));

        $briefs = ProjectClientBrief::allStagesForProject($project);
        $this->assertNotSame($briefs['survey']->token, $briefs['development']->token);

        // 2. Admin can upload a reference image and attach it to a stage 2 (development) question
        $refUpload = $this->actingAs($admin)
            ->post(route('projects.brief.reference-image', $project), [
                'stage_key' => 'development',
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
                'stage_key' => 'development',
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

        $briefs['development']->refresh();
        $this->assertCount(1, $briefs['development']->fields);
        $this->assertSame('kebutuhan_khusus_studio', $briefs['development']->fields[0]['key']);
        $this->assertCount(1, $briefs['development']->fields[0]['reference_images'] ?? []);
        $this->assertGreaterThan(1, count($briefs['survey']->fresh()->fields));

        // 3. Client submits stage 2 form via its own public token
        $this->post(route('brief.submit', $briefs['development']->token), [
            'answers' => [
                'kebutuhan_khusus_studio' => 'Ya, butuh ruang kerja 3x4m di lantai 2',
            ],
        ])->assertRedirect();

        $briefs['development']->refresh();
        $this->assertSame('submitted', $briefs['development']->status);
        $this->assertSame('draft', $briefs['survey']->fresh()->status);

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

    public function test_global_reference_images_sync_to_existing_and_new_projects(): void
    {
        $admin = User::factory()->admin()->create();

        $projectA = Project::query()->create([
            'name' => 'Rumah A',
            'client_name' => 'Klien A',
            'project_type' => 'perencanaan',
            'building_type' => 'rumah_hunian',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        $projectB = Project::query()->create([
            'name' => 'Rumah B',
            'client_name' => 'Klien B',
            'project_type' => 'perencanaan',
            'building_type' => 'rumah_hunian',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        $briefA = ProjectClientBrief::forProject($projectA, 'development');
        $briefB = ProjectClientBrief::forProject($projectB, 'development');

        $globalPath = null;
        $privateFilename = null;

        try {
            $refUpload = $this->actingAs($admin)
                ->post(route('projects.brief.reference-image', $projectA), [
                    'stage_key' => 'development',
                    'image' => UploadedFile::fake()->image('referensi-interior.jpg', 640, 480),
                ])
                ->assertOk()
                ->json();

            $privateFilename = basename((string) parse_url($refUpload['url'], PHP_URL_PATH));

            $fieldsWithRef = collect($briefA->fields)->map(function (array $field) use ($refUpload): array {
                if ($field['key'] === 'gaya_interior') {
                    $field['reference_images'] = [$refUpload];
                }

                return $field;
            })->all();

            $this->actingAs($admin)
                ->put(route('projects.brief.update', $projectA), [
                    'stage_key' => 'development',
                    'fields' => $fieldsWithRef,
                    'apply_references_globally' => true,
                ])
                ->assertRedirect();

            $briefA->refresh();
            $briefB->refresh();

            $fieldA = collect($briefA->fields)->firstWhere('key', 'gaya_interior');
            $fieldB = collect($briefB->fields)->firstWhere('key', 'gaya_interior');

            $this->assertNotEmpty($fieldA['reference_images'] ?? []);
            $promotedUrl = $fieldA['reference_images'][0]['url'];
            $this->assertStringStartsWith('/uploads/brief-references/', $promotedUrl);

            $globalPath = public_path(ltrim($promotedUrl, '/'));
            $this->assertFileExists($globalPath);

            // Existing project B received the exact same global reference image
            $this->assertSame($fieldA['reference_images'], $fieldB['reference_images'] ?? null);

            // Saved inside OfficeSetting global defaults
            $savedDefaults = OfficeSetting::current()->getBriefDefaultReferences('development');
            $this->assertSame($fieldA['reference_images'], $savedDefaults['gaya_interior'] ?? null);

            // Brand new project C automatically inherits global reference images on creation
            $projectC = Project::query()->create([
                'name' => 'Rumah C',
                'client_name' => 'Klien C',
                'project_type' => 'perencanaan',
                'building_type' => 'rumah_hunian',
                'status' => 'planning',
                'owner_id' => $admin->id,
            ]);
            $briefC = ProjectClientBrief::forProject($projectC, 'development');
            $fieldC = collect($briefC->fields)->firstWhere('key', 'gaya_interior');
            $this->assertSame($fieldA['reference_images'], $fieldC['reference_images'] ?? null);

            // Re-applying official template preserves global studio reference images
            $this->actingAs($admin)
                ->post(route('projects.brief.apply-template', $projectB), [
                    'stage_key' => 'development',
                    'building_type' => 'interior',
                ])
                ->assertRedirect();
            $briefB->refresh();
            $fieldBAfterReset = collect($briefB->fields)->firstWhere('key', 'gaya_interior');
            $this->assertSame($fieldA['reference_images'], $fieldBAfterReset['reference_images'] ?? null);
        } finally {
            if ($globalPath && is_file($globalPath)) {
                File::delete($globalPath);
            }
            if ($privateFilename) {
                $privPath = storage_path("app/private/client-briefs/{$briefA->id}/{$privateFilename}");
                if (is_file($privPath)) {
                    File::delete($privPath);
                }
            }
        }
    }

    public function test_client_can_pick_studio_refs_upload_own_files_or_both_and_sync_option_images(): void
    {
        $admin = User::factory()->admin()->create();
        $project = Project::query()->create([
            'name' => 'Rumah Interior Ibu Sari',
            'client_name' => 'Ibu Sari',
            'project_type' => 'perencanaan',
            'building_type' => 'interior',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        $projectOther = Project::query()->create([
            'name' => 'Rumah Interior Lain',
            'client_name' => 'Pak Hendra',
            'project_type' => 'perencanaan',
            'building_type' => 'interior',
            'status' => 'planning',
            'owner_id' => $admin->id,
        ]);

        $brief = ProjectClientBrief::forProject($project, 'development');
        $briefOther = ProjectClientBrief::forProject($projectOther, 'development');

        $filesToCleanup = [];

        try {
            // Upload 2 studio reference photos + 1 custom style option photo
            $ref1 = $this->actingAs($admin)
                ->post(route('projects.brief.reference-image', $project), [
                    'stage_key' => 'development',
                    'image' => UploadedFile::fake()->image('studio-ref-1.jpg', 400, 300),
                ])
                ->assertOk()
                ->json();
            $ref2 = $this->actingAs($admin)
                ->post(route('projects.brief.reference-image', $project), [
                    'stage_key' => 'development',
                    'image' => UploadedFile::fake()->image('studio-ref-2.jpg', 400, 300),
                ])
                ->assertOk()
                ->json();
            $optPhoto = $this->actingAs($admin)
                ->post(route('projects.brief.reference-image', $project), [
                    'stage_key' => 'development',
                    'image' => UploadedFile::fake()->image('custom-japandi.jpg', 400, 300),
                ])
                ->assertOk()
                ->json();

            foreach ([$ref1, $ref2, $optPhoto] as $u) {
                $filesToCleanup[] = storage_path("app/private/client-briefs/{$brief->id}/".basename((string) parse_url($u['url'], PHP_URL_PATH)));
            }

            // Attach studio refs to `referensi_interior` (files) and custom option image to `gaya_interior`
            $fields = collect($brief->fields)->map(function (array $f) use ($ref1, $ref2, $optPhoto): array {
                if ($f['key'] === 'referensi_interior') {
                    $f['reference_images'] = [
                        ['url' => $ref1['url'], 'name' => 'Moodboard Japandi Hangat'],
                        ['url' => $ref2['url'], 'name' => 'Moodboard Industrial'],
                    ];
                }
                if ($f['key'] === 'gaya_interior') {
                    $f['option_images'] = [
                        'Japandi' => $optPhoto['url'],
                    ];
                }

                return $f;
            })->all();

            $this->actingAs($admin)
                ->put(route('projects.brief.update', $project), [
                    'stage_key' => 'development',
                    'fields' => $fields,
                    'apply_references_globally' => true,
                ])
                ->assertRedirect();

            $brief->refresh();
            $briefOther->refresh();

            $savedRefField = collect($brief->fields)->firstWhere('key', 'referensi_interior');
            $savedOptFieldOther = collect($briefOther->fields)->firstWhere('key', 'gaya_interior');
            $ref1GlobalUrl = $savedRefField['reference_images'][0]['url'];
            $ref2GlobalUrl = $savedRefField['reference_images'][1]['url'];
            $optGlobalUrl = $savedOptFieldOther['option_images']['Japandi'] ?? null;

            $this->assertStringStartsWith('/uploads/brief-references/', $ref1GlobalUrl);
            $this->assertStringStartsWith('/uploads/brief-references/', (string) $optGlobalUrl);

            foreach ([$ref1GlobalUrl, $ref2GlobalUrl, $optGlobalUrl] as $gUrl) {
                if ($gUrl) {
                    $filesToCleanup[] = public_path(ltrim($gUrl, '/'));
                }
            }

            // Case 1: Client selects ONLY 1 studio reference (no client upload)
            $this->post(route('brief.submit', $brief->token), [
                'answers' => [
                    'gaya_interior' => ['Japandi'],
                    'warna_interior' => 'Putih hangat & oak',
                    'suasana_ruang' => ['Hangat & Cozy'],
                    'intensitas_dapur' => 'Hanya aktivitas masak ringan',
                    'kitchen_island' => 'Tidak perlu Kitchen Island',
                ],
                'selected_refs' => [
                    'referensi_interior' => [$ref1GlobalUrl],
                ],
            ])->assertRedirect();

            $brief->refresh();
            $res1 = $brief->responses['referensi_interior'] ?? [];
            $this->assertCount(1, $res1);
            $this->assertSame($ref1GlobalUrl, $res1[0]['url']);
            $this->assertSame('studio_ref', $res1[0]['source']);

            // Unlock so client can edit -> Case 2: Client picks 1 studio ref AND uploads 1 own photo
            $this->actingAs($admin)->post(route('projects.brief.unlock', $project), ['stage_key' => 'development'])->assertRedirect();

            $this->post(route('brief.submit', $brief->token), [
                'answers' => [
                    'gaya_interior' => ['Japandi'],
                    'warna_interior' => 'Putih hangat & oak',
                    'suasana_ruang' => ['Hangat & Cozy'],
                    'intensitas_dapur' => 'Hanya aktivitas masak ringan',
                    'kitchen_island' => 'Tidak perlu Kitchen Island',
                ],
                'selected_refs' => [
                    'referensi_interior' => [$ref2GlobalUrl],
                ],
                'files' => [
                    'referensi_interior' => [
                        UploadedFile::fake()->image('pinterest-klien.jpg', 500, 400),
                    ],
                ],
            ])->assertRedirect();

            $brief->refresh();
            $res2 = $brief->responses['referensi_interior'] ?? [];
            $this->assertCount(2, $res2);
            $this->assertSame('studio_ref', $res2[0]['source']);
            $this->assertSame($ref2GlobalUrl, $res2[0]['url']);
            $this->assertSame('client_upload', $res2[1]['source']);
            $clientFileUrl = $res2[1]['url'];
            $filesToCleanup[] = storage_path("app/private/client-briefs/{$brief->id}/".basename((string) parse_url($clientFileUrl, PHP_URL_PATH)));

            // Unselecting ref1 must NEVER delete shared studio ref1 file from disk
            $this->assertFileExists(public_path(ltrim($ref1GlobalUrl, '/')));

            // Unlock again -> Case 3: Client keeps ONLY their own uploaded file (unselects all studio refs)
            $this->actingAs($admin)->post(route('projects.brief.unlock', $project), ['stage_key' => 'development'])->assertRedirect();

            $this->post(route('brief.submit', $brief->token), [
                'answers' => [
                    'gaya_interior' => ['Japandi'],
                    'warna_interior' => 'Putih hangat & oak',
                    'suasana_ruang' => ['Hangat & Cozy'],
                    'intensitas_dapur' => 'Hanya aktivitas masak ringan',
                    'kitchen_island' => 'Tidak perlu Kitchen Island',
                ],
                'existing' => [
                    'referensi_interior' => [$clientFileUrl],
                ],
            ])->assertRedirect();

            $brief->refresh();
            $res3 = $brief->responses['referensi_interior'] ?? [];
            $this->assertCount(1, $res3);
            $this->assertSame('client_upload', $res3[0]['source']);
            $this->assertSame($clientFileUrl, $res3[0]['url']);
            $this->assertFileExists(public_path(ltrim($ref2GlobalUrl, '/')));
        } finally {
            foreach ($filesToCleanup as $path) {
                if ($path && is_file($path)) {
                    File::delete($path);
                }
            }
        }
    }
}
