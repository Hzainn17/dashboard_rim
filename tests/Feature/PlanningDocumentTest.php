<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\PlanningQuote;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PlanningDocumentTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_admin_perencanaan_can_access_planning_documents(): void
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

        $this->actingAs($superAdmin)->get(route('planning-documents.index'))->assertOk();
        $this->actingAs($adminProject)->get(route('planning-documents.index'))->assertOk();
        $this->actingAs($drafter)->get(route('planning-documents.index'))->assertForbidden();
    }

    public function test_admin_can_create_quotation_addendum_survey_invoice_convert_project_and_download_pdfs(): void
    {
        $admin = User::factory()->admin()->create();

        // 1. Create Main Quotation with 10% discount
        $this->actingAs($admin)
            ->post(route('planning-documents.store'), [
                'document_kind' => 'main',
                'client_name' => 'PAK HERDI',
                'client_phone' => '6285179797877',
                'project_title' => 'Apotek Design',
                'quote_date' => '2026-11-20',
                'actual_area' => 105,
                'discount_type' => 'percent',
                'discount_value' => 10,
                'survey_fee' => 500000,
                'survey_mode' => 'separate_invoice',
                'dp_percent' => 35,
                't1_percent' => 35,
                't2_percent' => 30,
                'items' => [
                    [
                        'package_code' => 'PRM-01',
                        'description' => 'Package 2 + RAB (Bonus Promo)',
                        'unit_type' => 'm2',
                        'quantity' => 80,
                        'unit_price' => 110000,
                    ],
                ],
            ])
            ->assertRedirect();

        $quote = PlanningQuote::query()->where('client_name', 'PAK HERDI')->firstOrFail();
        $this->assertSame(8800000, $quote->subtotal_amount);
        $this->assertSame(880000, $quote->discount_amount);
        $this->assertSame(7920000, $quote->contract_value);
        $this->assertSame('001/SP-RIM/XI/2026', $quote->documentNumber('SP'));

        // While status is still follow_up (Belum Deal), it MUST NOT be included in total_contract KPI
        $this->actingAs($admin)
            ->get(route('planning-documents.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('metrics.total_contract', 0)
                ->where('metrics.deal_count', 0)
                ->where('metrics.follow_up_count', 1)
                ->where('metrics.follow_up_potential', 8420000));

        // 2. Record separate survey payment + DP payment -> now Deal (progress), enters total_contract KPI
        $this->actingAs($admin)
            ->patch(route('planning-documents.payments', $quote), [
                'survey_paid_at' => '2026-11-21',
                'dp_paid_at' => '2026-11-22',
            ])
            ->assertRedirect();

        $quote->refresh();
        $this->assertSame('DP', $quote->stage_label);
        $this->assertSame('progress', $quote->status);

        $this->actingAs($admin)
            ->get(route('planning-documents.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('metrics.total_contract', 8420000)
                ->where('metrics.deal_count', 1)
                ->where('metrics.follow_up_count', 0));

        // 3. Download Quotation PDF, Survey Invoice PDF, DP Receipt PDF
        $spPdf = $this->actingAs($admin)->get(route('planning-documents.pdf.quotation', $quote));
        $spPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $spPdf->getContent());

        $invPdf = $this->actingAs($admin)->get(route('planning-documents.pdf.invoice', [$quote, 'survey']));
        $invPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $invPdf->getContent());

        $kwiPdf = $this->actingAs($admin)->get(route('planning-documents.pdf.receipt', [$quote, 'dp']));
        $kwiPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $kwiPdf->getContent());

        // 4. Convert Quotation -> Planning Project (syncs package, area, budget)
        $this->actingAs($admin)
            ->post(route('planning-documents.convert-project', $quote))
            ->assertRedirect();

        $quote->refresh();
        $this->assertNotNull($quote->project_id);
        $project = Project::query()->findOrFail($quote->project_id);
        $this->assertSame('perencanaan', $project->project_type);
        $this->assertSame(7920000, $project->estimated_budget);

        // 5. Terbilang check
        $this->assertSame(
            'Empat Juta Lima Ratus Tiga Puluh Enam Ribu Rupiah',
            PlanningQuote::terbilang(4536000),
        );
    }

    public function test_floor_breakdown_included_survey_upfront_and_agreed_contract_value(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->post(route('planning-documents.store'), [
                'document_kind' => 'main',
                'client_name' => 'PAK BANGUN',
                'client_phone' => '081271227902',
                'project_title' => 'Home Design - Jakarta Barat',
                'quote_date' => '2026-11-27',
                'floor_breakdown' => [
                    ['label' => 'Lantai 1', 'area' => 90],
                    ['label' => 'Lantai 2', 'area' => 90],
                    ['label' => 'Lantai 3 / Rooftop', 'area' => 36],
                ],
                'agreed_contract_value' => 20000000,
                'discount_type' => 'none',
                'discount_value' => 0,
                'survey_fee' => 1800000,
                'survey_mode' => 'included',
                'dp_percent' => 35,
                't1_percent' => 35,
                't2_percent' => 30,
                'status' => 'progress',
                'items' => [
                    [
                        'package_code' => 'PRM-01',
                        'description' => 'Package 2 + RAB (Bonus Promo)',
                        'unit_type' => 'm2',
                        'quantity' => 216,
                        'unit_price' => 110000,
                    ],
                ],
            ])
            ->assertRedirect();

        $quote = PlanningQuote::query()->where('client_name', 'PAK BANGUN')->firstOrFail();

        // Floor breakdown auto-sums into actual_area (90 + 90 + 36 = 216)
        $this->assertEquals(216.0, (float) $quote->actual_area);
        $this->assertCount(3, $quote->floor_breakdown ?? []);

        // Original subtotal = 216 * 110,000 = 23,760,000, but agreed_contract_value = 20,000,000
        $this->assertSame(23760000, $quote->subtotal_amount);
        $this->assertSame(20000000, $quote->agreed_contract_value);
        $this->assertSame(20000000, $quote->effectiveDesignValue());
        $this->assertSame(21800000, $quote->totalBillable());

        // Payment stages: Survey (1,800,000) MUST be Stage #1 BEFORE DP (35% of 20M = 7M)
        $stages = $quote->paymentStages();
        $this->assertSame('survey', $stages[0]['key']);
        $this->assertSame(1800000, $stages[0]['amount']);
        $this->assertSame('dp', $stages[1]['key']);
        $this->assertSame(7000000, $stages[1]['amount']);
        $this->assertSame('t1', $stages[2]['key']);
        $this->assertSame(7000000, $stages[2]['amount']);
        $this->assertSame('t2', $stages[3]['key']);
        $this->assertSame(6000000, $stages[3]['amount']);

        // Quotation PDF with included survey & floor breakdown renders cleanly
        $spPdf = $this->actingAs($admin)->get(route('planning-documents.pdf.quotation', $quote));
        $spPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $spPdf->getContent());

        // Convert to Planning Project uses agreed_contract_value (20,000,000)
        $this->actingAs($admin)
            ->post(route('planning-documents.convert-project', $quote))
            ->assertRedirect();

        $quote->refresh();
        $project = Project::query()->findOrFail($quote->project_id);
        $this->assertSame(20000000, $project->estimated_budget);
    }

    public function test_custom_fixed_rupiah_payment_scheme(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)
            ->post(route('planning-documents.store'), [
                'document_kind' => 'main',
                'client_name' => 'IBU RINA',
                'project_title' => 'Rumah Tinggal + Add-On Interior',
                'quote_date' => '2026-11-27',
                'payment_scheme_mode' => 'fixed',
                'dp_amount' => 5000000,
                't1_amount' => 8000000,
                't2_amount' => 7000000,
                'agreed_contract_value' => 20000000,
                'status' => 'progress',
                'items' => [
                    [
                        'package_code' => 'PKG-2',
                        'description' => 'Paket 2',
                        'unit_type' => 'm2',
                        'quantity' => 150,
                        'unit_price' => 110000,
                    ],
                    [
                        'package_code' => 'ADDON-INT',
                        'description' => 'Add-On Interior Design',
                        'unit_type' => 'm2',
                        'quantity' => 150,
                        'unit_price' => 20000,
                    ],
                ],
            ])
            ->assertRedirect();

        $quote = PlanningQuote::query()->where('client_name', 'IBU RINA')->firstOrFail();
        $this->assertSame('fixed', $quote->payment_scheme_mode);

        $stages = $quote->paymentStages();
        $this->assertCount(3, $stages);
        $this->assertSame('Down Payment', $stages[0]['label']);
        $this->assertSame(5000000, $stages[0]['amount']);
        $this->assertSame('Termin 1', $stages[1]['label']);
        $this->assertSame(8000000, $stages[1]['amount']);
        $this->assertSame('Termin 2', $stages[2]['label']);
        $this->assertSame(7000000, $stages[2]['amount']);

        // Record DP paid -> paidTotal should be exactly 5,000,000
        $this->actingAs($admin)
            ->patch(route('planning-documents.payments', $quote), [
                'dp_paid_at' => '2026-11-27',
            ])
            ->assertRedirect();

        $quote->refresh();
        $this->assertSame(5000000, $quote->paidTotal());

        $invPdf = $this->actingAs($admin)->get(route('planning-documents.pdf.invoice', [$quote, 'dp']));
        $invPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $invPdf->getContent());
    }

    public function test_combined_summary_addendum_pdf_and_combined_pdf_exclude_cancelled_addendums(): void
    {
        $admin = User::factory()->admin()->create();

        // 1. Create Main Quote (20,000,000) with DP 30% (6,000,000)
        $this->actingAs($admin)
            ->post(route('planning-documents.store'), [
                'document_kind' => 'main',
                'client_name' => 'Pak Hendra',
                'project_title' => 'Rumah Tinggal Cileunyi',
                'quote_date' => '2026-12-01',
                'discount_type' => 'none',
                'survey_mode' => 'excluded',
                'payment_scheme_mode' => 'percent',
                'dp_percent' => 30,
                't1_percent' => 40,
                't2_percent' => 30,
                't3_percent' => 0,
                't4_percent' => 0,
                'items' => [
                    [
                        'package_code' => 'PKT-2',
                        'description' => 'Desain Arsitektur Rumah 2 Lantai',
                        'unit_type' => 'm2',
                        'quantity' => 200,
                        'unit_price' => 100000,
                    ],
                ],
            ])
            ->assertRedirect();

        $mainQuote = PlanningQuote::query()->where('client_name', 'Pak Hendra')->firstOrFail();

        // Standalone quote has no combined summary and returns 404 on combined PDF, combined invoice, & combined receipt
        $this->assertNull($mainQuote->combinedSummary());
        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.combined', $mainQuote))
            ->assertNotFound();
        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.combined-invoice', $mainQuote))
            ->assertNotFound();
        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.combined-receipt', $mainQuote))
            ->assertNotFound();

        // Record DP paid (6,000,000) on Main Quote
        $this->actingAs($admin)
            ->patch(route('planning-documents.payments', $mainQuote), [
                'dp_paid_at' => '2026-12-03',
            ])
            ->assertRedirect();

        // 2. Create Active Addendum (5,000,000) linked to Main Quote
        $this->actingAs($admin)
            ->post(route('planning-documents.store'), [
                'parent_quote_id' => $mainQuote->id,
                'document_kind' => 'addendum',
                'client_name' => 'Pak Hendra',
                'project_title' => 'Tambahan Desain Rooftop & Kolam Renang',
                'quote_date' => '2026-12-05',
                'discount_type' => 'none',
                'survey_mode' => 'excluded',
                'payment_scheme_mode' => 'percent',
                'dp_percent' => 50,
                't1_percent' => 50,
                't2_percent' => 0,
                't3_percent' => 0,
                't4_percent' => 0,
                'items' => [
                    [
                        'package_code' => 'ADD-01',
                        'description' => 'Adendum Rooftop & Kolam Renang',
                        'unit_type' => 'ls',
                        'quantity' => 1,
                        'unit_price' => 5000000,
                    ],
                ],
            ])
            ->assertRedirect();

        $activeAddendum = PlanningQuote::query()
            ->where('parent_quote_id', $mainQuote->id)
            ->where('document_kind', 'addendum')
            ->firstOrFail();

        // 3. Create Cancelled Addendum (3,000,000) — must be excluded from combined totals
        $cancelledAddendum = PlanningQuote::query()->create([
            'client_number' => 99,
            'parent_quote_id' => $mainQuote->id,
            'document_kind' => 'addendum',
            'client_name' => 'Pak Hendra',
            'project_title' => 'Adendum Batal',
            'quote_date' => '2026-12-06',
            'subtotal_amount' => 3000000,
            'contract_value' => 3000000,
            'status' => 'cancelled',
            'created_by' => $admin->id,
        ]);
        $cancelledAddendum->items()->create([
            'description' => 'Item Batal',
            'unit_type' => 'ls',
            'quantity' => 1,
            'unit_price' => 3000000,
            'total_price' => 3000000,
            'order' => 1,
        ]);

        // Verify combinedSummary() on both Main Quote and Active Addendum
        $mainSummary = $mainQuote->fresh()->combinedSummary();
        $addendumSummary = $activeAddendum->fresh()->combinedSummary();

        $this->assertNotNull($mainSummary);
        $this->assertSame($mainSummary, $addendumSummary);
        $this->assertSame(20000000, $mainSummary['parent_total']);
        $this->assertSame(5000000, $mainSummary['addendums_total']);
        $this->assertSame(1, $mainSummary['addendums_count']);
        $this->assertSame(25000000, $mainSummary['combined_total']);
        $this->assertSame(6000000, $mainSummary['combined_paid']);
        $this->assertSame(19000000, $mainSummary['combined_remaining']);

        // Verify index page loads cleanly with combined_summary prop
        $this->actingAs($admin)
            ->get(route('planning-documents.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('PlanningDocuments/Index')
                ->where('quotes', fn ($quotes) => collect($quotes)
                    ->where('id', $mainQuote->id)
                    ->first()['combined_summary']['combined_total'] === 25000000)
            );

        // Verify Addendum SP PDF (now includes Rekap Gabungan box)
        $addendumSpPdf = $this->actingAs($admin)->get(route('planning-documents.pdf.quotation', $activeAddendum));
        $addendumSpPdf->assertOk();
        $this->assertStringStartsWith('%PDF-', $addendumSpPdf->getContent());

        // Verify Combined PDF works from both Main Quote and Addendum
        $combinedFromMain = $this->actingAs($admin)->get(route('planning-documents.pdf.combined', $mainQuote));
        $combinedFromMain->assertOk();
        $this->assertStringStartsWith('%PDF-', $combinedFromMain->getContent());

        $combinedFromAddendum = $this->actingAs($admin)->get(route('planning-documents.pdf.combined', $activeAddendum));
        $combinedFromAddendum->assertOk();
        $this->assertStringStartsWith('%PDF-', $combinedFromAddendum->getContent());

        // Verify combinedSummary includes stages for combined invoice modal
        $this->assertNotEmpty($mainSummary['parent_stages']);
        $this->assertNotEmpty($mainSummary['addendums'][0]['payment_stages']);

        // Verify Combined Invoice PDF with explicit selected stages (Main T1 + Addendum DP)
        $combinedInvoiceSelected = $this->actingAs($admin)->get(route('planning-documents.pdf.combined-invoice', [
            'quote' => $mainQuote,
            'selections' => ["{$mainQuote->id}:t1", "{$activeAddendum->id}:dp"],
        ]));
        $combinedInvoiceSelected->assertOk();
        $this->assertStringStartsWith('%PDF-', $combinedInvoiceSelected->getContent());

        // Verify Combined Invoice PDF works from Addendum URL and defaults to all unpaid stages when omitted
        $combinedInvoiceDefault = $this->actingAs($admin)->get(route('planning-documents.pdf.combined-invoice', $activeAddendum));
        $combinedInvoiceDefault->assertOk();
        $this->assertStringStartsWith('%PDF-', $combinedInvoiceDefault->getContent());

        // Verify Combined Invoice rejects cancelled addendum or unrelated quote selections (IDOR protection)
        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.combined-invoice', [
                'quote' => $mainQuote,
                'selections' => ["{$cancelledAddendum->id}:dp"],
            ]))
            ->assertStatus(422);

        // Verify Combined Receipt rejects unpaid selected stages (Main T1 & Addendum DP are still unpaid)
        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.combined-receipt', [
                'quote' => $mainQuote,
                'selections' => ["{$mainQuote->id}:t1", "{$activeAddendum->id}:dp"],
            ]))
            ->assertStatus(422);

        // Verify Combined Receipt rejects cancelled addendum selections (IDOR protection)
        $this->actingAs($admin)
            ->get(route('planning-documents.pdf.combined-receipt', [
                'quote' => $mainQuote,
                'selections' => ["{$cancelledAddendum->id}:dp"],
            ]))
            ->assertStatus(422);

        // Verify Combined Payment Recording rejects cancelled addendum selections
        $this->actingAs($admin)
            ->patch(route('planning-documents.combined-payments', $mainQuote), [
                'paid_at' => '2026-12-18',
                'selections' => ["{$cancelledAddendum->id}:dp"],
            ])
            ->assertStatus(422);

        // Record combined payment atomically across Main T1 (8,000,000) + Active Addendum DP (2,500,000)
        $this->actingAs($admin)
            ->patch(route('planning-documents.combined-payments', $mainQuote), [
                'paid_at' => '2026-12-18',
                'selections' => ["{$mainQuote->id}:t1", "{$activeAddendum->id}:dp"],
            ])
            ->assertRedirect();

        $mainQuote->refresh();
        $activeAddendum->refresh();
        $this->assertSame('2026-12-18', $mainQuote->t1_paid_at?->format('Y-m-d'));
        $this->assertSame('2026-12-18', $activeAddendum->dp_paid_at?->format('Y-m-d'));
        $this->assertSame('TERMIN 1', $mainQuote->stage_label);
        $this->assertSame('DP', $activeAddendum->stage_label);
        $this->assertSame(16500000, $mainQuote->combinedSummary()['combined_paid']);
        $this->assertSame(8500000, $mainQuote->combinedSummary()['combined_remaining']);

        // Verify Combined Receipt PDF succeeds for explicit paid stages (Main T1 + Addendum DP)
        $combinedReceiptSelected = $this->actingAs($admin)->get(route('planning-documents.pdf.combined-receipt', [
            'quote' => $mainQuote,
            'selections' => ["{$mainQuote->id}:t1", "{$activeAddendum->id}:dp"],
        ]));
        $combinedReceiptSelected->assertOk();
        $this->assertStringStartsWith('%PDF-', $combinedReceiptSelected->getContent());

        // Verify Combined Receipt PDF works from Addendum URL and defaults to all paid stages when omitted
        $combinedReceiptDefault = $this->actingAs($admin)->get(route('planning-documents.pdf.combined-receipt', $activeAddendum));
        $combinedReceiptDefault->assertOk();
        $this->assertStringStartsWith('%PDF-', $combinedReceiptDefault->getContent());
    }
}
