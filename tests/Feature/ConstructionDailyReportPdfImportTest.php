<?php

namespace Tests\Feature;

use App\Models\ConstructionDailyReport;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionPhase2Service;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class ConstructionDailyReportPdfImportTest extends TestCase
{
    use RefreshDatabase;

    private function buildSyntheticHolsitePdf(string $dateText = '19 Desember 2026', string $weather = 'Hujan', string $issue = 'Hujan sore'): string
    {
        $hex = fn (string $s): string => '<'.strtoupper(bin2hex(mb_convert_encoding($s, 'Windows-1252', 'UTF-8'))).'>';

        $page1Content = implode("\n", [
            'BT',
            '/F2 12 Tf ['.$hex('TANGGAL').' 0] TJ',
            '/F2 10 Tf ['.$hex('19 ').' 0] TJ',
            '/F2 10 Tf ['.$hex(substr($dateText, 3)).' 0] TJ',
            '/F2 10 Tf ['.$hex('CUACA').' 0] TJ',
            '/F2 10 Tf ['.$hex($weather).' 0] TJ',
            '/F2 10 Tf ['.$hex('PEKERJAAN').' 0] TJ',
            '/F2 10 Tf ['.$hex('2 ').' 0] TJ',
            '/F2 10 Tf ['.$hex('item').' 0] TJ',
            '/F2 10 Tf ['.$hex('1').' 0] TJ',
            '/F2 10 Tf ['.$hex('Pek. Fabrikasi Bekisting').' 0] TJ',
            '/F2 10 Tf ['.$hex('SEBELUM').' 0] TJ',
            '/F2 10 Tf ['.$hex('—').' 0] TJ',
            '/F2 10 Tf ['.$hex('SESUDAH').' 0] TJ',
            '/F2 10 Tf ['.$hex('—').' 0] TJ',
            '/F2 10 Tf ['.$hex('2').' 0] TJ',
            '/F2 10 Tf ['.$hex('pek. Pengecoran Balok Area Depan').' 0] TJ',
            '/F2 10 Tf ['.$hex('SEBELUM').' 0] TJ',
            '/F2 10 Tf ['.$hex('—').' 0] TJ',
            '/F2 10 Tf ['.$hex('SESUDAH').' 0] TJ',
            'ET',
            '[] 0 d',
            'q /I2 Do Q',
            'BT',
            '/F2 10 Tf ['.$hex('PEMBELIAN MATERIAL').' 0] TJ',
            '/F2 10 Tf ['.$hex('Bintang Putra').' 0] TJ',
            '/F2 10 Tf ['.$hex('KENDALA').' 0] TJ',
            '/F2 10 Tf ['.$hex($issue).' 0] TJ',
            '/F2 10 Tf ['.$hex('CATATAN').' 0] TJ',
            '/F2 10 Tf ['.$hex('Lanjut besok pagi').' 0] TJ',
            '/F2 10 Tf ['.$hex('RE').' 0] TJ',
            '/F2 10 Tf ['.$hex('Penginput: ').' 0] TJ',
            '/F2 10 Tf ['.$hex('Rindi Eka Putri').' 0] TJ',
            'ET',
        ]);

        $compressed = gzcompress($page1Content);
        // Minimal valid JPEG SOI..EOI bytes
        $fakeJpeg = "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xD9";

        return "%PDF-1.4\n"
            ."1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
            ."2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
            ."3 0 obj\n<< /Type /Page /Parent 2 0 R /Contents 4 0 R /Resources 5 0 R >>\nendobj\n"
            ."4 0 obj\n<< /Length ".strlen($compressed)." /Filter /FlateDecode >>\nstream\n{$compressed}\nendstream\nendobj\n"
            ."5 0 obj\n<< /XObject << /I2 6 0 R >> >>\nendobj\n"
            ."6 0 obj\n<< /Type /XObject /Subtype /Image /Width 10 /Height 10 /Filter /DCTDecode /Length ".strlen($fakeJpeg)." >>\nstream\n{$fakeJpeg}\nendstream\nendobj\n"
            ."%%EOF\n";
    }

    public function test_bulk_import_holsite_pdf_extracts_items_photos_and_respects_overwrite(): void
    {
        $createdPhotoPaths = [];

        try {
            $admin = User::factory()->superAdmin()->create();
            $reporter = User::factory()->create(['name' => 'Rindi Eka Putri']);

            $project = Project::query()->create([
                'project_code' => 'PRJ-020',
                'name' => 'Tommy House Design & Construction',
                'client_name' => 'Pak Tommy',
                'project_type' => 'pembangunan',
                'status' => 'ongoing',
                'estimated_budget' => 100_000_000,
                'progress_percent' => 35,
                'owner_id' => $admin->id,
            ]);

            $pdfBytes = $this->buildSyntheticHolsitePdf('19 Desember 2026', 'Hujan', 'Hujan sore');
            $upload = UploadedFile::fake()->createWithContent('lhp-19-des-2026.pdf', $pdfBytes);

            $this->actingAs($admin)
                ->post(route('construction.projects.daily-reports.import-pdf', $project), [
                    'pdfs' => [$upload],
                    'overwrite' => false,
                ])
                ->assertRedirect()
                ->assertSessionHas('success');

            $report = ConstructionDailyReport::query()->where('project_id', $project->id)->firstOrFail();
            $this->assertSame('2026-12-19', $report->report_date->format('Y-m-d'));
            $this->assertSame('hujan_ringan', $report->weather_morning);
            $this->assertSame('Hujan sore', $report->issues);
            $this->assertSame('Lanjut besok pagi', $report->tomorrow_plan);
            $this->assertSame($reporter->id, $report->created_by);
            $this->assertCount(2, $report->work_items);
            $this->assertSame('Pek. Fabrikasi Bekisting', $report->work_items[0]['title']);
            $this->assertCount(1, $report->photos);
            $this->assertSame('after', $report->photos[0]['type']);
            $this->assertSame(1, $report->photos[0]['work_item_index']);
            $this->assertStringStartsWith('/uploads/construction/', $report->photos[0]['url']);
            $photoAbs = public_path(ltrim($report->photos[0]['url'], '/'));
            $createdPhotoPaths[] = $photoAbs;
            $this->assertFileExists($photoAbs);

            // Re-import without overwrite skips
            $updatedPdf = UploadedFile::fake()->createWithContent(
                'lhp-19-des-2026-v2.pdf',
                $this->buildSyntheticHolsitePdf('19 Desember 2026', 'Cerah', 'Revisi kendala'),
            );
            $this->actingAs($admin)
                ->post(route('construction.projects.daily-reports.import-pdf', $project), [
                    'pdfs' => [$updatedPdf],
                    'overwrite' => false,
                ])
                ->assertRedirect()
                ->assertSessionHas('success');

            $report->refresh();
            $this->assertSame('Hujan sore', $report->issues);

            // Re-import WITH overwrite updates record
            $this->actingAs($admin)
                ->post(route('construction.projects.daily-reports.import-pdf', $project), [
                    'pdfs' => [$updatedPdf],
                    'overwrite' => true,
                ])
                ->assertRedirect()
                ->assertSessionHas('success');

            $report->refresh();
            $this->assertSame('cerah', $report->weather_morning);
            $this->assertSame('Revisi kendala', $report->issues);
            $this->assertSame(1, ConstructionDailyReport::query()->where('project_id', $project->id)->count());
            foreach ($report->photos as $ph) {
                $createdPhotoPaths[] = public_path(ltrim($ph['url'], '/'));
            }
        } finally {
            foreach (array_unique($createdPhotoPaths) as $p) {
                if (is_file($p)) {
                    File::delete($p);
                }
            }
        }
    }

    public function test_daily_report_pdf_supports_client_and_company_audiences(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $project = Project::query()->create([
            'project_code' => 'PRJ-021',
            'name' => 'Rumah Contoh Dual PDF',
            'client_name' => 'Pak Tommy',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 100_000_000,
            'owner_id' => $admin->id,
        ]);

        $report = ConstructionDailyReport::query()->create([
            'ref_no' => 'LHP-1226-0001',
            'project_id' => $project->id,
            'report_date' => '2026-12-19',
            'weather_morning' => 'hujan_ringan',
            'weather_afternoon' => 'hujan_ringan',
            'progress_percent' => 40,
            'status' => 'final',
            'work_summary' => 'Pek. Pengecoran Balok',
            'work_items' => [
                ['title' => 'Pek. Pengecoran Balok', 'area' => 'Lantai 2', 'volume' => '5 m3', 'status' => 'selesai', 'notes' => ''],
            ],
            'issues' => 'Hujan ringan sore hari',
            'tomorrow_plan' => 'Pembongkaran bekisting',
            'photos' => [],
            'created_by' => $admin->id,
        ]);

        $clientRes = $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [
            'project' => $project->id,
            'report' => $report->id,
            'audience' => 'client',
        ]));
        $clientRes->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $clientRes->headers->get('content-type'));
        $this->assertStringContainsString('LHP-Klien-', (string) $clientRes->headers->get('content-disposition'));

        $companyRes = $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [
            'project' => $project->id,
            'report' => $report->id,
            'audience' => 'company',
        ]));
        $companyRes->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $companyRes->headers->get('content-type'));
        $this->assertStringContainsString('LHP-Perusahaan-', (string) $companyRes->headers->get('content-disposition'));

        $inlineRes = $this->actingAs($admin)->get(route('construction.projects.daily-reports.pdf', [
            'project' => $project->id,
            'report' => $report->id,
            'audience' => 'client',
            'inline' => 1,
        ]));
        $inlineRes->assertOk();
        $this->assertStringContainsString('inline;', (string) $inlineRes->headers->get('content-disposition'));

        // Verify Blade output hides purchase costs on client version and shows them on company version
        $snapshot = app(ConstructionPhase2Service::class)->buildDailyReportAutoSnapshot($project, '2026-12-19');
        $snapshot['purchases']['invoices'] = [
            [
                'supplier_name' => 'Bintang Putra',
                'invoice_number' => 'INV-999',
                'payment_type' => 'cash',
                'total_amount' => 120000,
            ],
        ];

        $clientHtml = view('construction.daily-report-pdf', [
            'project' => $project,
            'report' => $report,
            'snapshot' => $snapshot,
            'embeddedPhotos' => [],
            'office' => null,
            'logoDataUri' => null,
            'audience' => 'client',
            'isClientVersion' => true,
            'reportDateLong' => '19 Desember 2026',
            'weatherLabel' => 'Hujan',
        ])->render();

        $companyHtml = view('construction.daily-report-pdf', [
            'project' => $project,
            'report' => $report,
            'snapshot' => $snapshot,
            'embeddedPhotos' => [],
            'office' => null,
            'logoDataUri' => null,
            'audience' => 'company',
            'isClientVersion' => false,
            'reportDateLong' => '19 Desember 2026',
            'weatherLabel' => 'Hujan',
        ])->render();

        $this->assertStringNotContainsString('PEMBELIAN MATERIAL', $clientHtml);
        $this->assertStringNotContainsString('Bintang Putra', $clientHtml);
        $this->assertStringNotContainsString('VERSI KLIEN', $clientHtml);
        $this->assertStringNotContainsString('VERSI PERUSAHAAN', $clientHtml);

        $this->assertStringContainsString('PEMBELIAN MATERIAL', $companyHtml);
        $this->assertStringContainsString('Bintang Putra', $companyHtml);
        $this->assertStringContainsString('Rp 120.000', $companyHtml);
        $this->assertStringNotContainsString('VERSI PERUSAHAAN', $companyHtml);
        $this->assertStringNotContainsString('VERSI KLIEN', $companyHtml);
    }
}
