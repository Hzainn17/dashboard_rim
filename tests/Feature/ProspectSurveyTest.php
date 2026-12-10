<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Project;
use App\Models\ProjectClientBrief;
use App\Models\ProspectSurvey;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class ProspectSurveyTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_super_admin_and_admin_project_can_access_prospect_surveys(): void
    {
        $superAdmin = User::factory()->superAdmin()->create();
        $adminProject = User::factory()->create(['name' => 'Rindi Admin Project']);
        Employee::factory()->create([
            'user_id' => $adminProject->id,
            'position' => 'Admin Project',
            'department' => 'Administrasi',
        ]);

        $drafter = User::factory()->create(['name' => 'Drafter Biasa']);
        Employee::factory()->create([
            'user_id' => $drafter->id,
            'position' => 'Drafter',
            'department' => 'Perencanaan',
        ]);

        $supervisor = User::factory()->create(['name' => 'Reza Lapangan']);
        Employee::factory()->create([
            'user_id' => $supervisor->id,
            'position' => 'Site Supervisor',
            'department' => 'Pembangunan',
            'work_type' => 'lapangan',
        ]);

        $this->actingAs($superAdmin)->get(route('prospect-surveys.index'))->assertOk();
        $this->actingAs($adminProject)->get(route('prospect-surveys.index'))->assertOk();
        $this->actingAs($drafter)->get(route('prospect-surveys.index'))->assertForbidden();
        $this->actingAs($supervisor)->get(route('prospect-surveys.index'))->assertForbidden();
    }

    public function test_full_prospect_survey_lifecycle_unlock_pdf_and_convert_to_planning_and_field(): void
    {
        $adminProject = User::factory()->create(['name' => 'Rindi Admin Project']);
        Employee::factory()->create([
            'user_id' => $adminProject->id,
            'position' => 'Admin Project',
            'department' => 'Administrasi',
        ]);

        // 1. Create prospect survey without creating any Project
        $this->actingAs($adminProject)
            ->post(route('prospect-surveys.store'), [
                'client_name' => 'Bpk. Wahyu',
                'client_phone' => '081234567890',
                'project_title' => 'Survey Rumah 2 Lantai Antapani',
                'location' => 'Antapani, Bandung',
                'building_type' => 'rumah_hunian',
                'survey_date' => '2026-12-12',
                'notes' => 'Klien belum pasti desain atau langsung bangun',
            ])
            ->assertRedirect();

        $this->assertSame(0, Project::query()->count());
        $survey = ProspectSurvey::query()->firstOrFail();

        // Replace fields with compact set (text + file) to test submission & file migration cleanly
        $survey->update([
            'fields' => [
                [
                    'key' => 'catatan_lahan',
                    'section' => 'Data Lahan',
                    'label' => 'Catatan Kondisi Lahan',
                    'type' => 'text',
                    'required' => true,
                ],
                [
                    'key' => 'foto_lahan',
                    'section' => 'Dokumentasi',
                    'label' => 'Foto Eksisting Lahan',
                    'type' => 'files',
                    'required' => false,
                ],
            ],
        ]);

        // 2. Public client submits answers + photo
        $this->get(route('prospect-surveys.public.show', $survey->token))->assertOk();

        $this->post(route('prospect-surveys.public.submit', $survey->token), [
            'answers' => [
                'catatan_lahan' => 'Kavling hoek ukuran 10x15m',
            ],
            'files' => [
                'foto_lahan' => [UploadedFile::fake()->image('lahan.jpg', 800, 600)],
            ],
        ])->assertRedirect();

        $survey->refresh();
        $this->assertSame('submitted', $survey->form_status);
        $this->assertNotNull($survey->submitted_at);
        $this->assertSame('Kavling hoek ukuran 10x15m', $survey->responses['catatan_lahan'] ?? null);
        $this->assertCount(1, $survey->responses['foto_lahan'] ?? []);

        $uploadedUrl = $survey->responses['foto_lahan'][0]['url'];
        $this->get($uploadedUrl)->assertOk();

        // Locked after submit
        $this->post(route('prospect-surveys.public.submit', $survey->token), [
            'answers' => ['catatan_lahan' => 'Blocked edit'],
        ])->assertForbidden();

        // 3. Admin unlocks form -> client can edit & resubmit using same token
        $this->actingAs($adminProject)
            ->post(route('prospect-surveys.unlock', $survey))
            ->assertRedirect();

        $survey->refresh();
        $this->assertSame('sent', $survey->form_status);
        $this->assertNull($survey->submitted_at);

        $this->post(route('prospect-surveys.public.submit', $survey->token), [
            'answers' => [
                'catatan_lahan' => 'Kavling hoek ukuran 10x16m (revisi)',
            ],
            'existing' => [
                'foto_lahan' => [$uploadedUrl],
            ],
        ])->assertRedirect();

        $survey->refresh();
        $this->assertSame('Kavling hoek ukuran 10x16m (revisi)', $survey->responses['catatan_lahan'] ?? null);

        // 4. Download Blank & Filled PDF
        $pdfBlank = $this->actingAs($adminProject)->get(route('prospect-surveys.print', ['survey' => $survey->id, 'mode' => 'blank']));
        $pdfBlank->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdfBlank->getContent());

        $pdfFilled = $this->actingAs($adminProject)->get(route('prospect-surveys.print', ['survey' => $survey->id, 'mode' => 'filled']));
        $pdfFilled->assertOk();
        $this->assertStringStartsWith('%PDF-', $pdfFilled->getContent());

        // 5. Convert 1-click to Planning Project -> answers & files migrate to Stage 1 ProjectClientBrief
        $this->actingAs($adminProject)
            ->post(route('prospect-surveys.convert-planning', $survey))
            ->assertRedirect();

        $survey->refresh();
        $this->assertSame('converted_planning', $survey->prospect_status);
        $this->assertNotNull($survey->converted_project_id);

        $project = Project::query()->findOrFail($survey->converted_project_id);
        $this->assertSame('perencanaan', $project->project_type);

        $migratedBrief = ProjectClientBrief::query()
            ->where('project_id', $project->id)
            ->where('stage_key', 'survey')
            ->firstOrFail();

        $this->assertSame('Kavling hoek ukuran 10x16m (revisi)', $migratedBrief->responses['catatan_lahan'] ?? null);
        $this->assertCount(1, $migratedBrief->responses['foto_lahan'] ?? []);
        $migratedFileUrl = $migratedBrief->responses['foto_lahan'][0]['url'];
        $this->assertStringStartsWith('/brief/', $migratedFileUrl);
        $this->get($migratedFileUrl)->assertOk();

        // 6. Test second prospect converting to Field / Construction Project
        $fieldSurvey = ProspectSurvey::query()->create([
            'client_name' => 'Bu Sari',
            'project_title' => 'Renovasi Dapur & Carport',
            'building_type' => 'rumah_hunian',
            'prospect_status' => 'survey',
            'token' => 'field-survey-token-1234567890abcdef1234',
            'form_status' => 'draft',
            'fields' => [],
            'responses' => [],
            'created_by' => $adminProject->id,
        ]);

        $this->actingAs($adminProject)
            ->post(route('prospect-surveys.convert-field', $fieldSurvey))
            ->assertRedirect();

        $fieldSurvey->refresh();
        $this->assertSame('converted_field', $fieldSurvey->prospect_status);
        $fieldProject = Project::query()->findOrFail($fieldSurvey->converted_project_id);
        $this->assertSame('pembangunan', $fieldProject->project_type);
    }
}
