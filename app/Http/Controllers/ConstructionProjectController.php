<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\ConstructionAccount;
use App\Models\ConstructionClientPayment;
use App\Models\ConstructionClientTerm;
use App\Models\ConstructionDailyReport;
use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipment;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionMaterial;
use App\Models\ConstructionProjectWorker;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionSupplier;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWorker;
use App\Models\ConstructionWorkerAdvance;
use App\Models\ConstructionWorkerAttendance;
use App\Models\OfficeSetting;
use App\Models\PlanningQuote;
use App\Models\Project;
use App\Models\User;
use App\Services\ConstructionFinanceService;
use App\Services\ConstructionPhase2Service;
use App\Services\ConstructionPhase3Service;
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
    public function __construct(
        public ConstructionFinanceService $finance,
        public ConstructionPhase2Service $phase2,
        public ConstructionPhase3Service $phase3,
    ) {}

    private function authorizeProject(Request $request, Project $project, bool $adminOnly = false): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->isAdmin(), 403);
        abort_unless($project->hasFieldSite(), 404);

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
            ? ['hub', 'overview', 'finance', 'payments', 'purchases', 'inventory', 'debts', 'team', 'attendance', 'payroll', 'daily-reports', 'subcontractors', 'equipment', 'reports']
            : ['hub', 'overview', 'purchases', 'inventory', 'team', 'attendance', 'daily-reports', 'equipment'];
        if (! in_array($activeTab, $allowedTabs, true)) {
            $activeTab = 'hub';
        }

        $project->load(['owner:id,name,photo_url', 'members:id,name,photo_url']);

        $accountBalances = $canViewFinancials ? $this->finance->computeAccountBalances() : null;
        $metrics = $canViewFinancials
            ? $this->finance->computeProjectMetrics($project, $accountBalances['project_virtual_balances'] ?? [])
            : null;
        $cashflow12m = $canViewFinancials ? $this->finance->computeCashflow12Months($project->id) : [];

        $idMonthsShort = [
            1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr',
            5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu',
            9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des',
        ];
        $projectCode = $project->resolvedProjectCode();
        $contractValue = (int) ($project->estimated_budget ?? 0);

        // Client Terms & Payments
        $terms = $canViewFinancials
            ? $project->constructionClientTerms()
                ->with('payments.account:id,name,code')
                ->get()
                ->values()
                ->map(function (ConstructionClientTerm $t, int $idx) use ($projectCode): array {
                    $seq = (int) ($t->sort_order ?: ($idx + 1));

                    return [
                        'id' => $t->id,
                        'code' => sprintf('MS-%s-%d', $projectCode, $seq),
                        'invoice_ref' => sprintf('INV-%s-%02d', $projectCode, $seq),
                        'name' => $t->name,
                        'percentage' => (float) $t->percentage,
                        'amount' => (int) $t->amount,
                        'paid_amount' => $t->paidAmount(),
                        'remaining_amount' => $t->remainingAmount(),
                        'status' => $t->computedStatus(),
                        'payments_count' => $t->payments->count(),
                        'target_date' => $t->target_date?->format('Y-m-d'),
                        'target_date_formatted' => $t->target_date?->format('d M Y'),
                        'notes' => $t->notes,
                        'sort_order' => (int) $t->sort_order,
                    ];
                })->values()->all()
            : [];

        $termMap = collect($terms)->keyBy('id');

        $clientPayments = [];
        if ($canViewFinancials) {
            $paymentModels = $project->constructionClientPayments()
                ->with([
                    'term:id,name,amount,sort_order',
                    'account:id,name,code,bank_name,account_type',
                    'transaction:id,ref_no,transaction_date,amount,description',
                ])
                ->get();

            $runningTotal = 0;
            $remainingAfterById = [];
            $chronological = $paymentModels->sortBy([
                ['payment_date', 'asc'],
                ['id', 'asc'],
            ]);
            foreach ($chronological as $cp) {
                $runningTotal += (int) $cp->amount;
                $remainingAfterById[$cp->id] = max(0, $contractValue - $runningTotal);
            }

            $clientPayments = $paymentModels->map(function (ConstructionClientPayment $p) use ($termMap, $idMonthsShort, $projectCode, $contractValue, $remainingAfterById): array {
                $termRow = $termMap->get($p->term_id);
                $termSeq = (int) ($p->term?->sort_order ?: 1);
                $payDate = $p->payment_date;
                $shortMonth = $idMonthsShort[(int) $payDate->month] ?? $payDate->format('M');
                $accountName = $p->account?->name ?? 'Rekening';
                $bankName = $p->account?->bank_name;
                $paymentMethod = $bankName ?: ($p->account?->account_type === 'petty_cash' ? 'Kas Tunai' : $accountName);
                $accountDisplay = ($bankName && stripos($accountName, $bankName) === false)
                    ? "{$accountName} ({$bankName})"
                    : $accountName;

                $tx = $p->transaction;
                $linkedTransaction = null;
                if ($tx) {
                    $txDate = $tx->transaction_date;
                    $txMonth = $txDate ? ($idMonthsShort[(int) $txDate->month] ?? $txDate->format('M')) : '';
                    $linkedTransaction = [
                        'id' => $tx->id,
                        'ref_no' => $tx->ref_no,
                        'transaction_date_formatted' => $txDate ? ($txDate->format('d')." {$txMonth} ".$txDate->format('Y')) : '-',
                        'description' => $tx->description,
                        'amount' => (int) $tx->amount,
                    ];
                }

                return [
                    'id' => $p->id,
                    'ref_no' => $p->ref_no,
                    'term_id' => $p->term_id,
                    'term_code' => $termRow['code'] ?? sprintf('MS-%s-%d', $projectCode, $termSeq),
                    'term_name' => $p->term?->name ?? 'Termin',
                    'term_amount' => (int) ($p->term?->amount ?? ($termRow['amount'] ?? 0)),
                    'term_status' => $termRow['status'] ?? 'unpaid',
                    'account_id' => $p->account_id,
                    'account_name' => $accountName,
                    'account_bank_name' => $bankName,
                    'payment_method' => $paymentMethod,
                    'account_display' => $accountDisplay,
                    'payment_date' => $payDate->format('Y-m-d'),
                    'payment_date_formatted' => $payDate->format('d')." {$shortMonth} ".$payDate->format('Y'),
                    'payment_date_slash' => $payDate->format('j/n/Y'),
                    'amount' => (int) $p->amount,
                    'reference_number' => $p->reference_number,
                    'notes' => $p->notes,
                    'proof_url' => $p->proof_url,
                    'invoice_ref' => $termRow['invoice_ref'] ?? sprintf('INV-%s-%02d', $projectCode, $termSeq),
                    'contract_value' => $contractValue,
                    'remaining_after_payment' => $remainingAfterById[$p->id] ?? max(0, $contractValue - (int) $p->amount),
                    'linked_transaction' => $linkedTransaction,
                ];
            })->values()->all();
        }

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
                ->take(500)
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
            ->with([
                'supplier:id,name,code',
                'account:id,name,code',
                'items',
                'debt.payments.account:id,name,code',
                'transaction.account:id,name,code',
            ])
            ->get()
            ->map(function (ConstructionPurchase $p): array {
                $receiptUrls = $p->resolvedReceiptUrls();
                $paidAmount = $p->payment_type === 'cash'
                    ? (int) $p->total_amount
                    : (int) ($p->debt?->paid_amount ?? 0);
                $remainingAmount = max(0, (int) $p->total_amount - $paidAmount);

                $payments = [];
                if ($p->payment_type === 'cash' && $p->total_amount > 0) {
                    $payments[] = [
                        'id' => 'cash-'.$p->id,
                        'label' => 'Pembayaran awal',
                        'payment_date' => $p->purchase_date->format('d M Y'),
                        'amount' => (int) $p->total_amount,
                        'account_name' => $p->account?->name ?? $p->transaction?->account?->name ?? '-',
                        'proof_url' => $receiptUrls[0] ?? null,
                    ];
                } elseif ($p->debt) {
                    foreach ($p->debt->payments as $dp) {
                        $payments[] = [
                            'id' => 'debt-'.$dp->id,
                            'label' => $dp->notes ?: 'Pembayaran cicilan',
                            'payment_date' => $dp->payment_date->format('d M Y'),
                            'amount' => (int) $dp->amount,
                            'account_name' => $dp->account?->name ?? '-',
                            'proof_url' => $dp->proof_url,
                        ];
                    }
                }

                return [
                    'id' => $p->id,
                    'ref_no' => $p->ref_no,
                    'supplier_id' => $p->supplier_id,
                    'supplier_name' => $p->supplier_name,
                    'account_id' => $p->account_id,
                    'account_name' => $p->account?->name,
                    'purchase_date' => $p->purchase_date->format('Y-m-d'),
                    'purchase_date_formatted' => $p->purchase_date->format('d M Y'),
                    'invoice_number' => $p->invoice_number,
                    'payment_type' => $p->payment_type,
                    'payment_status' => $p->paymentStatus(),
                    'due_date' => $p->due_date?->format('Y-m-d'),
                    'subtotal' => (int) $p->subtotal,
                    'discount_type' => $p->discount_type ?? 'fixed',
                    'discount_value' => (float) ($p->discount_value ?? 0),
                    'discount_amount' => (int) $p->discount_amount,
                    'total_amount' => (int) $p->total_amount,
                    'paid_amount' => $paidAmount,
                    'remaining_amount' => $remainingAmount,
                    'notes' => $p->notes,
                    'receipt_url' => $receiptUrls[0] ?? null,
                    'receipt_urls' => $receiptUrls,
                    'payments' => $payments,
                    'items' => $p->items->map(fn ($it): array => [
                        'id' => $it->id,
                        'material_id' => $it->material_id,
                        'material_name' => $it->material_name,
                        'category' => $it->category,
                        'quantity' => (float) $it->quantity,
                        'unit' => $it->unit,
                        'unit_price' => (int) $it->unit_price,
                        'discount_amount' => (int) $it->discount_amount,
                        'total_price' => (int) $it->total_price,
                    ])->all(),
                ];
            })->values()->all();

        // Auto-aggregated Material Inventory
        $materialInventory = $this->finance->computeProjectMaterialInventory($project);

        // Project Debts
        $today = Carbon::today();
        $idMonthsFull = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        if ($canViewFinancials) {
            $linkedSubcontractIds = ConstructionDebt::query()
                ->where('project_id', $project->id)
                ->where('source_type', 'subcontract')
                ->whereNotNull('source_id')
                ->pluck('source_id')
                ->map(fn ($id): int => (int) $id)
                ->all();

            $unlinkedSubcontracts = $project->constructionSubcontracts()
                ->whereIn('status', ['active', 'completed'])
                ->where('contract_value', '>', 0)
                ->when(! empty($linkedSubcontractIds), fn ($q) => $q->whereNotIn('id', $linkedSubcontractIds))
                ->get();

            foreach ($unlinkedSubcontracts as $unlinkedSpk) {
                $this->phase3->syncSubcontractDebt($unlinkedSpk, $user->id);
            }
        }

        $debtsRaw = $canViewFinancials
            ? $project->constructionDebts()
                ->with(['supplier:id,name,code', 'payments.account:id,name,code'])
                ->orderByRaw('CASE WHEN paid_amount < total_amount THEN 0 ELSE 1 END')
                ->orderBy('due_date')
                ->get()
            : collect();

        $purchaseSourceIds = $debtsRaw->where('source_type', 'purchase')->pluck('source_id')->filter()->values();
        $subcontractSourceIds = $debtsRaw->where('source_type', 'subcontract')->pluck('source_id')->filter()->values();

        $purchasesById = $purchaseSourceIds->isNotEmpty()
            ? ConstructionPurchase::query()->with('items')->whereIn('id', $purchaseSourceIds)->get()->keyBy('id')
            : collect();
        $subcontractsById = $subcontractSourceIds->isNotEmpty()
            ? ConstructionSubcontract::query()
                ->with(['terms', 'payments.account:id,name,code', 'payments.term:id,name'])
                ->whereIn('id', $subcontractSourceIds)
                ->get()
                ->keyBy('id')
            : collect();

        $debts = $debtsRaw->map(function (ConstructionDebt $d) use ($today, $purchasesById, $subcontractsById, $idMonthsShort): array {
            $sourceItems = [];
            $sourceTerms = [];
            $linkedSubcontract = null;

            if ($d->source_type === 'purchase' && $d->source_id && $purchasesById->has($d->source_id)) {
                /** @var ConstructionPurchase $pur */
                $pur = $purchasesById->get($d->source_id);
                foreach ($pur->items as $it) {
                    $sourceItems[] = [
                        'title' => $it->material_name,
                        'subtitle' => trim($it->quantity.' '.$it->unit.' @ Rp '.number_format((int) $it->unit_price, 0, ',', '.')),
                        'amount' => (int) $it->total_price,
                    ];
                }
            } elseif ($d->source_type === 'subcontract' && $d->source_id && $subcontractsById->has($d->source_id)) {
                /** @var ConstructionSubcontract $sub */
                $sub = $subcontractsById->get($d->source_id);
                $linkedSubcontract = $sub;
                foreach ($sub->terms as $t) {
                    $sourceTerms[] = [
                        'id' => $t->id,
                        'name' => $t->name,
                        'amount' => (int) $t->amount,
                    ];
                    $sourceItems[] = [
                        'title' => $t->name,
                        'subtitle' => ($sub->scope_title ? $sub->scope_title.' · ' : '').'Target '.($t->target_date?->format('d M Y') ?? '-'),
                        'amount' => (int) $t->amount,
                    ];
                }
            }

            $paymentRows = $d->payments->map(function ($p) use ($idMonthsShort): array {
                $pd = $p->payment_date;
                $fmt = $pd
                    ? $pd->format('j').' '.($idMonthsShort[(int) $pd->month] ?? $pd->format('M')).' '.$pd->format('Y')
                    : '-';

                return [
                    'id' => $p->id,
                    'payment_date' => $fmt,
                    'payment_date_iso' => $pd?->format('Y-m-d') ?? '',
                    'amount' => (int) $p->amount,
                    'account_name' => $p->account?->name,
                    'reference_number' => $p->reference_number,
                    'notes' => $p->notes,
                    'proof_url' => $p->proof_url,
                    'is_subcontract_payment' => false,
                ];
            })->all();

            if (empty($paymentRows) && $linkedSubcontract && $linkedSubcontract->payments->isNotEmpty()) {
                $paymentRows = $linkedSubcontract->payments->map(function ($sp) use ($linkedSubcontract, $idMonthsShort): array {
                    $pd = $sp->payment_date;
                    $fmt = $pd
                        ? $pd->format('j').' '.($idMonthsShort[(int) $pd->month] ?? $pd->format('M')).' '.$pd->format('Y')
                        : '-';

                    return [
                        'id' => $sp->id,
                        'payment_date' => $fmt,
                        'payment_date_iso' => $pd?->format('Y-m-d') ?? '',
                        'amount' => (int) $sp->amount,
                        'account_name' => $sp->account?->name,
                        'reference_number' => $sp->reference_number,
                        'notes' => $sp->term?->name ?: $sp->notes,
                        'proof_url' => $sp->proof_url,
                        'is_subcontract_payment' => true,
                        'subcontract_id' => $linkedSubcontract->id,
                        'project_id' => $linkedSubcontract->project_id,
                    ];
                })->all();
            }

            $latestPayIso = collect($paymentRows)->pluck('payment_date_iso')->filter()->sortDesc()->first();
            $displayDate = $latestPayIso ? Carbon::parse((string) $latestPayIso) : $d->transaction_date;

            return [
                'id' => $d->id,
                'ref_no' => $d->ref_no,
                'direction' => $d->direction,
                'category' => $d->category,
                'source_type' => $d->source_type,
                'counterparty_name' => $d->counterparty_name,
                'reference_number' => $d->reference_number,
                'transaction_date' => $displayDate->format('Y-m-d'),
                'transaction_date_slash' => $displayDate->format('j/n/Y'),
                'due_date' => $d->due_date?->format('Y-m-d'),
                'due_date_formatted' => $d->due_date?->format('d M Y'),
                'days_until_due' => $d->due_date ? (int) $today->diffInDays($d->due_date, false) : null,
                'is_overdue' => $d->remainingAmount() > 0 && $d->due_date && $d->due_date->lt($today),
                'total_amount' => (int) $d->total_amount,
                'paid_amount' => (int) $d->paid_amount,
                'remaining_amount' => $d->remainingAmount(),
                'status' => $d->computedStatus(),
                'notes' => $d->notes,
                'source_items' => $sourceItems,
                'source_terms' => $sourceTerms,
                'payments' => $paymentRows,
            ];
        })->values()->all();

        $clientReceivables = [];
        if ($canViewFinancials && $metrics && ((int) $metrics['contract_value'] > 0 || (int) $metrics['client_paid'] > 0)) {
            $sortedTerms = $project->constructionClientTerms
                ->sortBy([['sort_order', 'asc'], ['id', 'asc']])
                ->values();
            $dueDate = $project->due_date
                ?: $sortedTerms->first(fn (ConstructionClientTerm $t): bool => $t->remainingAmount() > 0 && $t->target_date !== null)?->target_date
                ?: $sortedTerms->last(fn (ConstructionClientTerm $t): bool => $t->target_date !== null)?->target_date;
            $dueFull = $dueDate
                ? $dueDate->format('j').' '.($idMonthsFull[(int) $dueDate->month] ?? $dueDate->format('F')).' '.$dueDate->format('Y')
                : null;
            $clientPaidVal = (int) $metrics['client_paid'];
            $clientRemVal = (int) $metrics['client_receivable'];
            $chronologicalPayments = collect($clientPayments)->sortBy([['payment_date', 'asc'], ['id', 'asc']])->values();
            $firstPayDateStr = $chronologicalPayments->first()['payment_date'] ?? null;
            $refDate = $firstPayDateStr ? Carbon::parse((string) $firstPayDateStr) : ($project->start_date ?: $project->created_at ?: $today);

            $clientReceivables[] = [
                'project_id' => $project->id,
                'project_code' => $projectCode,
                'project_name' => $project->name,
                'invoice_ref' => sprintf('INV-%s-%04d', $refDate->format('my'), $project->id),
                'client_name' => $project->client_name ?: 'Klien Proyek',
                'reference_number' => null,
                'contract_value' => (int) $metrics['contract_value'],
                'paid_amount' => $clientPaidVal,
                'remaining_amount' => $clientRemVal,
                'status' => $clientPaidVal <= 0 ? 'unpaid' : ($clientRemVal <= 0 ? 'paid' : 'partial'),
                'due_date' => $dueDate?->format('Y-m-d'),
                'due_date_formatted' => $dueFull,
                'days_until_due' => $dueDate ? (int) $today->diffInDays($dueDate, false) : null,
                'is_overdue' => $clientRemVal > 0 && $dueDate !== null && $dueDate->lt($today),
                'transaction_date' => $refDate->format('Y-m-d'),
                'transaction_date_slash' => $refDate->format('j/n/Y'),
                'terms' => collect($terms)->map(fn (array $t): array => [
                    'id' => (int) $t['id'],
                    'name' => (string) $t['name'],
                    'amount' => (int) $t['amount'],
                    'paid_amount' => (int) $t['paid_amount'],
                    'remaining_amount' => (int) $t['remaining_amount'],
                    'target_date_formatted' => $t['target_date_formatted'] ?? null,
                    'status' => (string) $t['status'],
                ])->all(),
                'payments' => $chronologicalPayments->map(fn (array $cp): array => [
                    'id' => (int) $cp['id'],
                    'ref_no' => (string) $cp['ref_no'],
                    'payment_date' => (string) $cp['payment_date_formatted'],
                    'payment_date_iso' => (string) $cp['payment_date'],
                    'term_name' => (string) $cp['term_name'],
                    'amount' => (int) $cp['amount'],
                    'account_name' => $cp['account_name'] ?? null,
                    'reference_number' => $cp['reference_number'] ?? null,
                    'notes' => $cp['notes'] ?? null,
                    'proof_url' => $cp['proof_url'] ?? null,
                ])->all(),
            ];
        }

        // Phase 2: Project Team, Attendance, Kasbon, Wage Payroll & Daily Reports (LHP)
        $openKasbonByWorker = $project->constructionWorkerAdvances()
            ->get()
            ->groupBy('worker_id')
            ->map(fn ($group): int => (int) $group->sum(fn (ConstructionWorkerAdvance $adv): int => $adv->remainingAmount()));

        $projectWorkers = $project->constructionProjectWorkers()
            ->with('worker')
            ->get()
            ->map(fn (ConstructionProjectWorker $pw): array => [
                'id' => $pw->id,
                'worker_id' => $pw->worker_id,
                'code' => $pw->worker?->code ?? "WRK-{$pw->worker_id}",
                'name' => $pw->worker?->name ?? 'Pekerja',
                'role_type' => $pw->worker?->role_type ?? 'tukang',
                'specialty' => $pw->worker?->specialty,
                'phone' => $pw->worker?->phone,
                'role_in_project' => $pw->role_in_project ?: (ConstructionWorker::ROLE_TYPES[$pw->worker?->role_type ?? 'tukang'] ?? 'Tukang'),
                'daily_rate' => (int) ($pw->daily_rate > 0 ? $pw->daily_rate : ($pw->worker?->daily_rate ?? 0)),
                'overtime_hourly_rate' => (int) ($pw->overtime_hourly_rate > 0 ? $pw->overtime_hourly_rate : ($pw->worker?->overtime_hourly_rate ?? 0)),
                'pay_cycle' => $pw->worker?->pay_cycle ?: 'daily',
                'employment_type' => $pw->worker?->employment_type ?: 'harian',
                'ptkp_status' => $pw->worker?->ptkp_status,
                'bank_name' => $pw->worker?->bank_name,
                'bank_account' => $pw->worker?->bank_account,
                'joined_at' => $pw->joined_at?->format('Y-m-d'),
                'is_active' => (bool) $pw->is_active,
                'notes' => $pw->notes,
                'unpaid_kasbon' => (int) ($openKasbonByWorker->get($pw->worker_id, 0)),
            ])->values()->all();

        $masterWorkers = ConstructionWorker::query()
            ->with(['projectAssignments' => fn ($q) => $q->where('is_active', true)->with('project:id,project_code')])
            ->where('is_active', true)
            ->orderBy('code')
            ->get()
            ->map(fn (ConstructionWorker $w): array => [
                'id' => $w->id,
                'code' => $w->code,
                'name' => $w->name,
                'role_type' => $w->role_type,
                'specialty' => $w->specialty,
                'phone' => $w->phone,
                'daily_rate' => (int) $w->daily_rate,
                'overtime_hourly_rate' => (int) $w->overtime_hourly_rate,
                'pay_cycle' => $w->pay_cycle ?: 'daily',
                'employment_type' => $w->employment_type ?: 'harian',
                'ptkp_status' => $w->ptkp_status,
                'active_project_codes' => $w->projectAssignments
                    ->map(fn ($pa): ?string => $pa->project?->resolvedProjectCode())
                    ->filter()
                    ->values()
                    ->all(),
            ])->values()->all();

        $workerAttendances = $project->constructionWorkerAttendances()
            ->with('worker:id,code,name,role_type')
            ->take(500)
            ->get()
            ->map(fn (ConstructionWorkerAttendance $att): array => [
                'id' => $att->id,
                'worker_id' => $att->worker_id,
                'worker_code' => $att->worker?->code ?? '',
                'worker_name' => $att->worker?->name ?? 'Pekerja',
                'attendance_date' => $att->attendance_date->format('Y-m-d'),
                'attendance_date_formatted' => $att->attendance_date->format('d M Y'),
                'status' => $att->status,
                'clock_in' => $att->clock_in,
                'clock_out' => $att->clock_out,
                'day_fraction' => (float) $att->day_fraction,
                'overtime_hours' => (float) $att->overtime_hours,
                'work_minutes' => (int) $att->work_minutes,
                'daily_rate_snapshot' => (int) $att->daily_rate_snapshot,
                'overtime_rate_snapshot' => (int) $att->overtime_rate_snapshot,
                'base_wage' => (int) $att->base_wage,
                'overtime_wage' => (int) $att->overtime_wage,
                'deduction_amount' => (int) $att->deduction_amount,
                'total_wage' => (int) $att->total_wage,
                'notes' => $att->notes,
            ])->values()->all();

        $workerAdvances = $canViewFinancials
            ? $project->constructionWorkerAdvances()
                ->with(['worker:id,code,name,role_type', 'account:id,code,name'])
                ->get()
                ->map(fn (ConstructionWorkerAdvance $adv): array => [
                    'id' => $adv->id,
                    'ref_no' => $adv->ref_no,
                    'worker_id' => $adv->worker_id,
                    'worker_code' => $adv->worker?->code ?? '',
                    'worker_name' => $adv->worker?->name ?? 'Pekerja',
                    'account_name' => $adv->account?->name ?? 'Kas/Bank',
                    'advance_date' => $adv->advance_date->format('Y-m-d'),
                    'advance_date_formatted' => $adv->advance_date->format('d M Y'),
                    'amount' => (int) $adv->amount,
                    'repaid_amount' => (int) $adv->repaid_amount,
                    'remaining_amount' => $adv->remainingAmount(),
                    'status' => $adv->computedStatus(),
                    'notes' => $adv->notes,
                ])->values()->all()
            : [];

        $wagePayrolls = $canViewFinancials
            ? $project->constructionWagePayrolls()
                ->with(['account:id,code,name', 'items'])
                ->get()
                ->map(fn (ConstructionWagePayroll $pay): array => [
                    'id' => $pay->id,
                    'ref_no' => $pay->ref_no,
                    'period_start' => $pay->period_start->format('Y-m-d'),
                    'period_end' => $pay->period_end->format('Y-m-d'),
                    'period_label' => $pay->period_start->format('d M').' – '.$pay->period_end->format('d M Y'),
                    'payment_date' => $pay->payment_date->format('Y-m-d'),
                    'payment_date_formatted' => $pay->payment_date->format('d M Y'),
                    'cycle_type' => $pay->cycle_type ?: 'weekly',
                    'account_name' => $pay->account?->name ?? 'Kas/Bank',
                    'gross_total' => (int) $pay->gross_total,
                    'pph21_total' => (int) $pay->pph21_total,
                    'other_deduction_total' => (int) $pay->other_deduction_total,
                    'kasbon_deduction_total' => (int) $pay->kasbon_deduction_total,
                    'net_paid_total' => (int) $pay->net_paid_total,
                    'notes' => $pay->notes,
                    'items' => $pay->items->map(fn ($it): array => [
                        'id' => $it->id,
                        'worker_id' => $it->worker_id,
                        'worker_name' => $it->worker_name,
                        'role_label' => $it->role_label,
                        'days_worked' => (float) $it->days_worked,
                        'overtime_hours' => (float) $it->overtime_hours,
                        'base_wage' => (int) $it->base_wage,
                        'overtime_wage' => (int) $it->overtime_wage,
                        'bonus_amount' => (int) $it->bonus_amount,
                        'gross_wage' => (int) $it->gross_wage,
                        'pph21_amount' => (int) $it->pph21_amount,
                        'other_deduction' => (int) $it->other_deduction,
                        'kasbon_deduction' => (int) $it->kasbon_deduction,
                        'net_wage' => (int) $it->net_wage,
                        'notes' => $it->notes,
                    ])->values()->all(),
                ])->values()->all()
            : [];

        $idDays = [
            Carbon::SUNDAY => 'MINGGU',
            Carbon::MONDAY => 'SENIN',
            Carbon::TUESDAY => 'SELASA',
            Carbon::WEDNESDAY => 'RABU',
            Carbon::THURSDAY => 'KAMIS',
            Carbon::FRIDAY => 'JUMAT',
            Carbon::SATURDAY => 'SABTU',
        ];
        $idMonthsLong = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April',
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus',
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
        ];

        $dailyReports = $project->constructionDailyReports()
            ->with('creator:id,name')
            ->get()
            ->map(function (ConstructionDailyReport $rep) use ($project, $idDays, $idMonthsShort, $idMonthsLong): array {
                $d = $rep->report_date;
                $dayUpper = $d ? ($idDays[$d->dayOfWeek] ?? strtoupper($d->format('l'))) : '-';
                $dayTitle = ucfirst(strtolower($dayUpper));
                $shortMonth = $d ? ($idMonthsShort[(int) $d->month] ?? $d->format('M')) : '';
                $longMonth = $d ? ($idMonthsLong[(int) $d->month] ?? $d->format('F')) : '';

                return [
                    'id' => $rep->id,
                    'ref_no' => $rep->ref_no,
                    'report_date' => $d->format('Y-m-d'),
                    'report_date_formatted' => $d->format('d M Y'),
                    'report_day_name' => $dayUpper,
                    'report_date_short' => $d->format('d')." {$shortMonth} ".$d->format('Y'),
                    'report_date_long' => "{$dayTitle}, ".$d->format('d')." {$longMonth} ".$d->format('Y'),
                    'weather_morning' => $rep->weather_morning,
                    'weather_afternoon' => $rep->weather_afternoon,
                    'progress_percent' => $rep->progress_percent,
                    'status' => $rep->status ?: 'final',
                    'work_summary' => $rep->work_summary,
                    'work_items' => $rep->work_items ?? [],
                    'issues' => $rep->issues,
                    'tomorrow_plan' => $rep->tomorrow_plan,
                    'photos' => $rep->photos ?? [],
                    'creator_name' => $rep->creator?->name ?? 'Admin',
                    'auto_snapshot' => $this->phase2->buildDailyReportAutoSnapshot($project, $d->format('Y-m-d')),
                ];
            })->values()->all();

        // Phase 3: Subcontracts (SPK), Equipment Rentals & Comparative Project Report
        $subcontracts = $canViewFinancials
            ? $project->constructionSubcontracts()
                ->with(['supplier:id,code,name', 'terms.payments.account:id,name', 'progressLogs.creator:id,name', 'payments.term:id,name', 'payments.account:id,name'])
                ->get()
                ->map(fn (ConstructionSubcontract $s): array => [
                    'id' => $s->id,
                    'ref_no' => $s->ref_no,
                    'supplier_id' => $s->supplier_id,
                    'vendor_name' => $s->vendor_name,
                    'contract_type' => $s->contract_type,
                    'payment_type' => $s->payment_type ?: 'termin',
                    'scope_title' => $s->scope_title,
                    'scope_notes' => $s->scope_notes,
                    'contract_value' => (int) $s->contract_value,
                    'retention_percent' => (float) $s->retention_percent,
                    'progress_percent' => (int) $s->progress_percent,
                    'start_date' => $s->start_date->format('Y-m-d'),
                    'start_date_formatted' => $s->start_date->format('d M Y'),
                    'end_date' => $s->end_date?->format('Y-m-d'),
                    'end_date_formatted' => $s->end_date?->format('d M Y'),
                    'payment_schedule_date' => $s->payment_schedule_date?->format('Y-m-d'),
                    'status' => $s->status,
                    'attachments' => is_array($s->attachments) ? array_values($s->attachments) : [],
                    'paid_amount' => $s->paidAmount(),
                    'remaining_amount' => $s->remainingAmount(),
                    'terms' => $s->terms->map(fn ($t): array => [
                        'id' => $t->id,
                        'name' => $t->name,
                        'percentage' => (float) $t->percentage,
                        'amount' => (int) $t->amount,
                        'required_progress_percent' => (int) $t->required_progress_percent,
                        'target_date' => $t->target_date?->format('Y-m-d'),
                        'target_date_formatted' => $t->target_date?->format('d M Y'),
                        'paid_amount' => $t->paidAmount(),
                        'remaining_amount' => $t->remainingAmount(),
                        'status' => $t->computedStatus(),
                        'notes' => $t->notes,
                    ])->values()->all(),
                    'progress_logs' => $s->progressLogs->map(fn ($pl): array => [
                        'id' => $pl->id,
                        'progress_date' => $pl->progress_date->format('Y-m-d'),
                        'progress_date_formatted' => $pl->progress_date->format('d M Y'),
                        'progress_percent' => (int) $pl->progress_percent,
                        'notes' => $pl->notes,
                        'creator_name' => $pl->creator?->name ?? 'Admin',
                    ])->values()->all(),
                    'payments' => $s->payments->map(fn ($sp): array => [
                        'id' => $sp->id,
                        'ref_no' => $sp->ref_no,
                        'term_id' => $sp->term_id,
                        'term_name' => $sp->term?->name ?? 'Termin',
                        'account_name' => $sp->account?->name ?? 'Kas/Bank',
                        'payment_date' => $sp->payment_date->format('Y-m-d'),
                        'payment_date_formatted' => $sp->payment_date->format('d M Y'),
                        'amount' => (int) $sp->amount,
                        'reference_number' => $sp->reference_number,
                        'notes' => $sp->notes,
                        'proof_url' => $sp->proof_url,
                        'proof_urls' => ! empty($sp->proof_urls) ? array_values($sp->proof_urls) : ($sp->proof_url ? [$sp->proof_url] : []),
                    ])->values()->all(),
                ])->values()->all()
            : [];

        $equipmentRentals = $project->constructionEquipmentRentals()
            ->with(['equipment:id,code,name,category', 'supplier:id,code,name', 'account:id,name', 'debt'])
            ->get()
            ->map(fn (ConstructionEquipmentRental $r): array => [
                'id' => $r->id,
                'ref_no' => $r->ref_no,
                'equipment_id' => $r->equipment_id,
                'equipment_code' => $r->equipment?->code,
                'equipment_name' => $r->equipment_name,
                'supplier_id' => $r->supplier_id,
                'vendor_name' => $r->vendor_name,
                'account_name' => $r->account?->name,
                'rental_unit' => $r->rental_unit,
                'quantity' => (float) $r->quantity,
                'duration' => (float) $r->duration,
                'unit_rate' => (int) $r->unit_rate,
                'total_cost' => (int) $r->total_cost,
                'start_date' => $r->start_date->format('Y-m-d'),
                'start_date_formatted' => $r->start_date->format('d M Y'),
                'end_date' => $r->end_date->format('Y-m-d'),
                'end_date_formatted' => $r->end_date->format('d M Y'),
                'returned_at' => $r->returned_at?->format('Y-m-d'),
                'returned_at_formatted' => $r->returned_at?->format('d M Y'),
                'payment_type' => $r->payment_type,
                'payment_status' => $r->paymentStatus(),
                'due_date' => $r->due_date?->format('Y-m-d'),
                'status' => $r->status,
                'notes' => $r->notes,
                'receipt_url' => $r->receipt_url,
            ])->values()->all();

        $masterEquipments = ConstructionEquipment::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get(['id', 'code', 'name', 'category', 'unit', 'default_daily_rate', 'ownership_type'])
            ->values()
            ->all();

        $reportFrom = (string) ($request->query('report_from') ?: $today->copy()->startOfMonth()->format('Y-m-d'));
        $reportTo = (string) ($request->query('report_to') ?: $today->copy()->endOfMonth()->format('Y-m-d'));
        $reportPphRate = (float) ($request->query('pph_rate', 0));
        $projectReport = $canViewFinancials
            ? $this->phase3->buildProjectReportData($project, $reportFrom, $reportTo, $reportPphRate)
            : null;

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
        foreach (array_slice($wagePayrolls, 0, 4) as $wp) {
            $activityFeed->push([
                'tag' => 'PAYROLL',
                'date' => $wp['payment_date'],
                'date_formatted' => $wp['payment_date_formatted'],
                'title' => "Upah Pekerja — {$wp['period_label']} ({$wp['ref_no']})",
                'amount' => $wp['net_paid_total'],
                'tab' => 'payroll',
            ]);
        }
        foreach (array_slice($workerAdvances, 0, 4) as $adv) {
            $activityFeed->push([
                'tag' => 'KASBON',
                'date' => $adv['advance_date'],
                'date_formatted' => $adv['advance_date_formatted'],
                'title' => "Kasbon Pekerja — {$adv['worker_name']} ({$adv['ref_no']})",
                'amount' => $adv['amount'],
                'tab' => 'payroll',
            ]);
        }
        foreach (array_slice($dailyReports, 0, 4) as $rep) {
            $activityFeed->push([
                'tag' => 'LHP',
                'date' => $rep['report_date'],
                'date_formatted' => $rep['report_date_formatted'],
                'title' => "Laporan Harian ({$rep['ref_no']}) — ".Str::limit($rep['work_summary'], 48),
                'amount' => 0,
                'tab' => 'daily-reports',
            ]);
        }
        foreach (array_slice($equipmentRentals, 0, 3) as $eq) {
            $activityFeed->push([
                'tag' => 'EQUIPMENT',
                'date' => $eq['start_date'],
                'date_formatted' => $eq['start_date_formatted'],
                'title' => "Sewa Alat — {$eq['equipment_name']} ({$eq['ref_no']})",
                'amount' => $eq['total_cost'],
                'tab' => 'equipment',
            ]);
        }
        foreach (array_slice($subcontracts, 0, 3) as $sub) {
            foreach (array_slice($sub['payments'], 0, 2) as $sp) {
                $activityFeed->push([
                    'tag' => 'SUBKON',
                    'date' => $sp['payment_date'],
                    'date_formatted' => $sp['payment_date_formatted'],
                    'title' => "Bayar Subkon — {$sub['vendor_name']} ({$sp['ref_no']})",
                    'amount' => $sp['amount'],
                    'tab' => 'subcontractors',
                ]);
            }
        }
        $activityFeed = $activityFeed
            ->sortByDesc('date')
            ->take(10)
            ->map(function (array $item) use ($idMonthsShort): array {
                $shortDate = $item['date_formatted'];
                if (! empty($item['date'])) {
                    try {
                        $cd = Carbon::parse((string) $item['date']);
                        $shortDate = $cd->format('d').' '.($idMonthsShort[(int) $cd->month] ?? $cd->format('M'));
                    } catch (\Throwable) {
                        $shortDate = $item['date_formatted'];
                    }
                }

                return [
                    ...$item,
                    'short_date' => $shortDate,
                ];
            })
            ->values()
            ->all();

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

        $todayWorkersPresent = ConstructionWorkerAttendance::query()
            ->where('project_id', $project->id)
            ->whereDate('attendance_date', $today->format('Y-m-d'))
            ->whereIn('status', ['present', 'half_day'])
            ->count();

        $earliestExpenseDate = ConstructionTransaction::query()
            ->where('project_id', $project->id)
            ->where('type', 'expense')
            ->min('transaction_date');

        $startRef = $earliestExpenseDate
            ? Carbon::parse((string) $earliestExpenseDate)
            : ($project->start_date ?: $project->created_at ?: $today);
        $activeDays = max(1, (int) $startRef->diffInDays($today));
        $activeWeeks = $activeDays / 7;
        $weeklyAvgExpense = $metrics ? round(((int) $metrics['total_expenses']) / $activeWeeks, 2) : 0.0;

        $overviewMeta = [
            'today_workers_present' => $todayWorkersPresent,
            'weekly_avg_expense' => $weeklyAvgExpense,
            'pic_name' => $project->owner?->name,
        ];

        $initialReportId = $request->query('report_id') ? (int) $request->query('report_id') : null;

        return Inertia::render('Construction/Projects/Show', [
            'canViewFinancials' => $canViewFinancials,
            'activeTab' => $activeTab,
            'initialReportId' => $initialReportId,
            'overviewMeta' => $overviewMeta,
            'todayIso' => $today->format('Y-m-d'),
            'project' => [
                'id' => $project->id,
                'project_code' => $project->resolvedProjectCode(),
                'name' => $project->name,
                'client_name' => $project->client_name,
                'client_phone' => $project->client_phone,
                'location' => $project->cleanLocation(),
                'cover_image_url' => $project->cover_image_url,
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
            'clientReceivables' => $clientReceivables,
            'activityFeed' => $activityFeed,
            'accounts' => $accounts,
            'suppliers' => ConstructionSupplier::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category']),
            'materials' => ConstructionMaterial::query()->where('is_active', true)->orderBy('name')->get(['id', 'code', 'name', 'category', 'unit', 'default_price']),
            'categories' => ConstructionTransaction::CATEGORIES,
            'projectWorkers' => $projectWorkers,
            'masterWorkers' => $masterWorkers,
            'workerAttendances' => $workerAttendances,
            'workerAdvances' => $workerAdvances,
            'wagePayrolls' => $wagePayrolls,
            'dailyReports' => $dailyReports,
            'subcontracts' => $subcontracts,
            'equipmentRentals' => $equipmentRentals,
            'masterEquipments' => $masterEquipments,
            'projectReport' => $projectReport,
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
            'status' => ['required', Rule::in(['planning', 'ongoing', 'review', 'retention', 'done_unpaid', 'on_hold', 'done'])],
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
     * Delete a single billing term if it has no recorded client payments.
     */
    public function destroyTerm(Request $request, Project $project, ConstructionClientTerm $term): RedirectResponse
    {
        $this->authorizeProject($request, $project, true);
        abort_unless($term->project_id === $project->id, 404);

        if ($term->payments()->exists()) {
            return redirect()->back()->with(
                'error',
                "Termin \"{$term->name}\" tidak dapat dihapus karena sudah memiliki riwayat pembayaran. Pindahkan pembayaran ke termin lain terlebih dahulu lewat Edit Pembayaran."
            );
        }

        $name = $term->name;
        $term->delete();

        return redirect()->back()->with('success', "Termin \"{$name}\" berhasil dihapus.");
    }

    /**
     * Download official RIM Projects Invoice PDF for a project billing term.
     */
    public function pdfClientTermInvoice(Request $request, Project $project, ConstructionClientTerm $term): HttpResponse
    {
        $this->authorizeProject($request, $project, true);
        abort_unless($term->project_id === $project->id, 404);

        $term->load('payments');
        $office = OfficeSetting::current();
        $bankAccounts = ConstructionAccount::query()
            ->where('is_active', true)
            ->where('account_type', 'bank')
            ->orderBy('code')
            ->get();

        $allTerms = $project->constructionClientTerms()
            ->with('payments')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(function (ConstructionClientTerm $t): array {
                $paid = $t->paidAmount();
                $isPaid = $t->amount > 0 && $paid >= (int) $t->amount;
                $lastPayment = $t->payments->sortByDesc('payment_date')->first();

                return [
                    'id' => $t->id,
                    'name' => $t->name,
                    'amount' => (int) $t->amount,
                    'paid_amount' => $paid,
                    'is_paid' => $isPaid,
                    'last_paid_formatted' => $lastPayment?->payment_date?->format('d-M-Y'),
                ];
            })
            ->values()
            ->all();

        $seq = max(1, (int) $term->sort_order);
        $invoiceNo = sprintf('INV-%s-%02d', $project->resolvedProjectCode(), $seq);
        $paidAmount = $term->paidAmount();
        $remainingAmount = $term->remainingAmount();
        $billedAmount = $remainingAmount > 0 ? $remainingAmount : (int) $term->amount;
        $status = $term->computedStatus();

        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $stampDataUri = $this->resolveBrandAssetDataUri('rim-stamp.png');
        $signatureDataUri = $this->resolveBrandAssetDataUri('rim-signature.png');

        $slug = Str::slug($project->client_name.'-'.$invoiceNo.'-'.$term->name) ?: 'invoice-konstruksi';

        return Pdf::loadView('construction.invoice-pdf', [
            'project' => $project,
            'term' => $term,
            'allTerms' => $allTerms,
            'office' => $office,
            'bankAccounts' => $bankAccounts,
            'invoiceNo' => $invoiceNo,
            'issuedDate' => Carbon::today(),
            'paidAmount' => $paidAmount,
            'remainingAmount' => $remainingAmount,
            'billedAmount' => $billedAmount,
            'status' => $status,
            'logoDataUri' => $logoDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
            'terbilang' => PlanningQuote::terbilang($billedAmount),
        ])
            ->setPaper('a4', 'portrait')
            ->download("Invoice-{$slug}.pdf");
    }

    /**
     * Update an existing client payment and atomically sync its linked bank ledger transaction.
     */
    public function updateClientPayment(Request $request, Project $project, ConstructionClientPayment $payment): RedirectResponse
    {
        $user = $this->authorizeProject($request, $project, true);
        abort_unless($payment->project_id === $project->id, 404);

        $validated = $request->validate([
            'term_id' => ['required', 'exists:construction_client_terms,id'],
            'account_id' => ['required', 'exists:construction_accounts,id'],
            'payment_date' => ['required', 'date'],
            'amount' => ['required', 'integer', 'min:1'],
            'reference_number' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string', 'max:500'],
            'proof' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            'remove_proof' => ['nullable', 'boolean'],
        ]);

        $term = ConstructionClientTerm::query()
            ->where('project_id', $project->id)
            ->findOrFail((int) $validated['term_id']);

        $payload = [
            'term_id' => $term->id,
            'account_id' => (int) $validated['account_id'],
            'payment_date' => $validated['payment_date'],
            'amount' => (int) $validated['amount'],
            'reference_number' => $validated['reference_number'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'remove_proof' => $request->boolean('remove_proof'),
        ];

        if ($request->hasFile('proof')) {
            $payload['proof_url'] = $this->finance->storeUpload($request->file('proof'), 'kwt');
        }

        $updated = $this->finance->updateClientPayment($payment, $payload, $user->id);

        ActivityLog::record(
            action: 'construction_client_payment_updated',
            description: "{$user->name} memperbarui penerimaan {$updated->ref_no} ({$term->name}) Rp ".number_format($updated->amount, 0, ',', '.'),
            reference: $project,
            user: $user,
        );

        return redirect()->back()->with('success', "Penerimaan {$updated->ref_no} berhasil diperbarui dan mutasi bank sudah disinkronkan.");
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
     * Download or inline-preview official RIM Projects Kwitansi PDF for a recorded construction client payment.
     */
    public function pdfClientPaymentReceipt(Request $request, Project $project, ConstructionClientPayment $payment): HttpResponse
    {
        $this->authorizeProject($request, $project, true);
        abort_unless($payment->project_id === $project->id, 404);

        $payment->load(['term', 'account', 'project']);
        $office = OfficeSetting::current();

        $preview = $request->boolean('preview');
        $paperInput = strtolower((string) $request->query('paper', 'a4'));
        $paper = in_array($paperInput, ['a4', 'letter', 'legal'], true) ? $paperInput : 'a4';
        $signedByInput = strtolower((string) $request->query('signed_by', 'rim'));
        $signedBy = in_array($signedByInput, ['rim', 'none'], true) ? $signedByInput : 'rim';

        $logoDataUri = $this->resolveDataUri($office->company_logo_url ?: '/rim-projects-logo.png');
        $stampDataUri = $this->resolveBrandAssetDataUri('rim-stamp.png');
        $signatureDataUri = $this->resolveBrandAssetDataUri('rim-signature.png');

        $slug = Str::slug($project->client_name.'-'.$payment->ref_no) ?: 'kwitansi-konstruksi';
        $rawFilename = (string) $request->query('filename', '');
        $sanitized = trim((string) preg_replace('/[^A-Za-z0-9._-]+/', '-', $rawFilename), '-. ');
        $sanitized = (string) preg_replace('/\.pdf$/i', '', $sanitized);
        $downloadName = ($sanitized !== '' ? $sanitized : "Kwitansi-{$slug}").'.pdf';

        $pdf = Pdf::loadView('construction.receipt-pdf', [
            'project' => $project,
            'payment' => $payment,
            'office' => $office,
            'logoDataUri' => $logoDataUri,
            'stampDataUri' => $stampDataUri,
            'signatureDataUri' => $signatureDataUri,
            'showSignature' => $signedBy !== 'none',
            'terbilang' => PlanningQuote::terbilang((int) $payment->amount),
        ])->setPaper($paper, 'portrait');

        return $preview
            ? $pdf->stream($downloadName)
            : $pdf->download($downloadName);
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

    private function resolveBrandAssetDataUri(string $filename): ?string
    {
        $safeName = basename($filename);
        $path = resource_path("assets/brand/{$safeName}");
        if (! is_file($path)) {
            return null;
        }
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION)) ?: 'png';
        $mime = $ext === 'jpg' || $ext === 'jpeg' ? 'image/jpeg' : 'image/png';

        return "data:{$mime};base64,".base64_encode((string) file_get_contents($path));
    }
}
