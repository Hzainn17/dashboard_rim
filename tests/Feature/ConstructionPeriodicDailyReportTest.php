<?php

namespace Tests\Feature;

use App\Models\ConstructionDailyReport;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionPhase3Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConstructionPeriodicDailyReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_periodic_daily_report_pdf_exports_selected_reports_and_inline_mode(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::query()->create([
            'project_code' => 'PRJ-030',
            'name' => 'Rumah Tropis Bandung',
            'client_name' => 'Bpk. Tommy',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 500_000_000,
            'progress_percent' => 45,
            'owner_id' => $admin->id,
        ]);

        $rep1 = ConstructionDailyReport::query()->create([
            'ref_no' => 'LHP-1226-0001',
            'project_id' => $project->id,
            'report_date' => '2026-12-14',
            'weather_morning' => 'cerah',
            'weather_afternoon' => 'cerah',
            'progress_percent' => 40,
            'status' => 'final',
            'work_summary' => 'Pemasangan bekisting kolom',
            'work_items' => [['title' => 'Pemasangan bekisting kolom', 'area' => 'Lt 1', 'volume' => '', 'status' => 'selesai', 'notes' => '']],
            'created_by' => $admin->id,
        ]);

        $rep2 = ConstructionDailyReport::query()->create([
            'ref_no' => 'LHP-1226-0002',
            'project_id' => $project->id,
            'report_date' => '2026-12-15',
            'weather_morning' => 'hujan_ringan',
            'weather_afternoon' => 'hujan_ringan',
            'progress_percent' => 45,
            'status' => 'final',
            'work_summary' => 'Pengecoran sloof belakang',
            'work_items' => [['title' => 'Pengecoran sloof belakang', 'area' => 'Belakang', 'volume' => '', 'status' => 'selesai', 'notes' => '']],
            'created_by' => $admin->id,
        ]);

        $downloadRes = $this->actingAs($admin)->get(route('construction.office.daily-reports.export-pdf', [
            'report_ids' => [$rep1->id, $rep2->id],
            'period_preset' => 'weekly',
            'audience' => 'client',
            'include_photos' => 0,
            'week_label' => 'WEEK 02',
            'prepared_by_name' => 'Rindi Eka Putri',
            'approved_by_name' => 'Rahman Hakim',
            'checked_by_name' => 'Reza Hardi',
        ]));
        $downloadRes->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $downloadRes->headers->get('content-type'));
        $this->assertStringContainsString('attachment;', (string) $downloadRes->headers->get('content-disposition'));

        // Verify exact PDF page count: 1 Cover + 2 LHP days + 1 Summary = 4 pages (no stray blank pages)
        $pdfBytes = (string) $downloadRes->getContent();
        preg_match_all('/\/Type\s*\/Page\b(?!\s*s)/', $pdfBytes, $pageMatches);
        $this->assertCount(4, $pageMatches[0], 'Expected exactly 4 PDF pages (1 cover + 2 LHP + 1 summary).');

        $inlineRes = $this->actingAs($admin)->get(route('construction.office.daily-reports.export-pdf', [
            'project_ids' => [$project->id],
            'date_from' => '2026-12-01',
            'date_to' => '2026-12-31',
            'period_preset' => 'monthly',
            'audience' => 'company',
            'inline' => 1,
        ]));
        $inlineRes->assertOk();
        $this->assertStringContainsString('inline;', (string) $inlineRes->headers->get('content-disposition'));
    }

    public function test_periodic_blade_respects_project_selection_audience_and_has_no_version_badge(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $projectA = Project::query()->create([
            'project_code' => 'PRJ-031',
            'name' => 'Proyek Terpilih A',
            'client_name' => 'Klien A',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 200_000_000,
            'progress_percent' => 50,
            'owner_id' => $admin->id,
        ]);
        $projectB = Project::query()->create([
            'project_code' => 'PRJ-032',
            'name' => 'Proyek Tidak Terpilih B',
            'client_name' => 'Klien B',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 150_000_000,
            'progress_percent' => 20,
            'owner_id' => $admin->id,
        ]);

        $groups = [
            [
                'project' => $projectA,
                'project_code' => 'PRJ-031',
                'project_name' => 'Proyek Terpilih A',
                'client_name' => 'Klien A',
                'location' => 'Bandung',
                'progress_percent' => 50,
                'total_reports' => 1,
                'weather_summary' => '1 Cerah',
                'total_work_items' => 1,
                'total_photos' => 0,
                'avg_workers_present' => 5,
                'total_purchases_count' => 1,
                'total_purchases_spend' => 250_000,
                'week_label' => 'WEEK 02',
                'cover_date_range' => '14 - 14 DECEMBER 2026',
                'date_range_label' => '14 Desember 2026',
                'entries' => [
                    [
                        'id' => 1,
                        'ref_no' => 'LHP-1226-0001',
                        'date_iso' => '2026-12-14',
                        'day_name' => 'Senin',
                        'day_name_en' => 'Monday',
                        'date_long' => '14 Desember 2026',
                        'date_short' => '14/12/2026',
                        'date_pill_en' => 'Dec 14, 2026',
                        'weather_label' => 'Cerah',
                        'weather_label_en' => 'Sunny',
                        'checklist_note' => 'Exported from RIM Konstruksi',
                        'progress_percent' => 50,
                        'work_summary' => 'Pemasangan atap baja ringan',
                        'work_items' => [['title' => 'Pemasangan atap baja ringan', 'area' => 'Lt 2', 'volume' => '', 'status' => 'selesai', 'notes' => '']],
                        'issues' => null,
                        'tomorrow_plan' => 'Lanjut genteng',
                        'reporter_name' => 'Rindi Eka Putri',
                        'workers_present' => 5,
                        'attendance' => ['present_count' => 5, 'half_day_count' => 0, 'sick_count' => 0, 'permit_count' => 0, 'absent_count' => 0],
                        'purchases_count' => 1,
                        'purchases_spend' => 250_000,
                        'purchase_invoices' => [
                            ['supplier_name' => 'TB Maju Jaya', 'invoice_number' => 'INV-01', 'payment_type' => 'cash', 'total_amount' => 250_000],
                        ],
                        'embedded_photos' => [
                            ['type' => 'before', 'caption' => 'Kondisi awal', 'work_item_index' => 0, 'data_uri' => 'data:image/jpeg;base64,beforepic'],
                            ['type' => 'after', 'caption' => 'Hasil akhir', 'work_item_index' => 0, 'data_uri' => 'data:image/jpeg;base64,afterpic'],
                            ['type' => 'progress', 'caption' => 'Foto umum', 'work_item_index' => null, 'data_uri' => 'data:image/jpeg;base64,generalpic'],
                        ],
                        'photo_count' => 3,
                    ],
                ],
            ],
        ];

        $clientHtml = view('construction.periodic-daily-report-pdf', [
            'periodTitle' => 'Laporan Progres Mingguan',
            'coverTitleLine1' => 'weekly',
            'coverTitleLine2' => 'daily report',
            'isClientVersion' => true,
            'includePhotos' => true,
            'groups' => $groups,
            'generatedDateLong' => '28 Desember 2026',
            'office' => null,
            'logoDataUri' => null,
            'coverWaveDataUri' => 'data:image/png;base64,wave',
            'stampDataUri' => 'data:image/png;base64,stamp',
            'signatureDataUri' => 'data:image/png;base64,founder',
            'adminProjectSigDataUri' => 'data:image/png;base64,rindi',
            'siteSupervisorSigDataUri' => 'data:image/png;base64,reza',
            'signers' => [
                'prepared_by_name' => 'Rindi Eka Putri',
                'approved_by_name' => 'Rahman Hakim',
                'checked_by_name' => 'Reza Hardi',
            ],
        ])->render();

        $companyHtml = view('construction.periodic-daily-report-pdf', [
            'periodTitle' => 'Laporan Progres Mingguan',
            'coverTitleLine1' => 'weekly',
            'coverTitleLine2' => 'daily report',
            'isClientVersion' => false,
            'includePhotos' => true,
            'groups' => $groups,
            'generatedDateLong' => '28 Desember 2026',
            'office' => null,
            'logoDataUri' => null,
            'coverWaveDataUri' => 'data:image/png;base64,wave',
            'stampDataUri' => 'data:image/png;base64,stamp',
            'signatureDataUri' => 'data:image/png;base64,founder',
            'adminProjectSigDataUri' => 'data:image/png;base64,rindi',
            'siteSupervisorSigDataUri' => 'data:image/png;base64,reza',
            'signers' => [
                'prepared_by_name' => 'Siti Admin',
                'approved_by_name' => 'Budi Direktur',
                'checked_by_name' => 'Andi Pengawas',
            ],
        ])->render();

        // Cover page assertions
        $this->assertStringContainsString('Consultant &amp; Contractor', $clientHtml);
        $this->assertStringContainsString('weekly<br>daily report', $clientHtml);
        $this->assertStringContainsString('WEEK 02', $clientHtml);
        $this->assertStringContainsString('14 - 14 DECEMBER 2026', $clientHtml);
        $this->assertStringContainsString('PROYEK TERPILIH A', $clientHtml);
        $this->assertStringContainsString('data:image/png;base64,wave', $clientHtml);

        // Middle LHP page, photos & audience assertions
        $this->assertStringContainsString('Daily Report (LHP)', $clientHtml);
        $this->assertStringContainsString('data:image/jpeg;base64,beforepic', $clientHtml);
        $this->assertStringContainsString('data:image/jpeg;base64,afterpic', $clientHtml);
        $this->assertStringContainsString('Dokumentasi Foto Hari Ini', $clientHtml);
        $this->assertStringContainsString('data:image/jpeg;base64,generalpic', $clientHtml);
        $this->assertStringContainsString('Proyek Terpilih A', $clientHtml);
        $this->assertStringNotContainsString($projectB->name, $clientHtml);
        $this->assertStringNotContainsString('TB Maju Jaya', $clientHtml);
        $this->assertStringNotContainsString('PEMBELIAN MATERIAL', $clientHtml);
        $this->assertStringNotContainsString('VERSI KLIEN', $clientHtml);
        $this->assertStringNotContainsString('VERSI PERUSAHAAN', $clientHtml);

        // Summary page + 3 signatures assertions
        $this->assertStringContainsString('daily report<br>summary', $clientHtml);
        $this->assertStringContainsString('DAILY REPORT ATTACHMENT CHECKLIST', $clientHtml);
        $this->assertStringContainsString('Attached', $clientHtml);
        $this->assertStringContainsString('Monday', $clientHtml);
        $this->assertStringContainsString('Dec 14, 2026', $clientHtml);
        $this->assertStringContainsString('RINDI EKA PUTRI', $clientHtml);
        $this->assertStringContainsString('RAHMAN HAKIM', $clientHtml);
        $this->assertStringContainsString('REZA HARDI', $clientHtml);
        $this->assertStringContainsString('data:image/png;base64,rindi', $clientHtml);
        $this->assertStringContainsString('data:image/png;base64,stamp', $clientHtml);
        $this->assertStringContainsString('data:image/png;base64,founder', $clientHtml);
        $this->assertStringContainsString('data:image/png;base64,reza', $clientHtml);

        // Company version & custom signer override assertions
        $this->assertStringContainsString('TB Maju Jaya', $companyHtml);
        $this->assertStringContainsString('Rp 250.000', $companyHtml);
        $this->assertStringContainsString('SITI ADMIN', $companyHtml);
        $this->assertStringContainsString('BUDI DIREKTUR', $companyHtml);
        $this->assertStringContainsString('ANDI PENGAWAS', $companyHtml);
        $this->assertStringNotContainsString('VERSI KLIEN', $companyHtml);
        $this->assertStringNotContainsString('VERSI PERUSAHAAN', $companyHtml);
    }

    public function test_brand_asset_route_serves_official_stamp_and_signature_and_blocks_unknown_files(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $staff = User::factory()->create();

        foreach ([
            'rim-stamp.png',
            'rim-signature.png',
            'rim-signature-admin-project.png',
            'rim-signature-site-supervisor.png',
            'rim-cover-wave.png',
        ] as $asset) {
            $this->actingAs($admin)
                ->get(route('construction.brand-asset', $asset))
                ->assertOk()
                ->assertHeader('content-type', 'image/png');
        }

        $this->actingAs($admin)
            ->get(route('construction.brand-asset', 'secret.env'))
            ->assertNotFound();

        $this->actingAs($staff)
            ->get(route('construction.brand-asset', 'rim-stamp.png'))
            ->assertForbidden();
    }

    public function test_cover_title_is_always_weekly_daily_report_even_for_monthly_or_custom_preset(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::query()->create([
            'project_code' => 'PRJ-034',
            'name' => 'Rumah Preset Bulanan',
            'client_name' => 'Bpk. Hendra',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 300_000_000,
            'progress_percent' => 50,
            'owner_id' => $admin->id,
        ]);

        $rep = ConstructionDailyReport::query()->create([
            'ref_no' => 'LHP-1226-0099',
            'project_id' => $project->id,
            'report_date' => '2026-12-18',
            'weather_morning' => 'cerah',
            'weather_afternoon' => 'cerah',
            'progress_percent' => 50,
            'status' => 'final',
            'work_summary' => 'Pemasangan plafon gypsum',
            'work_items' => [['title' => 'Pemasangan plafon gypsum', 'area' => 'Lt 1', 'volume' => '', 'status' => 'selesai', 'notes' => '']],
            'created_by' => $admin->id,
        ]);

        foreach (['weekly', 'monthly', 'custom'] as $preset) {
            $res = $this->actingAs($admin)->get(route('construction.office.daily-reports.export-pdf', [
                'report_ids' => [$rep->id],
                'period_preset' => $preset,
                'audience' => 'client',
                'include_photos' => 0,
            ]));
            $res->assertOk();
            $this->assertStringContainsString('application/pdf', (string) $res->headers->get('content-type'));

            $pdfBytes = (string) $res->getContent();
            preg_match_all('/\/Type\s*\/Page\b(?!\s*s)/', $pdfBytes, $pageMatches);
            $this->assertCount(3, $pageMatches[0], "Preset {$preset} should render exactly 3 pages (1 cover + 1 LHP + 1 summary).");
        }
    }

    public function test_project_report_pdf_renders_with_embedded_brand_stamp_and_signature(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::query()->create([
            'project_code' => 'PRJ-033',
            'name' => 'Rumah Pengesahan TTD',
            'client_name' => 'Bpk. Budi',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 300_000_000,
            'progress_percent' => 60,
            'owner_id' => $admin->id,
        ]);

        $res = $this->actingAs($admin)->get(route('construction.projects.reports.pdf', [
            'project' => $project->id,
            'section' => 'overview',
        ]));
        $res->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $res->headers->get('content-type'));

        // Confirm Blade embeds actual base64 stamp & signature when passed from resources/assets/brand
        $stampB64 = 'data:image/png;base64,'.base64_encode((string) file_get_contents(resource_path('assets/brand/rim-stamp.png')));
        $sigB64 = 'data:image/png;base64,'.base64_encode((string) file_get_contents(resource_path('assets/brand/rim-signature.png')));

        $reportData = app(ConstructionPhase3Service::class)->buildProjectReportData(
            $project,
            '2026-12-01',
            '2026-12-28',
            0.0,
        );

        $html = view('construction.project-report-pdf', [
            'project' => $project,
            'report' => $reportData,
            'section' => 'overview',
            'office' => null,
            'logoDataUri' => null,
            'stampDataUri' => $stampB64,
            'signatureDataUri' => $sigB64,
        ])->render();

        $this->assertStringContainsString('Cap RIM Projects', $html);
        $this->assertStringContainsString('TTD Rahman Hakim', $html);
        $this->assertStringContainsString('data:image/png;base64,', $html);
    }
}
