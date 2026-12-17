<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDebt;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionTransaction;
use App\Models\OfficeSetting;
use App\Models\PlanningQuote;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ConstructionProjectController extends Controller
{
    public function __construct(public ConstructionFinanceService $finance) {}

    private function authorizeProject(Request $request, Project $project, bool $adminOnly = false): User
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        abort_unless($project->hasFieldSite(), 404);

        if ($adminOnly) {
            abort_unless($user->isAdmin(), 403);
        } else {
            abort_unless(($user->isAdmin() || $user->isFieldWorker()) && $project->isAccessibleBy($user), 403);
        }

        return $user;
    }

    /**
     * Per-Project Construction Workspace Hub (Overview, Keuangan, Pembayaran Klien, Pembelian, Material Proyek, Hutang).
     */
    public function show(Request $request, Project $project): Response
    {
        $user = $this->authorizeProject($request, $project);
        $canViewFinancials = $user->isAdmin();
        $activeTab = (string) $request->query('tab', 'hub');
        $allowedTabs = $canViewFinancials
            ? ['hub', 'overview', 'finance', 'payments', 'purchases', 'inventory', 'debts']
            : ['hub', 'overview', 'purchases', 'inventory'];
        if (! in_array($activeTab, $allowedTabs, true)) {
            $activeTab = 'hub';
        }

        $project->load(['owner:id,name,photo_url', 'members:id,name,photo_url']);

        $accountBalances = $canViewFinancials ? $this->finance->computeAccountBalances() : null;
        $metrics = $canViewFinancials
            ? $this->finance->computeProjectMetrics($project, $accountBalances['project_virtual_balances'] ?? [])
            : null;
        $cashflow12m = $canViewFinancials ? $this->finance->computeCashflow12Months($project->id) : [];

        // Client Terms & Payments
        $terms = $canViewFinancials
            ? $project->constructionClientTerms()->with('payments.account:id,name,code')->get()->map(fn (ConstructionClientTerm $t): array => [
                'id' => $t->id,
                'name' => $t->name,
                'percentage' => (float) $t->percentage,
                'amount' => (int) $t->amount,
                'paid_amount' => $t->paidAmount(),
                'remaining_amount' => $t->remainingAmount(),
                'status' => $t->computedStatus(),
                'target_date' => $t->target_date?->format('Y-m-d'),
                'target_date_formatted' => $t->target_date?->format('d M Y'),
                'notes' => $t->notes,
                'sort_order' => (int) $t->sort_order,
            ])->values()->all()
            : [];

        $clientPayments = $canViewFinancials
            ? $project->constructionClientPayments()
                ->with(['term:id,name', 'account:id,name,code'])
                ->get()
                ->map(fn (ConstructionClientPayment $p): array => [
                    'id' => $p->id,
                    'ref_no' => $p->ref_no,
                    'term_id' => $p->term_id,
                    'term_name' => $p->term?->name ?? 'Termin',
                    'account_name' => $p->account?->name ?? 'Rekening',
                    'payment_date' => $p->payment_date->format('Y-m-d'),
                    'payment_date_formatted' => $p->payment_date->format('d M Y'),
                    'amount' => (int) $p->amount,
                    'reference_number' => $p->reference_number,
                    'notes' => $p->notes,
                    'proof_url' => $p->proof_url,
                ])->values()->all()
            : [];

        // Project Transactions (Mutasi & Kas Lapangan)
        $transactions = $canViewFinancials
            ? ConstructionTransaction::query()
                ->with(['account:id,code,name,account_type', 'targetAccount:id,code,name'])
                ->where(function ($q) use ($project): void {
                    $q->where('project_id', $project->id)
                        ->orWhere('target_project_id', $project->id);
                })
                ->orderByDesc('transaction_date')
                ->orderByDesc('id')
                ->take(150)
                ->get()
                ->map(fn (ConstructionTransaction $tx): array => [
                    'id' => $tx->id,
                    'ref_no' => $tx->ref_no,
                    'transaction_date' => $tx->transaction_date->format('Y-m-d'),
                    'transaction_date_formatted' => $tx->transaction_date->format('d M Y'),
                    'type' => $tx->type,
                    'category' => $tx->category,
                    'category_label' => ConstructionTransaction::CATEGORIES[$tx->category] ?? ucfirst($tx->category),
                    'amount' => (int) $tx->amount,
                    'description' => $tx->description,
                    'receipt_url' => $tx->receipt_url,
                    'account_id' => $tx->account_id,
                    'account_code' => $tx->account?->code,
                    'account_name' => $tx->account?->name,
                    'account_type' => $tx->account?->account_type,
                    'target_account_name' => $tx->targetAccount?->name,
                    'source_type' => $tx->source_type,
                ])->values()->all()
            : [];

        // Project Purchases
        $purchases = $project->constructionPurchases()
            ->with(['supplier:id,name,code', 'account:id,name,code', 'items', 'debt'])
            ->get()
            ->map(fn (ConstructionPurchase $p): array => [
                'id' => $p->id,
                'ref_no' => $p->ref_no,
                'supplier_name' => $p->supplier_name,
                'account_name' => $p->account?->name,
                'purchase_date' => $p->purchase_date->format('Y-m-d'),
                'purchase_date_formatted' => $p->purchase_date->format('d M Y'),
                'invoice_number' => $p->invoice_number,
                'payment_type' => $p->payment_type,
                'payment_status' => $p->paymentStatus(),
                'due_date' => $p->due_date?->format('Y-m-d'),
                'subtotal' => (int) $p->subtotal,
                'discount_amount' => (int) $p->discount_amount,
                'total_amount' => (int) $p->total_amount,
                'notes' => $p->notes,
                'receipt_url' => $p->receipt_url,
                'items' => $p->items->map(fn ($it): array => [
                    'id' => $it->id,
                    'material_name' => $it->material_name,
                    'category' => $it->category,
                    'quantity' => (float) $it->quantity,
                    'unit' => $it->unit,
                    'unit_price' => (int) $it->unit_price,
                    'discount_amount' => (int) $it->discount_amount,
                    'total_price' => (int) $it->total_price,
                ])->all(),
            ])->values()->all();

        // Auto-aggregated Material Inventory
        $materialInventory = $this->finance->computeProjectMaterialInventory($project);

        // Project Debts
        $today = Carbon::today();
        $debts = $canViewFinancials
            ? $project->constructionDebts()
                ->with(['supplier:id,name,code', 'payments.account:id,name,code'])
                ->orderByRaw('CASE WHEN paid_amount < total_amount THEN 0 ELSE 1 END')
                ->orderBy('due_date')
                ->get()
                ->map(fn (ConstructionDebt $d): array => [
                    'id' => $d->id,
                    'ref_no' => $d->ref_no,
                    'direction' => $d->direction,
                    'category' => $d->category,
                    'source_type' => $d->source_type,
                    'counterparty_name' => $d->counterparty_name,
                    'reference_number' => $d->reference_number,
                    'transaction_date' => $d->transaction_date->format('Y-m-d'),
                    'due_date' => $d->due_date?->format('Y-m-d'),
                    'due_date_formatted' => $d->due_date?->format('d M Y'),
                    'is_overdue' => $d->remainingAmount() > 0 && $d->due_date && $d->due_date->lt($today),
                    'total_amount' => (int) $d->total_amount,
                    'paid_amount' => (int) $d->paid_amount,
                    'remaining_amount' => $d->remainingAmount(),
                    'status' => $d->computedStatus(),
                    'notes' => $d->notes,
                    'payments' => $d->payments->map(fn ($p): array => [
                        'id' => $p->id,
                        'payment_date' => $p->payment_date->format('d M Y'),
                        'amount' => (int) $p->amount,
                        'account_name' => $p->account?->name,
                        'reference_number' => $p->reference_number,
                    ])->all(),
                ])->values()->all()
            : [];

        // Unified Project Activity Feed
        $activityFeed = collect();
        foreach (array_slice($purchases, 0, 6) as $p) {
            $activityFeed->push([
                'tag' => 'PURCHASE',
                'date' => $p['purchase_date'],
                'date_formatted' => $p['purchase_date_formatted'],
                'title' => "Belanja Material — {$p['supplier_name']} ({$p['ref_no']})",
                'amount' => $p['total_amount'],
                'tab' => 'purchases',
            ]);
        }
        foreach (array_slice($clientPayments, 0, 6) as $cp) {
            $activityFeed->push([
                'tag' => 'PAYMENT',
                'date' => $cp['payment_date'],
                'date_formatted' => $cp['payment_date_formatted'],
                'title' => "Pembayaran Klien — {$cp['term_name']} ({$cp['ref_no']})",
                'amount' => $cp['amount'],
                'tab' => 'payments',
            ]);
        }
        $activityFeed = $activityFeed->sortByDesc('date')->take(8)->values()->all();

        $accounts = $canViewFinancials
            ? ($accountBalances['accounts'] ?? [])
            : ConstructionAccount::query()
                ->where('is_active', true)
                ->where('account_type', 'petty_cash')
                ->orderBy('code')
                ->get()
                ->map(fn (ConstructionAccount $a): array => [
                    'id' => $a->id,
                    'code' => $a->code,
                    'name' => $a->name,
                    'account_type' => $a->account_type,
                    'balance' => 0,
                    'allocations' => [],
                ])->values()->all();

        return Inertia::render('Construction/Projects/Show', [
            'canViewFinancials' => $canViewFinancials,
            'activeTab' => $activeTab,
            'todayIso' => $today->format('Y-m-d'),
            'project' => [
                'id' => $project->id,
                'project_code' => $project->resolvedProjectCode(),
                'name' => $project->name,
                'client_name' => $project->client_name,
                'client_phone' => $project->client_phone,
                'location' => $project->cleanLocation(),
                'project_type' => $project->project_type ?? 'pembangunan',
                'construction_type' => $project->construction_type ?: 'Bangunan',
                'status' => $project->status,
                'progress_percent' => (int) ($project->progress_percent ?? 0),
                'estimated_budget' => $canViewFinancials ? (int) ($project->estimated_budget ?? 0) : null,
                'retention_percent' => $canViewFinancials ? (float) ($project->retention_percent ?? 0) : null,
                'start_date' => $project->start_date?->format('Y-m-d'),
                'due_date' => $project->due_date?->format('Y-m-d'),
                'owner_name' => $project->owner?->name ?? 'Tim Lapangan',
                'members_count' => $project->members->count(),
                'description' => $project->description,
            ],
            'metrics' => $metrics,
            'cashflow12m' => $cashflow12m,
            'terms' => $terms,
            'clientPayments' => $clientPayments,
            'transactions' => $transactions,
            'purchases' => $purchases,
            'materialInventory' => $materialInventory,
            'debts' => $debts,
            'activityFeed' => $activityFeed,
            'accounts' => $accounts,
            'suppliers' => ConstructionSupplier::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category']),
            'materials' => ConstructionMaterial::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category', 'unit', 'default_price']),
            'categories' => ConstructionTransaction::CATEGORIES,
        ]);
    }

    /**
     * Update construction contract settings (nilai kontrak, retensi %, progress, target date, status).
     */
    public function updateSettings(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeProject($request, $project, true);

        $validated = $request->validate([
            'estimated_budget' => ['required', 'integer', 'min:0'],
            'retention_percent' => ['nullable', 'numeric', 'min:0', 'max:50'],
            'construction_type' => ['nullable', 'string', 'max:64'],
            'status' => ['required', Rule::in(['planning', 'ongoing', 'on_hold', 'done'])],
            'progress_percent' => ['required', 'integer', 'min:0', 'max:100'],
            'due_date' => ['nullable', 'date'],
        ]);

        $project->update([
            'estimated_budget' => (int) $validated['estimated_budget'],
            'retention_percent' => (float) ($validated['retention_percent'] ?? 0),
            'construction_type' => $validated['construction_type'] ?? $project->construction_type,
            'status' => $validated['status'],
            'progress_percent' => (int) $validated['progress_percent'],
            'due_date' => $validated['due_date'] ?: $project->due_date,
        ]);

        return redirect()->back()->with('success', 'Pengaturan kontrak & status proyek berhasil diperbarui.');
    }

    /**
     * Add or update client billing terms for this project.
     */
    public function syncTerms(Request $request, Project $project): RedirectResponse
    {
        $this->authorizeProject($request, $project, true);

        $validated = $request->validate([
            'terms' => ['required', 'array', 'min:1'],
            'terms.*.id' => ['nullable', 'integer'],
            'terms.*.name' => ['required', 'string', 'max:120'],
            'terms.*.percentage' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'terms.*.amount' => ['required', 'integer', 'min:1'],
            'terms.*.target_date' => ['nullable', 'date'],
            'terms.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        DB::transaction(function () use ($project, $validated): void {
            $keptIds = [];

            foreach ($validated['terms'] as $idx => $row) {
                if (! empty($row['id'])) {
                    $existing = ConstructionClientTerm::query()
                        ->where('project_id', $project->id)
                        ->where('id', (int) $row['id'])
                        ->first();
                    if ($existing) {
                        $existing->update([
                            'name' => trim($row['name']),
                            'percentage' => (float) ($row['percentage'] ?? 0),
                            'amount' => (int) $row['amount'],
                            'target_date' => $row['target_date'] ?: null,
                            'notes' => $row['notes'] ?? null,
                            'sort_order' => $idx + 1,
                        ]);
                        $keptIds[] = $existing->id;

                        continue;
                    }
                }

                $created = ConstructionClientTerm::query()->create([
                    'project_id' => $project->id,
                    'name' => trim($row['name']),
                    'percentage' => (float) ($row['percentage'] ?? 0),
                    'amount' => (int) $row['amount'],
                    'target_date' => $row['target_date'] ?: null,
                    'notes' => $row['notes'] ?? null,
                    'sort_order' => $idx + 1,
                ]);
                $keptIds[] = $created->id;
            }

            // Only remove unreferenced terms that have no payments yet
            ConstructionClientTerm::query()
                ->where('project_id', $project->id)
                ->whereNotIn('id', $keptIds)
                ->doesntHave('payments')
                ->delete();
        });

        return redirect()->back()->with('success', 'Jadwal termin pembayaran klien berhasil disimpan.');
    }

    /**
     * Record a partial or full payment received from client -> auto-posts income to Bank/Kas ledger.
     */
    public function storeClientPayment(Request $request, Project $project): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project, true);

        $validated = $request->validate([
            'term_id' => ['required', 'exists:construction_client_terms,id'],
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'payment_date' => ['required', 'date'],
            'amount' => ['required', 'integer', 'min:1'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
        ]);

        $term = ConstructionClientTerm::query()
            ->where('project_id', $project->id)
            ->findOrFail((int) $validated['term_id']);

        $validated['term_id'] = $term->id;
        $validated['proof_url'] = $this->finance->storeUpload($request->file('proof'), 'kwt');
        $payment = $this->finance->recordClientPayment($validated, $user->id);

        ActivityLog::record(
            action: 'construction_client_payment',
            description: "{$user->name} mencatat penerimaan {$payment->ref_no} ({$term->name}) Rp ".number_format($payment->amount, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Penerimaan {$payment->ref_no} berhasil dicatat & masuk Mutasi Bank proyek.");
    }

    /**
     * Reverse/delete a recorded client payment.
     */
    public function destroyClientPayment(Request $request, Project $project, ConstructionClientPayment $payment): RedirectResponse
    {
        $this->authorizeProject($request, $project, true);
        abort_unless($payment->project_id === $project->id, 404);

        $ref = $payment->ref_no;
        $this->finance->deleteClientPayment($payment);

        return redirect()->back()->with('success', "Penerimaan {$ref} berhasil dihapus dan mutasi bank terkait sudah dibatalkan.");
    }

    /**
     * Download official RIM Projects Kwitansi PDF for a recorded construction client payment.
     */
    public function pdfClientPaymentReceipt(Request $request, Project $project, ConstructionClientPayment $payment): HttpResponse
    {
        $this->authorizeProject($request, $project, true);
        abort_unless($payment->project_id === $project->id, 404);

        $payment->load(['term', 'account', 'project']);
        $office = OfficeSetting::current();

        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $stampDataUri = $this->resolveDataUri('/rim-stamp.png');
        $signatureDataUri = $this->resolveDataUri('/rim-signature.png');

        $slug = Str::slug($project->client_name.'-'.$payment->ref_no) ?: 'kwitansi-konstruksi';

        return Pdf::loadView('construction.receipt-pdf', [
            'project' => $project,
            'payment' => $payment,
            'office' => $office,
            'logoDataUri' => $logoDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
            'terbilang' => PlanningQuote::terbilang((int) $payment->amount),
        ])
            ->setPaper('a4', 'portrait')
            ->download("Kwitansi-{$slug}.pdf");
    }

    private function resolveDataUri(string $relativePath): ?string
    {
        $path = public_path(ltrim($relativePath, '/'));
        if (! is_file($path)) {
            return null;
        }
        $mime = mime_content_type($path) ?: 'image/png';

        return "data:{$mime};base64,".base64_encode((string) file_get_contents($path));
    }
}
