<?php

namespace Tests\Feature;

use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionTransaction;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ConstructionClientPaymentTest extends TestCase
{
    use RefreshDatabase;

    public function test_update_client_payment_syncs_linked_transaction_and_terms_atomically(): void
    {
        Storage::fake('public');

        $admin = User::factory()->superAdmin()->create();

        $bankA = ConstructionAccount::query()->create([
            'code' => 'BNK-001',
            'name' => 'Bank BCA',
            'account_type' => 'bank',
            'bank_name' => 'BCA',
            'opening_balance' => 10_000_000,
            'is_active' => true,
        ]);
        $bankB = ConstructionAccount::query()->create([
            'code' => 'BNK-002',
            'name' => 'Bank Mandiri',
            'account_type' => 'bank',
            'bank_name' => 'Mandiri',
            'opening_balance' => 5_000_000,
            'is_active' => true,
        ]);

        $project = Project::query()->create([
            'project_code' => 'PRJ-010',
            'name' => 'Pembangunan Villa Ciumbuleuit',
            'client_name' => 'Pak Tommy',
            'project_type' => 'pembangunan',
            'construction_type' => 'Bangunan',
            'status' => 'ongoing',
            'estimated_budget' => 100_000_000,
            'retention_percent' => 0,
            'owner_id' => $admin->id,
        ]);

        $termOld = ConstructionClientTerm::query()->create([
            'project_id' => $project->id,
            'name' => 'Down Payment Lama',
            'percentage' => 20,
            'amount' => 20_000_000,
            'sort_order' => 1,
        ]);
        $termNew = ConstructionClientTerm::query()->create([
            'project_id' => $project->id,
            'name' => 'Down Payment (DP)',
            'percentage' => 30,
            'amount' => 30_000_000,
            'sort_order' => 2,
        ]);

        // Record payment against old term in Bank A
        $this->actingAs($admin)
            ->post(route('construction.projects.payments.store', $project), [
                'term_id' => $termOld->id,
                'account_id' => $bankA->id,
                'payment_date' => '2026-12-10',
                'amount' => 15_000_000,
                'notes' => 'Transfer awal',
            ])
            ->assertRedirect();

        $payment = ConstructionClientPayment::query()->firstOrFail();
        $originalTxId = $payment->transaction_id;
        $this->assertNotNull($originalTxId);
        $this->assertSame(1, ConstructionTransaction::query()->where('source_type', 'client_payment')->count());

        // Edit payment: move to new term, change account to Bank B, update amount/date/ref/notes + upload proof
        $proof = UploadedFile::fake()->image('bukti-tf.png', 600, 400);
        $this->actingAs($admin)
            ->put(route('construction.projects.payments.update', [$project, $payment]), [
                'term_id' => $termNew->id,
                'account_id' => $bankB->id,
                'payment_date' => '2026-12-13',
                'amount' => 25_000_000,
                'reference_number' => 'TRF-BCA-001',
                'notes' => 'DP revisi nominal',
                'proof' => $proof,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $payment->refresh();
        $this->assertSame($termNew->id, $payment->term_id);
        $this->assertSame($bankB->id, $payment->account_id);
        $this->assertSame('2026-12-13', $payment->payment_date->format('Y-m-d'));
        $this->assertSame(25_000_000, (int) $payment->amount);
        $this->assertSame('TRF-BCA-001', $payment->reference_number);
        $this->assertSame('DP revisi nominal', $payment->notes);
        $this->assertNotNull($payment->proof_url);
        $this->assertSame($originalTxId, $payment->transaction_id);

        // Must NOT duplicate transaction
        $this->assertSame(1, ConstructionTransaction::query()->where('source_type', 'client_payment')->count());
        $tx = ConstructionTransaction::query()->findOrFail($originalTxId);
        $this->assertSame($bankB->id, $tx->account_id);
        $this->assertSame('2026-12-13', $tx->transaction_date->format('Y-m-d'));
        $this->assertSame(25_000_000, (int) $tx->amount);
        $this->assertStringContainsString('Down Payment (DP)', $tx->description);
        $this->assertSame($payment->proof_url, $tx->receipt_url);

        // Remove proof flag clears proof_url and receipt_url
        $this->actingAs($admin)
            ->put(route('construction.projects.payments.update', [$project, $payment]), [
                'term_id' => $termNew->id,
                'account_id' => $bankB->id,
                'payment_date' => '2026-12-13',
                'amount' => 25_000_000,
                'remove_proof' => true,
            ])
            ->assertRedirect();

        $payment->refresh();
        $tx->refresh();
        $this->assertNull($payment->proof_url);
        $this->assertNull($tx->receipt_url);

        // Bank balances accurately rolled back from A and applied to B
        $balances = collect(app(ConstructionFinanceService::class)->computeAccountBalances()['accounts'])->keyBy('id');
        $this->assertSame(10_000_000, $balances[$bankA->id]['balance']);
        $this->assertSame(30_000_000, $balances[$bankB->id]['balance']);
    }

    public function test_destroy_term_blocks_when_payments_exist_and_deletes_when_empty(): void
    {
        $admin = User::factory()->superAdmin()->create();
        $bank = ConstructionAccount::query()->create([
            'code' => 'BNK-001',
            'name' => 'Bank BCA',
            'account_type' => 'bank',
            'opening_balance' => 0,
            'is_active' => true,
        ]);
        $project = Project::query()->create([
            'project_code' => 'PRJ-011',
            'name' => 'Renovasi Rumah Setiabudi',
            'client_name' => 'Ibu Sari',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 50_000_000,
            'owner_id' => $admin->id,
        ]);

        $termWithPayment = ConstructionClientTerm::query()->create([
            'project_id' => $project->id,
            'name' => 'Down Payment',
            'percentage' => 30,
            'amount' => 15_000_000,
            'sort_order' => 1,
        ]);
        $emptyTerm = ConstructionClientTerm::query()->create([
            'project_id' => $project->id,
            'name' => 'Termin Duplikat',
            'percentage' => 80,
            'amount' => 40_000_000,
            'sort_order' => 2,
        ]);

        // Over-scheduled metric catches 15M + 40M = 55M > 50M contract
        $metrics = app(ConstructionFinanceService::class)->computeProjectMetrics($project);
        $this->assertSame(5_000_000, $metrics['over_scheduled_diff']);

        $this->actingAs($admin)->post(route('construction.projects.payments.store', $project), [
            'term_id' => $termWithPayment->id,
            'account_id' => $bank->id,
            'payment_date' => '2026-12-10',
            'amount' => 5_000_000,
        ])->assertRedirect();

        // Attempting to delete term with payment is blocked
        $this->actingAs($admin)
            ->delete(route('construction.projects.terms.destroy', [$project, $termWithPayment]))
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseHas('construction_client_terms', ['id' => $termWithPayment->id]);

        // Deleting empty term succeeds
        $this->actingAs($admin)
            ->delete(route('construction.projects.terms.destroy', [$project, $emptyTerm]))
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('construction_client_terms', ['id' => $emptyTerm->id]);
    }

    public function test_pdf_client_term_invoice_returns_pdf_response(): void
    {
        $admin = User::factory()->superAdmin()->create();
        ConstructionAccount::query()->create([
            'code' => 'BNK-001',
            'name' => 'Bank BCA RIM',
            'account_type' => 'bank',
            'bank_name' => 'BCA',
            'account_number' => '1234567890',
            'account_holder' => 'RIM Projects',
            'opening_balance' => 0,
            'is_active' => true,
        ]);
        $project = Project::query()->create([
            'project_code' => 'PRJ-012',
            'name' => 'Rumah Minimalis Dago',
            'client_name' => 'Bpk. Ahmad',
            'project_type' => 'pembangunan',
            'status' => 'ongoing',
            'estimated_budget' => 100_000_000,
            'owner_id' => $admin->id,
        ]);
        $term = ConstructionClientTerm::query()->create([
            'project_id' => $project->id,
            'name' => 'Down Payment (30%)',
            'percentage' => 30,
            'amount' => 30_000_000,
            'target_date' => '2026-12-30',
            'sort_order' => 1,
        ]);

        $response = $this->actingAs($admin)
            ->get(route('construction.projects.terms.invoice', [$project, $term]));

        $response->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
    }
}
