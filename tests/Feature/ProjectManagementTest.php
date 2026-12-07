<?php

namespace Tests\Feature;

use App\Http\Controllers\CalendarController;
use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Models\ProjectStage;
use App\Models\ProjectTask;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ProjectManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_view_project_index(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Villa Sunset Cliff Jimbaran',
            'category' => 'Villa & Resort',
            'status' => 'ongoing',
        ]);

        $response = $this->actingAs($admin)->get('/projects');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Index')
            ->has('projects', 1)
            ->where('projects.0.name', 'Villa Sunset Cliff Jimbaran')
            ->has('metrics')
            ->where('metrics.total_projects', 1)
            ->has('categories')
            ->has('teamMembers')
        );
    }

    public function test_project_index_search_and_filter(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Rumah Tropis Menteng',
            'category' => 'Residensial',
        ]);

        Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Cafe Industrial Senopati',
            'category' => 'Komersial',
        ]);

        // Search Menteng
        $searchResponse = $this->actingAs($admin)->get('/projects?search=Menteng');
        $searchResponse->assertOk();
        $searchResponse->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Index')
            ->has('projects', 1)
            ->where('projects.0.name', 'Rumah Tropis Menteng')
        );

        // Filter category Komersial
        $categoryResponse = $this->actingAs($admin)->get('/projects?category=Komersial');
        $categoryResponse->assertOk();
        $categoryResponse->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Index')
            ->has('projects', 1)
            ->where('projects.0.name', 'Cafe Industrial Senopati')
        );
    }

    public function test_admin_can_create_new_project_with_custom_stages_and_team(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $architect = User::factory()->create(['name' => 'Arif Budiman']);
        Employee::factory()->for($architect)->create(['position' => 'Lead Architect']);

        $drafter = User::factory()->create(['name' => 'Citra Lestari']);
        Employee::factory()->for($drafter)->create(['position' => 'Drafter']);

        $response = $this->actingAs($admin)->post('/projects', [
            'name' => 'Rumah Tinggal Modern Tropis',
            'client_name' => 'Bapak Hendra',
            'client_phone' => '081234567890',
            'location' => 'Pondok Indah, Jakarta Selatan',
            'category' => 'Residensial',
            'drive_url' => 'https://drive.google.com/drive/folders/test123',
            'description' => 'Desain rumah tinggal 2 lantai dengan konsep open courtyard.',
            'start_date' => now()->format('Y-m-d'),
            'due_date' => now()->addMonths(3)->format('Y-m-d'),
            'status' => 'ongoing',
            'lead_id' => $architect->id,
            'member_ids' => [$drafter->id],
            'stages' => [
                '1. Skematik Desain',
                '2. Gambar Kerja (DED)',
                '3. Visualisasi 3D Render',
            ],
        ]);

        $this->assertDatabaseHas('projects', [
            'name' => 'Rumah Tinggal Modern Tropis',
            'client_name' => 'Bapak Hendra',
            'category' => 'Residensial',
        ]);

        $project = Project::where('name', 'Rumah Tinggal Modern Tropis')->first();
        $this->assertNotNull($project);
        $this->assertCount(3, $project->stages);
        $this->assertCount(2, $project->members);

        $response->assertRedirect(route('projects.show', $project->id));
    }

    public function test_non_admin_cannot_create_project(): void
    {
        $employee = User::factory()->create();
        Employee::factory()->for($employee)->create();

        $response = $this->actingAs($employee)->post('/projects', [
            'name' => 'Project Ilegal',
            'client_name' => 'Klien Test',
            'status' => 'ongoing',
        ]);

        $response->assertForbidden();
        $this->assertDatabaseMissing('projects', ['name' => 'Project Ilegal']);
    }

    public function test_user_can_view_project_detail_with_kanban(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Villa Sunset Bali',
        ]);

        $stage = ProjectStage::create([
            'project_id' => $project->id,
            'name' => '1. Konsep Desain',
            'order' => 1,
            'status' => 'active',
        ]);

        ProjectTask::create([
            'project_id' => $project->id,
            'stage_id' => $stage->id,
            'title' => 'Buat moodboard & zoning denah',
            'status' => 'todo',
            'priority' => 'high',
            'order_column' => 1,
        ]);

        $response = $this->actingAs($admin)->get("/projects/{$project->id}");

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Show')
            ->has('project')
            ->where('project.name', 'Villa Sunset Bali')
            ->has('kanban.todo', 1)
            ->where('kanban.todo.0.title', 'Buat moodboard & zoning denah')
            ->has('kanban.in_progress', 0)
            ->has('kanban.review', 0)
            ->has('kanban.done', 0)
            ->has('updates')
            ->has('teamMembers')
        );
    }

    public function test_user_can_create_and_update_task_and_recalculate_progress(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'progress_percent' => 0,
        ]);

        $stage = ProjectStage::create([
            'project_id' => $project->id,
            'name' => 'Gambar Kerja',
            'order' => 1,
            'status' => 'active',
        ]);

        // Create Task 1
        $this->actingAs($admin)->post("/projects/{$project->id}/tasks", [
            'title' => 'Gambar Denah Lt 1',
            'stage_id' => $stage->id,
            'status' => 'todo',
            'priority' => 'medium',
        ]);

        $this->assertDatabaseHas('project_tasks', [
            'project_id' => $project->id,
            'title' => 'Gambar Denah Lt 1',
            'status' => 'todo',
        ]);

        // Create Task 2
        $this->actingAs($admin)->post("/projects/{$project->id}/tasks", [
            'title' => 'Gambar Tampak Depan & Belakang',
            'stage_id' => $stage->id,
            'status' => 'todo',
            'priority' => 'high',
        ]);

        $project->refresh();
        $this->assertEquals(0, $project->progress_percent);

        $task1 = ProjectTask::where('title', 'Gambar Denah Lt 1')->first();

        // Update status Task 1 to 'done' -> progress should be 50% (1/2)
        $this->actingAs($admin)->patch("/projects/{$project->id}/tasks/{$task1->id}/status", [
            'status' => 'done',
        ]);

        $project->refresh();
        $this->assertEquals(50, $project->progress_percent);
        $this->assertNotNull($task1->fresh()->completed_at);
    }

    public function test_user_can_post_project_update_feed(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $project = Project::factory()->create(['owner_id' => $admin->id]);

        $this->actingAs($admin)->post("/projects/{$project->id}/updates", [
            'content' => 'Klien telah menyetujui layout denah lantai 1 tanpa revisi.',
        ]);

        $this->assertDatabaseHas('project_updates', [
            'project_id' => $project->id,
            'user_id' => $admin->id,
            'content' => 'Klien telah menyetujui layout denah lantai 1 tanpa revisi.',
        ]);
    }

    public function test_admin_can_delete_project(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Dihapus',
        ]);

        $response = $this->actingAs($admin)->delete("/projects/{$project->id}");

        $response->assertRedirect('/projects');
        $this->assertSoftDeleted('projects', ['id' => $project->id]);
    }

    public function test_admin_can_create_project_with_pricelist_package_and_timeline_syncs_to_studio_calendar(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $response = $this->actingAs($admin)->post('/projects', [
            'name' => 'Home Design Pak Rudi',
            'client_name' => 'Pak Rudi',
            'package_name' => 'Paket 3',
            'package_addons' => ['Add-On Interior Design'],
            'building_area' => 150,
            'estimated_budget' => 24000000,
            'custom_scope_notes' => 'Tambahan render ruang tamu',
            'start_date' => '2026-11-12',
            'status' => 'ongoing',
        ]);

        $project = Project::query()->where('name', 'Home Design Pak Rudi')->firstOrFail();
        $response->assertRedirect("/projects/{$project->id}");

        $this->assertEquals('Paket 3', $project->package_name);
        $this->assertEquals(150.0, $project->building_area);
        $this->assertEquals(['Add-On Interior Design'], $project->package_addons);

        $stages = $project->stages()->orderBy('order')->get();
        $this->assertCount(6, $stages);
        $this->assertEquals('Tahap Konseptual V1', $stages[0]->name);
        $this->assertEquals('RAB', $stages[5]->name);
        $this->assertNotNull($stages[0]->update_design_date);
        $this->assertNotNull($stages[0]->client_response_date);

        // Update stage timeline and verify studio calendar includes it
        $firstStage = $stages[0];
        $updateResponse = $this->actingAs($admin)->put("/projects/{$project->id}/stages/{$firstStage->id}", [
            'name' => 'Tahap Konseptual V1 (Revisi)',
            'status' => 'active',
            'update_design_date' => '2026-11-25',
            'client_response_date' => '2026-11-28',
            'duration_workdays' => 7,
            'output_notes' => 'Denah & massa bangunan',
        ]);

        $updateResponse->assertRedirect();
        $firstStage->refresh();
        $this->assertEquals('2026-11-25', $firstStage->update_design_date?->format('Y-m-d'));

        // Verify Studio Calendar reflects the updated stage deadline
        $calendarEvents = CalendarController::getUnifiedEvents(
            Carbon::parse('2026-11-01'),
            Carbon::parse('2026-11-30')
        );

        $this->assertTrue(
            $calendarEvents->contains(fn ($ev) => str_contains($ev['title'], 'Tahap Konseptual V1 (Revisi)') && $ev['date'] === '2026-11-25')
        );

        // Verify printable timeline page renders OK
        $printResponse = $this->actingAs($admin)->get("/projects/{$project->id}/timeline/print");
        $printResponse->assertOk();
        $printResponse->assertSee('Home Design Pak Rudi');
        $printResponse->assertSee('Tahap Konseptual V1 (Revisi)');

        // Verify stages can be reordered
        $reversedIds = $stages->pluck('id')->reverse()->values()->all();
        $reorderResponse = $this->actingAs($admin)->patch("/projects/{$project->id}/stages/reorder", [
            'stage_ids' => $reversedIds,
        ]);
        $reorderResponse->assertRedirect();

        $reorderedStages = $project->stages()->orderBy('order')->pluck('id')->all();
        $this->assertEquals($reversedIds, $reorderedStages);
    }

    public function test_project_index_includes_timeline_projects_for_running_calendar(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $ongoing = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Villa Aktif',
            'status' => 'ongoing',
        ]);
        ProjectStage::query()->create([
            'project_id' => $ongoing->id,
            'name' => 'Tahap Konseptual V1',
            'order' => 1,
            'status' => 'active',
            'update_design_date' => '2026-11-20',
            'client_response_date' => '2026-11-23',
        ]);

        Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Rumah Selesai',
            'status' => 'done',
        ]);

        $response = $this->actingAs($admin)->get('/projects');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Index')
            ->has('timelineProjects', 2)
            ->where('timelineProjects.0.name', 'Villa Aktif')
            ->where('timelineProjects.0.status', 'ongoing')
            ->has('timelineProjects.0.stages', 1)
            ->where('timelineProjects.1.name', 'Rumah Selesai')
            ->where('timelineProjects.1.status', 'done')
        );
    }

    public function test_admin_can_customize_client_brief_and_client_can_submit_publicly(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Rumah Tropis Pak Andi',
            'client_name' => 'Pak Andi',
        ]);

        // Viewing project auto-creates clientBrief
        $showResponse = $this->actingAs($admin)->get("/projects/{$project->id}");
        $showResponse->assertOk();
        $showResponse->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Show')
            ->has('clientBrief.fields')
            ->where('clientBrief.status', 'draft')
        );

        $brief = ProjectClientBrief::forProject($project);

        // Customize form fields
        $customFields = [
            [
                'key' => 'site_address',
                'section' => 'Data Lokasi & Lahan',
                'label' => 'Alamat Lengkap',
                'type' => 'textarea',
                'required' => true,
            ],
            [
                'key' => 'site_maps',
                'section' => 'Data Lokasi & Lahan',
                'label' => 'Titik Google Maps',
                'type' => 'maps',
                'required' => true,
            ],
            [
                'key' => 'site_orientation',
                'section' => 'Data Lokasi & Lahan',
                'label' => 'Arah Hadap Lahan',
                'type' => 'compass',
                'required' => true,
            ],
            [
                'key' => 'custom_pool',
                'section' => 'Kebutuhan Khusus',
                'label' => 'Apakah butuh kolam koi?',
                'type' => 'select',
                'required' => false,
                'options' => ['Ya', 'Tidak'],
            ],
        ];

        $this->actingAs($admin)
            ->put("/projects/{$project->id}/brief", ['fields' => $customFields])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post("/projects/{$project->id}/brief/send")
            ->assertRedirect();

        $brief->refresh();
        $this->assertEquals('sent', $brief->status);
        $this->assertCount(4, $brief->fields);

        // Public client opens /brief/{token} without authentication
        auth()->logout();
        $publicGet = $this->get("/brief/{$brief->token}");
        $publicGet->assertOk();
        $publicGet->assertInertia(fn (Assert $page) => $page
            ->component('ClientBrief/Form')
            ->where('project.name', 'Rumah Tropis Pak Andi')
            ->has('fields', 4)
        );

        // Client submits answers
        $publicPost = $this->post("/brief/{$brief->token}", [
            'answers' => [
                'site_address' => 'Jl. Dago Pakar No. 12, Bandung',
                'site_maps' => [
                    'url' => 'https://www.google.com/maps?q=-6.8675,107.6245',
                    'lat' => '-6.8675',
                    'lng' => '107.6245',
                ],
                'site_orientation' => 'Timur',
                'custom_pool' => 'Ya',
            ],
        ]);
        $publicPost->assertRedirect();

        $brief->refresh();
        $this->assertEquals('submitted', $brief->status);
        $this->assertNotNull($brief->submitted_at);
        $this->assertEquals('Jl. Dago Pakar No. 12, Bandung', $brief->responses['site_address']);
        $this->assertEquals('Timur', $brief->responses['site_orientation']);
        $this->assertEquals('Ya', $brief->responses['custom_pool']);
    }

    public function test_admin_can_set_project_type_and_filter_field_projects(): void
    {
        $admin = User::factory()->admin()->create();
        $planningProject = Project::factory()->create(['owner_id' => $admin->id]);

        $this->actingAs($admin)
            ->put(route('projects.update', $planningProject), [
                'name' => $planningProject->name,
                'client_name' => $planningProject->client_name,
                'status' => 'ongoing',
                'project_type' => 'invalid_type',
            ])
            ->assertSessionHasErrors('project_type');

        $this->actingAs($admin)
            ->put(route('projects.update', $planningProject), [
                'name' => $planningProject->name,
                'client_name' => $planningProject->client_name,
                'status' => 'ongoing',
                'project_type' => 'desain_bangun',
            ])
            ->assertSessionHasNoErrors();

        $this->assertSame('desain_bangun', $planningProject->fresh()->project_type);

        Project::factory()->create(['owner_id' => $admin->id, 'name' => 'Studio Only']);

        $this->actingAs($admin)
            ->get(route('projects.index', ['tab' => 'all', 'type' => 'lapangan']))
            ->assertInertia(fn (Assert $page) => $page
                ->has('projects', 1)
                ->where('projects.0.id', $planningProject->id)
                ->where('projects.0.project_type', 'desain_bangun'));
    }

    public function test_field_projects_and_planning_projects_pages_are_separated(): void
    {
        $admin = User::factory()->admin()->create();
        $planningOnly = Project::factory()->create(['owner_id' => $admin->id, 'project_type' => 'perencanaan']);
        $constructionOnly = Project::factory()->construction()->create(['owner_id' => $admin->id]);
        $designBuild = Project::factory()->create(['owner_id' => $admin->id, 'project_type' => 'desain_bangun']);

        $this->actingAs($admin)
            ->get(route('projects.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('section', 'planning')
                ->has('projects', 1)
                ->where('projects.0.id', $planningOnly->id));

        $this->actingAs($admin)
            ->get(route('projects.field'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('section', 'field')
                ->has('projects', 2));

        $this->assertNotEquals($planningOnly->id, $constructionOnly->id);
        $this->assertNotEquals($designBuild->id, $constructionOnly->id);

        // Non-admin employees are strictly scoped to their own project management section
        $fieldEmployee = User::factory()->create();
        Employee::factory()->field()->create(['user_id' => $fieldEmployee->id]);
        $officeEmployee = User::factory()->create();
        Employee::factory()->create(['user_id' => $officeEmployee->id]);

        $this->actingAs($fieldEmployee)
            ->get(route('projects.index'))
            ->assertRedirect(route('projects.field'));

        $this->actingAs($fieldEmployee)
            ->get(route('projects.field'))
            ->assertOk();

        $this->actingAs($officeEmployee)
            ->get(route('projects.field'))
            ->assertRedirect(route('projects.index'));

        $this->actingAs($officeEmployee)
            ->get(route('projects.index'))
            ->assertOk();
    }

    public function test_admin_can_update_project_with_full_creation_fields(): void
    {
        $admin = User::factory()->admin()->create();
        $lead = User::factory()->create();
        $member = User::factory()->create();
        $project = Project::factory()->create(['owner_id' => $admin->id]);

        $this->actingAs($admin)
            ->post(route('projects.update', $project), [
                '_method' => 'put',
                'name' => 'Villa Canggu Renovasi',
                'client_name' => 'Ibu Sari',
                'client_phone' => '081999888777',
                'location' => 'Canggu, Bali',
                'package_name' => 'Paket 2',
                'project_type' => 'desain_bangun',
                'package_addons' => ['interior_3d', 'animasi_3d'],
                'building_area' => 150,
                'estimated_budget' => 16500000,
                'custom_scope_notes' => 'Include kolam renang rooftop',
                'status' => 'ongoing',
                'lead_id' => $lead->id,
                'member_ids' => [$member->id],
            ])
            ->assertSessionHasNoErrors();

        $fresh = $project->fresh();
        $this->assertSame('Villa Canggu Renovasi', $fresh->name);
        $this->assertSame('Paket 2', $fresh->package_name);
        $this->assertSame('desain_bangun', $fresh->project_type);
        $this->assertSame(['interior_3d', 'animasi_3d'], $fresh->package_addons);
        $this->assertEquals(150, $fresh->building_area);
        $this->assertSame(16500000, $fresh->estimated_budget);
        $this->assertSame('Include kolam renang rooftop', $fresh->custom_scope_notes);
        $this->assertCount(2, $fresh->members);
    }

    public function test_client_brief_template_adapts_to_building_type_and_interior_package(): void
    {
        $admin = User::factory()->admin()->create();

        // 1. Komersial project gets Komersial brief template
        $this->actingAs($admin)->post('/projects', [
            'name' => 'Kafe Kopi Senja',
            'client_name' => 'Bpk. Rudi',
            'package_name' => 'Paket 2',
            'project_type' => 'perencanaan',
            'building_type' => 'komersial',
            'status' => 'ongoing',
        ])->assertRedirect();

        $commercialProject = Project::where('name', 'Kafe Kopi Senja')->firstOrFail();
        $this->assertSame('komersial', $commercialProject->building_type);
        $commercialBrief = ProjectClientBrief::forProject($commercialProject);
        $commercialKeys = collect($commercialBrief->fields)->pluck('key')->all();
        $this->assertContains('nama_usaha', $commercialKeys);
        $this->assertContains('target_customer', $commercialKeys);
        $this->assertContains('karakter_brand', $commercialKeys);

        // 2. Interior package automatically sets building_type = interior and uses Interior template
        $this->actingAs($admin)->post('/projects', [
            'name' => 'Interior Apartemen Sudirman',
            'client_name' => 'Ibu Maya',
            'package_name' => 'Interior Design Package',
            'project_type' => 'perencanaan',
            'building_type' => 'rumah_hunian',
            'status' => 'ongoing',
        ])->assertRedirect();

        $interiorProject = Project::where('name', 'Interior Apartemen Sudirman')->firstOrFail();
        $this->assertSame('interior', $interiorProject->building_type);
        $interiorBrief = ProjectClientBrief::forProject($interiorProject);
        $interiorKeys = collect($interiorBrief->fields)->pluck('key')->all();
        $this->assertContains('jenis_ruangan', $interiorKeys);
        $this->assertContains('permasalahan_eksisting', $interiorKeys);
        $this->assertContains('preferensi_storage', $interiorKeys);

        // 3. Admin can switch an existing brief template via apply-template
        $this->actingAs($admin)
            ->post(route('projects.brief.apply-template', $commercialProject), [
                'building_type' => 'rumah_hunian',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame('rumah_hunian', $commercialProject->fresh()->building_type);
        $switchedKeys = collect($commercialBrief->fresh()->fields)->pluck('key')->all();
        $this->assertContains('ruang_lantai_1', $switchedKeys);
        $this->assertContains('daftar_penghuni', $switchedKeys);
    }

    public function test_survey_status_manual_brief_entry_and_printable_pdf_view(): void
    {
        $admin = User::factory()->admin()->create();

        // 1. Admin creates a project starting in 'survey' status
        $this->actingAs($admin)->post('/projects', [
            'name' => 'Rumah Survey Dago',
            'client_name' => 'Bpk. Ahmad',
            'package_name' => 'Paket 1',
            'project_type' => 'perencanaan',
            'building_type' => 'rumah_hunian',
            'status' => 'survey',
        ])->assertRedirect();

        $project = Project::where('name', 'Rumah Survey Dago')->firstOrFail();
        $this->assertSame('survey', $project->status);

        // 2. Admin can download/print blank survey PDF before interview
        $this->actingAs($admin)
            ->get(route('projects.brief.print', ['project' => $project->id, 'mode' => 'blank']))
            ->assertOk()
            ->assertSee('ARCHITECTURAL')
            ->assertSee('Rumah Survey Dago')
            ->assertSee('Blanko Survey');

        // 3. Admin manually inputs survey interview answers
        $this->actingAs($admin)
            ->post(route('projects.brief.responses', $project), [
                'answers' => [
                    'nama_klien' => 'Bpk. Ahmad Wijaya',
                    'lokasi_proyek' => 'Dago Pakar, Bandung',
                    'arah_rumah' => 'Selatan',
                    'prioritas_utama' => ['Estetika', 'Kenyamanan'],
                    'catatan_arsitek' => 'Lahan berkontur menghadap lembah.',
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $brief = ProjectClientBrief::forProject($project)->fresh();
        $this->assertSame('submitted', $brief->status);
        $this->assertSame('Bpk. Ahmad Wijaya', $brief->responses['nama_klien']);
        $this->assertSame(['Estetika', 'Kenyamanan'], $brief->responses['prioritas_utama']);

        // 4. Filled PDF view renders the saved answers
        $this->actingAs($admin)
            ->get(route('projects.brief.print', ['project' => $project->id, 'mode' => 'filled']))
            ->assertOk()
            ->assertSee('Bpk. Ahmad Wijaya')
            ->assertSee('Lahan berkontur menghadap lembah.');

        // 5. Direct server-side PDF download returns valid PDF binary for both blank and filled modes
        $blankPdf = $this->actingAs($admin)
            ->get(route('projects.brief.print', ['project' => $project->id, 'mode' => 'blank', 'download' => 1]))
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $blankPdf->getContent());

        $filledPdf = $this->actingAs($admin)
            ->get(route('projects.brief.print', ['project' => $project->id, 'mode' => 'filled', 'download' => 1]))
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $filledPdf->getContent());
    }

    public function test_survey_projects_are_excluded_from_timeline_and_separated_into_survey_tab(): void
    {
        $admin = User::factory()->admin()->create();
        Employee::factory()->for($admin)->create();

        $activeProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Rumah Dealing Aktif',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
        ]);

        $surveyProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Rumah Pra-Dealing Survey',
            'project_type' => 'perencanaan',
            'status' => 'survey',
        ]);

        // Default active tab: shows active project only, timeline excludes survey project
        $this->actingAs($admin)
            ->get('/projects')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Projects/Index')
                ->where('filters.tab', 'active')
                ->where('metrics.survey_projects', 1)
                ->has('projects', 1)
                ->where('projects.0.id', $activeProject->id)
                ->has('timelineProjects', 1)
                ->where('timelineProjects.0.id', $activeProject->id)
            );

        // Dedicated survey tab: shows only survey project, timeline still excludes survey
        $this->actingAs($admin)
            ->get('/projects?tab=survey')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Projects/Index')
                ->where('filters.tab', 'survey')
                ->has('projects', 1)
                ->where('projects.0.id', $surveyProject->id)
                ->has('timelineProjects', 1)
                ->where('timelineProjects.0.id', $activeProject->id)
            );
    }

    public function test_timeline_print_preview_and_pdf_download_work_cleanly(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Home Design Pak Rudy',
            'client_name' => 'Bpk. Rudy',
            'package_name' => 'Paket 3',
            'building_area' => 180,
            'start_date' => '2026-11-20',
            'status' => 'ongoing',
        ]);

        $stages = [
            ['name' => 'Tahap Konseptual V1', 'status' => 'completed', 'order' => 1],
            ['name' => 'Tahap Konseptual V2', 'status' => 'active', 'order' => 2],
            ['name' => 'Tahap Pengembangan V1', 'status' => 'pending', 'order' => 3],
            ['name' => 'Tahap Pengembangan V2', 'status' => 'pending', 'order' => 4],
            ['name' => 'DED', 'status' => 'pending', 'order' => 5],
            ['name' => 'RAB', 'status' => 'pending', 'order' => 6],
        ];

        foreach ($stages as $s) {
            ProjectStage::query()->create([
                'project_id' => $project->id,
                'name' => $s['name'],
                'order' => $s['order'],
                'status' => $s['status'],
                'update_design_date' => '2026-12-01',
                'client_response_date' => '2026-12-04',
            ]);
        }

        // 1. Print preview HTML loads cleanly with Download PDF link
        $this->actingAs($admin)
            ->get("/projects/{$project->id}/timeline/print")
            ->assertOk()
            ->assertSee('TIMELINE PEKERJAAN')
            ->assertSee('Download PDF (A4)');

        // 2. Direct PDF download returns valid A4 PDF binary
        $pdfResponse = $this->actingAs($admin)
            ->get("/projects/{$project->id}/timeline/print?download=1")
            ->assertOk();

        $this->assertStringContainsString('application/pdf', (string) $pdfResponse->headers->get('content-type'));
        $this->assertStringContainsString('Timeline-Pekerjaan-home-design-pak-rudy.pdf', (string) $pdfResponse->headers->get('content-disposition'));
        $pdfContent = (string) $pdfResponse->getContent();
        $this->assertStringStartsWith('%PDF-', $pdfContent);
        // Ensure full 6-stage Paket 3 timeline fits cleanly on 1 A4 page
        $pageCount = preg_match_all('/\/Type\s*\/Page\b/', $pdfContent);
        $this->assertSame(1, $pageCount, 'Expected 6-stage Paket 3 timeline PDF to fit on 1 A4 page');
    }

    public function test_planning_timeline_sorts_active_projects_by_nearest_stage_deadline_first(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $today = now();
        $urgentDate = $today->copy()->addDays(2)->format('Y-m-d');
        $laterDate = $today->copy()->addDays(18)->format('Y-m-d');

        $olderLaterDeadline = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Lama Deadline Jauh',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'start_date' => $today->copy()->subDays(90)->format('Y-m-d'),
            'due_date' => $today->copy()->addDays(26)->format('Y-m-d'),
        ]);
        ProjectStage::query()->create([
            'project_id' => $olderLaterDeadline->id,
            'name' => 'DED Final',
            'order' => 1,
            'status' => 'active',
            'update_design_date' => $laterDate,
        ]);

        $newerUrgentDeadline = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Baru Deadline Dekat',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'start_date' => $today->copy()->subDays(4)->format('Y-m-d'),
            'due_date' => $today->copy()->addDays(23)->format('Y-m-d'),
        ]);
        ProjectStage::query()->create([
            'project_id' => $newerUrgentDeadline->id,
            'name' => 'Konseptual V1',
            'order' => 1,
            'status' => 'active',
            'update_design_date' => $urgentDate,
        ]);

        $finalReviewProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Review Akhir Klien',
            'project_type' => 'perencanaan',
            'status' => 'final_review',
            'start_date' => $today->copy()->subDays(120)->format('Y-m-d'),
            'due_date' => $today->copy()->subDays(2)->format('Y-m-d'),
        ]);

        $doneProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Sudah Selesai',
            'project_type' => 'perencanaan',
            'status' => 'done',
            'start_date' => $today->copy()->subDays(150)->format('Y-m-d'),
            'due_date' => $today->copy()->subDays(45)->format('Y-m-d'),
        ]);

        $this->actingAs($admin)
            ->get('/projects')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Projects/Index')
                ->has('timelineProjects', 4)
                ->where('timelineProjects.0.id', $newerUrgentDeadline->id)
                ->where('timelineProjects.0.next_deadline', $urgentDate)
                ->where('timelineProjects.1.id', $olderLaterDeadline->id)
                ->where('timelineProjects.1.next_deadline', $laterDate)
                ->where('timelineProjects.2.id', $finalReviewProject->id)
                ->where('timelineProjects.3.id', $doneProject->id)
            );
    }

    public function test_planning_project_tabs_separate_active_final_review_done_and_survey(): void
    {
        $admin = User::factory()->superAdmin()->create();

        $activeProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
        ]);
        $finalReviewProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'project_type' => 'perencanaan',
            'status' => 'final_review',
        ]);
        $doneProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'project_type' => 'perencanaan',
            'status' => 'done',
        ]);
        $surveyProject = Project::factory()->create([
            'owner_id' => $admin->id,
            'project_type' => 'perencanaan',
            'status' => 'survey',
        ]);

        $this->actingAs($admin)
            ->get('/projects')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.tab', 'active')
                ->where('metrics.ongoing_projects', 1)
                ->where('metrics.final_review_projects', 1)
                ->where('metrics.done_projects', 1)
                ->where('metrics.survey_projects', 1)
                ->has('projects', 1)
                ->where('projects.0.id', $activeProject->id)
            );

        $this->actingAs($admin)
            ->get('/projects?tab=final_review')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.tab', 'final_review')
                ->has('projects', 1)
                ->where('projects.0.id', $finalReviewProject->id)
            );

        $this->actingAs($admin)
            ->get('/projects?tab=done')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.tab', 'done')
                ->has('projects', 1)
                ->where('projects.0.id', $doneProject->id)
            );

        $this->actingAs($admin)
            ->get('/projects?tab=survey')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.tab', 'survey')
                ->has('projects', 1)
                ->where('projects.0.id', $surveyProject->id)
            );
    }

    public function test_quick_status_update_supports_final_review_done_and_enforces_authorization(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $lead = User::factory()->create();
        $member = User::factory()->create();

        $project = Project::factory()->create([
            'owner_id' => $admin->id,
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'progress_percent' => 40,
        ]);

        $project->members()->attach([
            $lead->id => ['role_in_project' => 'Lead Architect'],
            $member->id => ['role_in_project' => 'Tim Desain'],
        ]);

        $stage1 = ProjectStage::query()->create([
            'project_id' => $project->id,
            'name' => 'Tahap Konseptual V1',
            'order' => 1,
            'status' => 'active',
        ]);
        $stage2 = ProjectStage::query()->create([
            'project_id' => $project->id,
            'name' => 'DED & RAB',
            'order' => 2,
            'status' => 'pending',
        ]);

        // Regular non-lead member is forbidden
        $this->actingAs($member)
            ->patch("/projects/{$project->id}/status", ['status' => 'final_review'])
            ->assertForbidden();

        // Lead Architect can switch to final_review without altering stages
        $this->actingAs($lead)
            ->patch("/projects/{$project->id}/status", ['status' => 'final_review'])
            ->assertRedirect();

        $project->refresh();
        $this->assertSame('final_review', $project->status);
        $this->assertSame('active', $stage1->fresh()->status);
        $this->assertSame('pending', $stage2->fresh()->status);

        // Marking project as done sets progress to 100% and completes all stages
        $this->actingAs($admin)
            ->patch("/projects/{$project->id}/status", ['status' => 'done'])
            ->assertRedirect();

        $project->refresh();
        $this->assertSame('done', $project->status);
        $this->assertSame(100, $project->progress_percent);
        $this->assertSame('completed', $stage1->fresh()->status);
        $this->assertSame('completed', $stage2->fresh()->status);

        // Re-opening from done recalculates progress from tasks (0 tasks -> 0%)
        $this->actingAs($admin)
            ->patch("/projects/{$project->id}/status", ['status' => 'ongoing'])
            ->assertRedirect();

        $project->refresh();
        $this->assertSame('ongoing', $project->status);
        $this->assertSame(0, $project->progress_percent);
    }

    public function test_planning_timeline_never_ranks_stale_past_or_unscheduled_projects_above_upcoming_deadlines(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $today = now();

        $upcomingSoon = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Deadline Besok',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'start_date' => $today->copy()->subDays(5)->format('Y-m-d'),
            'due_date' => $today->copy()->addDays(15)->format('Y-m-d'),
        ]);
        ProjectStage::query()->create([
            'project_id' => $upcomingSoon->id,
            'name' => 'Konseptual V1',
            'order' => 1,
            'status' => 'active',
            'update_design_date' => $today->copy()->addDays(2)->format('Y-m-d'),
        ]);

        // Mimics "Kosan La Valley": had an old past stage date, then due_date was pushed out to February (+70 days)
        $pushedToLaterMonth = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Kosan La Valley II',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'start_date' => $today->copy()->subDays(40)->format('Y-m-d'),
            'due_date' => $today->copy()->addDays(70)->format('Y-m-d'),
        ]);
        ProjectStage::query()->create([
            'project_id' => $pushedToLaterMonth->id,
            'name' => 'K V1',
            'order' => 1,
            'status' => 'active',
            'update_design_date' => $today->copy()->subDays(20)->format('Y-m-d'),
        ]);

        // Only stale past dates, no future deadline
        $staleOnly = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Jadwal Lama',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'start_date' => $today->copy()->subDays(60)->format('Y-m-d'),
            'due_date' => $today->copy()->subDays(10)->format('Y-m-d'),
        ]);
        ProjectStage::query()->create([
            'project_id' => $staleOnly->id,
            'name' => 'K V1',
            'order' => 1,
            'status' => 'active',
            'update_design_date' => $today->copy()->subDays(25)->format('Y-m-d'),
        ]);

        // No dates at all
        $unscheduled = Project::factory()->create([
            'owner_id' => $admin->id,
            'name' => 'Proyek Belum Dijadwalkan',
            'project_type' => 'perencanaan',
            'status' => 'ongoing',
            'start_date' => null,
            'due_date' => null,
        ]);

        $this->actingAs($admin)
            ->get('/projects')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Projects/Index')
                ->has('timelineProjects', 4)
                ->where('timelineProjects.0.id', $upcomingSoon->id)
                ->where('timelineProjects.1.id', $pushedToLaterMonth->id)
                ->where('timelineProjects.1.next_deadline', $today->copy()->addDays(70)->format('Y-m-d'))
                ->where('timelineProjects.2.id', $staleOnly->id)
                ->where('timelineProjects.3.id', $unscheduled->id)
            );
    }
}
