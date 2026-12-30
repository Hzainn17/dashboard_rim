<?php

namespace App\Services;

use App\Models\ConstructionClientPayment;
use App\Models\ConstructionDebt;
use App\Models\ConstructionEquipmentRental;
use App\Models\ConstructionMaterialMovement;
use App\Models\ConstructionProjectMaterialImport;
use App\Models\ConstructionPurchase;
use App\Models\ConstructionPurchaseItem;
use App\Models\ConstructionSubcontract;
use App\Models\ConstructionTransaction;
use App\Models\ConstructionWagePayroll;
use App\Models\ConstructionWorkerAdvance;
use App\Models\ConstructionWorkerAttendance;
use App\Models\Project;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class ConstructionCompanyReportService
{
    /**
     * Legacy CSV alias mapping to canonical 20 report slugs.
     *
     * @var array<string, string>
     */
    private const LEGACY_ALIASES = [
        'pnl_projects' => 'laba-rugi-proyek',
        'aging_payables' => 'aging-hutang',
        'aging_receivables' => 'aging-piutang',
        'purchases' => 'laporan-pembelian',
        'payroll' => 'laporan-payroll',
        'subcontracts' => 'subkontraktor',
    ];

    public function __construct(
        public ConstructionFinanceService $finance,
    ) {}

    /**
     * Normalize any report slug or legacy alias to a canonical report ID.
     */
    public function normalizeReportSlug(string $rawType): string
    {
        $slug = strtolower(trim($rawType));
        if (isset(self::LEGACY_ALIASES[$slug])) {
            return self::LEGACY_ALIASES[$slug];
        }

        $allowed = [
            'ringkasan-bisnis',
            'laba-rugi',
            'laba-rugi-proyek',
            'margin-proyek',
            'arus-kas',
            'mutasi-bank',
            'arus-kas-proyek',
            'neraca',
            'pembayaran-klien',
            'aging-piutang',
            'retensi',
            'aging-hutang',
            'laporan-pembelian',
            'laporan-supplier',
            'sewa-alat',
            'stok-opname',
            'laporan-absensi',
            'laporan-payroll',
            'laporan-kasbon',
            'subkontraktor',
        ];

        return in_array($slug, $allowed, true) ? $slug : 'ringkasan-bisnis';
    }

    /**
     * Build the full multi-report payload for the Laporan & Analisis hub and detail views.
     *
     * @param  Collection<int, Project>  $allProjects
     * @param  array{start_date: string, end_date: string, start: Carbon, end: Carbon, pph_rate: float, project_id: int|null}  $filters
     * @return array<string, mixed>
     */
    public function buildReportPayload(Collection $allProjects, array $filters): array
    {
        $startStr = $filters['start_date'];
        $endStr = $filters['end_date'];
        $pphRate = $filters['pph_rate'];
        $projectId = $filters['project_id'] ?? null;
        $today = Carbon::today();

        if ($projectId !== null && ! $allProjects->contains('id', $projectId)) {
            $projectId = null;
        }

        /** @var Collection<int, Project> $scopedProjects */
        $scopedProjects = $projectId !== null
            ? $allProjects->where('id', $projectId)->values()
            : $allProjects->values();
        /** @var list<int> $scopedIds */
        $scopedIds = $scopedProjects->pluck('id')->map(fn ($id): int => (int) $id)->all();

        $daysSpan = max(1, (int) $filters['start']->diffInDays($filters['end']) + 1);
        $prevEnd = $filters['start']->copy()->subDay();
        $prevStart = $prevEnd->copy()->subDays($daysSpan - 1);

        // --- 1. P&L Company ---
        $clientIncomeQuery = ConstructionClientPayment::query()
            ->whereDate('payment_date', '>=', $startStr)
            ->whereDate('payment_date', '<=', $endStr);
        $prevIncomeQuery = ConstructionClientPayment::query()
            ->whereDate('payment_date', '>=', $prevStart->format('Y-m-d'))
            ->whereDate('payment_date', '<=', $prevEnd->format('Y-m-d'));
        $otherIncomeQuery = ConstructionTransaction::query()
            ->where('type', 'income')
            ->where('category', '!=', 'pembayaran_klien')
            ->whereDate('transaction_date', '>=', $startStr)
            ->whereDate('transaction_date', '<=', $endStr);
        $expenseTxQuery = ConstructionTransaction::query()
            ->where('type', 'expense')
            ->whereDate('transaction_date', '>=', $startStr)
            ->whereDate('transaction_date', '<=', $endStr);
        $prevExpenseQuery = ConstructionTransaction::query()
            ->where('type', 'expense')
            ->whereDate('transaction_date', '>=', $prevStart->format('Y-m-d'))
            ->whereDate('transaction_date', '<=', $prevEnd->format('Y-m-d'));

        if ($projectId !== null) {
            $clientIncomeQuery->where('project_id', $projectId);
            $prevIncomeQuery->where('project_id', $projectId);
            $otherIncomeQuery->where('project_id', $projectId);
            $expenseTxQuery->where('project_id', $projectId);
            $prevExpenseQuery->where('project_id', $projectId);
        }

        $periodIncome = (int) $clientIncomeQuery->sum('amount');
        $prevIncome = (int) $prevIncomeQuery->sum('amount');
        $otherIncome = (int) $otherIncomeQuery->sum('amount');
        $totalRevenue = $periodIncome + $otherIncome;

        $expenseTxs = $expenseTxQuery->get();
        $prevExpenseTotal = (int) $prevExpenseQuery->sum('amount');

        $expenseCategories = [
            'pembelian_material' => 0,
            'gaji_upah' => 0,
            'subkon' => 0,
            'sewa_alat' => 0,
            'kasbon' => 0,
            'operasional' => 0,
            'lainnya' => 0,
        ];

        $totalExpense = 0;
        foreach ($expenseTxs as $tx) {
            $amt = (int) $tx->amount;
            $totalExpense += $amt;
            $cat = array_key_exists($tx->category, $expenseCategories) ? $tx->category : 'lainnya';
            $expenseCategories[$cat] += $amt;
        }

        $grossProfit = $totalRevenue - $totalExpense;
        $pphFinalEstimate = (int) round(max(0, $totalRevenue) * ($pphRate / 100));
        $netProfit = $grossProfit - $pphFinalEstimate;
        $prevNetProfit = $prevIncome - $prevExpenseTotal - (int) round(max(0, $prevIncome) * ($pphRate / 100));

        // --- 2. Accounts, Virtual Balances & Per-Project Metrics ---
        $accountBalances = $this->finance->computeAccountBalances();
        $projectVirtualBalances = $accountBalances['project_virtual_balances'];

        $pnlProjects = [];
        $receivablesByProject = [];
        $receivableAgingBuckets = [
            'current_0_30' => 0,
            'days_31_60' => 0,
            'days_61_90' => 0,
            'over_90' => 0,
            'total_receivable' => 0,
        ];
        $receivableAgingItems = [];
        $clientRetentions = [];
        $totalClientRetention = 0;
        $totalClientReceivables = 0;

        foreach ($scopedProjects as $project) {
            $metrics = $this->finance->computeProjectMetrics($project, $projectVirtualBalances);
            $overdueTermsCount = 0;
            $termsRemainingSum = 0;

            foreach ($project->constructionClientTerms as $term) {
                $rem = $term->remainingAmount();
                if ($rem <= 0) {
                    continue;
                }
                $termsRemainingSum += $rem;
                $refDate = $term->target_date ?: $project->due_date ?: $project->start_date ?: $today;
                $isOverdue = $term->target_date !== null && $term->target_date->lt($today);
                if ($isOverdue) {
                    $overdueTermsCount++;
                }
                $ageDays = $refDate ? max(0, (int) $refDate->diffInDays($today, false)) : 0;

                $receivableAgingBuckets['total_receivable'] += $rem;
                if ($ageDays <= 30) {
                    $receivableAgingBuckets['current_0_30'] += $rem;
                } elseif ($ageDays <= 60) {
                    $receivableAgingBuckets['days_31_60'] += $rem;
                } elseif ($ageDays <= 90) {
                    $receivableAgingBuckets['days_61_90'] += $rem;
                } else {
                    $receivableAgingBuckets['over_90'] += $rem;
                }

                $receivableAgingItems[] = [
                    'project_id' => $project->id,
                    'project_code' => $project->resolvedProjectCode(),
                    'project_name' => $project->name,
                    'client_name' => $project->client_name ?: '-',
                    'term_name' => $term->name,
                    'target_date_formatted' => $term->target_date?->translatedFormat('d M Y') ?? '-',
                    'is_overdue' => $isOverdue,
                    'age_days' => $ageDays,
                    'amount' => (int) $term->amount,
                    'paid_amount' => $term->paidAmount(),
                    'remaining_amount' => $rem,
                ];
            }

            $projReceivable = (int) $metrics['client_receivable'];
            $totalClientReceivables += $projReceivable;

            if ($project->constructionClientTerms->isEmpty() && $projReceivable > 0) {
                $refDate = $project->due_date ?: $project->start_date ?: $today;
                $isOverdue = $project->due_date !== null && $project->due_date->lt($today);
                $ageDays = $refDate ? max(0, (int) $refDate->diffInDays($today, false)) : 0;
                $receivableAgingBuckets['total_receivable'] += $projReceivable;
                if ($ageDays <= 30) {
                    $receivableAgingBuckets['current_0_30'] += $projReceivable;
                } elseif ($ageDays <= 60) {
                    $receivableAgingBuckets['days_31_60'] += $projReceivable;
                } elseif ($ageDays <= 90) {
                    $receivableAgingBuckets['days_61_90'] += $projReceivable;
                } else {
                    $receivableAgingBuckets['over_90'] += $projReceivable;
                }
                $receivableAgingItems[] = [
                    'project_id' => $project->id,
                    'project_code' => $project->resolvedProjectCode(),
                    'project_name' => $project->name,
                    'client_name' => $project->client_name ?: '-',
                    'term_name' => 'Sisa Kontrak (Belum Dijadwalkan)',
                    'target_date_formatted' => $project->due_date?->translatedFormat('d M Y') ?? '-',
                    'is_overdue' => $isOverdue,
                    'age_days' => $ageDays,
                    'amount' => (int) $metrics['contract_value'],
                    'paid_amount' => (int) $metrics['client_paid'],
                    'remaining_amount' => $projReceivable,
                ];
            }

            $retPct = (float) $metrics['retention_percent'];
            $retAmt = (int) $metrics['retention_amount'];
            $totalClientRetention += $retAmt;
            if ($retPct > 0 || $retAmt > 0) {
                $clientRetentions[] = [
                    'id' => $project->id,
                    'code' => $project->resolvedProjectCode(),
                    'name' => $project->name,
                    'party_name' => $project->client_name ?: '-',
                    'status' => $project->status,
                    'contract_value' => (int) $metrics['contract_value'],
                    'retention_percent' => $retPct,
                    'retention_amount' => $retAmt,
                    'due_date_formatted' => $project->due_date?->translatedFormat('d M Y') ?? '-',
                ];
            }

            $pnlProjects[] = [
                'id' => $project->id,
                'code' => $project->resolvedProjectCode(),
                'name' => $project->name,
                'client_name' => $project->client_name ?: '-',
                'status' => $project->status,
                'progress_percent' => (int) ($project->progress_percent ?? 0),
                'contract_value' => (int) $metrics['contract_value'],
                'client_paid' => (int) $metrics['client_paid'],
                'client_receivable' => $projReceivable,
                'total_expenses' => (int) $metrics['total_expenses'],
                'unpaid_payables' => (int) $metrics['unpaid_payables'],
                'running_profit' => (int) $metrics['running_profit'],
                'est_margin' => (int) $metrics['est_margin'],
                'margin_pct' => (float) $metrics['est_margin_percent'],
                'health' => $metrics['health'],
            ];

            $receivablesByProject[] = [
                'id' => $project->id,
                'code' => $project->resolvedProjectCode(),
                'name' => $project->name,
                'client_name' => $project->client_name ?: '-',
                'contract_value' => (int) $metrics['contract_value'],
                'client_paid' => (int) $metrics['client_paid'],
                'client_receivable' => $projReceivable,
                'retention_percent' => $retPct,
                'retention_amount' => $retAmt,
                'overdue_terms_count' => $overdueTermsCount,
                'billing_percent' => (float) $metrics['billing_percent'],
            ];
        }

        usort($receivableAgingItems, fn (array $a, array $b): int => $b['age_days'] <=> $a['age_days']);

        // --- 3. Cash & Bank Transactions + Project Cashflows ---
        $txListQuery = ConstructionTransaction::query()
            ->with(['account:id,code,name', 'project:id,name,project_code'])
            ->whereDate('transaction_date', '>=', $startStr)
            ->whereDate('transaction_date', '<=', $endStr)
            ->orderByDesc('transaction_date')
            ->orderByDesc('id');
        if ($projectId !== null) {
            $txListQuery->where('project_id', $projectId);
        }
        $txRowsRaw = $txListQuery->limit(250)->get();

        $transactions = $txRowsRaw->map(fn (ConstructionTransaction $tx): array => [
            'id' => $tx->id,
            'ref_no' => $tx->ref_no,
            'date' => $tx->transaction_date?->format('Y-m-d') ?? '',
            'date_formatted' => $tx->transaction_date?->translatedFormat('d M Y') ?? '-',
            'account_id' => $tx->account_id,
            'account_code' => $tx->account?->code ?? '-',
            'account_name' => $tx->account?->name ?? '-',
            'project_code' => $tx->project?->resolvedProjectCode() ?? 'KANTOR',
            'project_name' => $tx->project?->name ?? 'Perusahaan / Kantor',
            'type' => $tx->type,
            'category' => $tx->category,
            'category_label' => ConstructionTransaction::CATEGORIES[$tx->category] ?? ucfirst($tx->category),
            'amount' => (int) $tx->amount,
            'description' => $tx->description ?: '-',
        ])->values()->all();

        $periodTxByProject = ConstructionTransaction::query()
            ->whereIn('type', ['income', 'expense'])
            ->whereDate('transaction_date', '>=', $startStr)
            ->whereDate('transaction_date', '<=', $endStr)
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->get(['project_id', 'type', 'amount'])
            ->groupBy('project_id');

        $projectCashflows = $scopedProjects->map(function (Project $p) use ($periodTxByProject, $projectVirtualBalances): array {
            $group = $periodTxByProject->get($p->id, collect());
            $inflow = (int) $group->where('type', 'income')->sum('amount');
            $outflow = (int) $group->where('type', 'expense')->sum('amount');

            return [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name ?: '-',
                'inflow' => $inflow,
                'outflow' => $outflow,
                'net' => $inflow - $outflow,
                'virtual_balance' => (int) ($projectVirtualBalances[$p->id] ?? 0),
            ];
        })->values()->all();

        // --- 4. Client Payments in Range ---
        $clientPaymentsQuery = ConstructionClientPayment::query()
            ->with(['project:id,name,project_code,client_name', 'term:id,name', 'account:id,name'])
            ->whereDate('payment_date', '>=', $startStr)
            ->whereDate('payment_date', '<=', $endStr)
            ->orderByDesc('payment_date')
            ->orderByDesc('id');
        if ($projectId !== null) {
            $clientPaymentsQuery->where('project_id', $projectId);
        }
        $clientPayments = $clientPaymentsQuery->limit(250)->get()->map(fn (ConstructionClientPayment $cp): array => [
            'id' => $cp->id,
            'ref_no' => $cp->ref_no,
            'payment_date' => $cp->payment_date?->format('Y-m-d') ?? '',
            'payment_date_formatted' => $cp->payment_date?->translatedFormat('d M Y') ?? '-',
            'project_id' => $cp->project_id,
            'project_code' => $cp->project?->resolvedProjectCode() ?? '-',
            'project_name' => $cp->project?->name ?? '-',
            'client_name' => $cp->project?->client_name ?? '-',
            'term_name' => $cp->term?->name ?? 'Termin',
            'account_name' => $cp->account?->name ?? '-',
            'amount' => (int) $cp->amount,
            'reference_number' => $cp->reference_number ?: '-',
        ])->values()->all();

        // --- 5. Payable Aging & Balance Sheet Liabilities ---
        $unpaidDebtsRaw = ConstructionDebt::query()
            ->with(['project:id,name,project_code'])
            ->where('direction', 'payable')
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->get()
            ->filter(fn (ConstructionDebt $d): bool => $d->remainingAmount() > 0);

        $otherReceivablesTotal = (int) ConstructionDebt::query()
            ->where('direction', 'receivable')
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->get()
            ->sum(fn (ConstructionDebt $d): int => $d->remainingAmount());

        $agingBuckets = [
            'current_0_30' => 0,
            'days_31_60' => 0,
            'days_61_90' => 0,
            'over_90' => 0,
            'total_unpaid' => 0,
        ];
        $payableByCategory = [
            'supplier' => 0,
            'subkon' => 0,
            'sewa_alat' => 0,
            'other' => 0,
        ];
        $unpaidBySupplier = [];
        $unpaidPayablesList = [];

        foreach ($unpaidDebtsRaw->sortBy('due_date') as $debt) {
            $rem = $debt->remainingAmount();
            $agingBuckets['total_unpaid'] += $rem;
            $refDate = $debt->due_date ?: $debt->transaction_date;
            $ageDays = $refDate ? max(0, (int) $refDate->diffInDays($today, false)) : 0;

            if ($ageDays <= 30) {
                $agingBuckets['current_0_30'] += $rem;
            } elseif ($ageDays <= 60) {
                $agingBuckets['days_31_60'] += $rem;
            } elseif ($ageDays <= 90) {
                $agingBuckets['days_61_90'] += $rem;
            } else {
                $agingBuckets['over_90'] += $rem;
            }

            if ($debt->category === 'supplier') {
                $payableByCategory['supplier'] += $rem;
                $supKey = mb_strtolower(trim($debt->counterparty_name ?: ''));
                $unpaidBySupplier[$supKey] = ($unpaidBySupplier[$supKey] ?? 0) + $rem;
            } elseif ($debt->category === 'subkon' || $debt->source_type === 'subcontract') {
                $payableByCategory['subkon'] += $rem;
            } elseif ($debt->category === 'sewa_alat') {
                $payableByCategory['sewa_alat'] += $rem;
            } else {
                $payableByCategory['other'] += $rem;
            }

            $unpaidPayablesList[] = [
                'id' => $debt->id,
                'ref_no' => $debt->ref_no,
                'project_code' => $debt->project?->resolvedProjectCode() ?? 'CMPNY',
                'project_name' => $debt->project?->name ?? 'Perusahaan / Kantor',
                'counterparty_name' => $debt->counterparty_name,
                'category' => $debt->category,
                'due_date_formatted' => $debt->due_date?->translatedFormat('d M Y') ?? '-',
                'is_overdue' => $debt->due_date !== null && $debt->due_date->lt($today),
                'age_days' => $ageDays,
                'total_amount' => (int) $debt->total_amount,
                'remaining_amount' => $rem,
            ];
        }

        // --- 6. Purchases, Suppliers & Equipment ---
        $purchasesInRange = ConstructionPurchase::query()
            ->with(['project:id,name,project_code', 'items', 'debt'])
            ->whereDate('purchase_date', '>=', $startStr)
            ->whereDate('purchase_date', '<=', $endStr)
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->orderByDesc('purchase_date')
            ->orderByDesc('id')
            ->get();

        $purchaseItems = ConstructionPurchaseItem::query()
            ->whereHas('purchase', function ($q) use ($startStr, $endStr, $projectId): void {
                $q->whereDate('purchase_date', '>=', $startStr)
                    ->whereDate('purchase_date', '<=', $endStr);
                if ($projectId !== null) {
                    $q->where('project_id', $projectId);
                }
            })
            ->get();

        $purchasesByCategory = $purchaseItems
            ->groupBy(fn (ConstructionPurchaseItem $i): string => $i->category ?: 'Lainnya')
            ->map(fn (Collection $group, string $cat): array => [
                'category' => $cat,
                'total' => (int) $group->sum('total_price'),
                'items_count' => $group->count(),
            ])
            ->sortByDesc('total')
            ->values()
            ->all();

        $topSuppliers = $purchasesInRange
            ->groupBy(fn (ConstructionPurchase $p): string => $p->supplier_name ?: 'Tanpa Supplier')
            ->map(function (Collection $group, string $name) use ($unpaidBySupplier): array {
                $supKey = mb_strtolower(trim($name));

                return [
                    'supplier_name' => $name,
                    'total' => (int) $group->sum('total_amount'),
                    'invoices_count' => $group->count(),
                    'credit_count' => $group->where('payment_type', 'credit')->count(),
                    'unpaid_amount' => (int) ($unpaidBySupplier[$supKey] ?? 0),
                ];
            })
            ->sortByDesc('total')
            ->values()
            ->all();

        $purchasesList = $purchasesInRange->take(250)->map(fn (ConstructionPurchase $p): array => [
            'id' => $p->id,
            'ref_no' => $p->ref_no,
            'purchase_date' => $p->purchase_date?->format('Y-m-d') ?? '',
            'purchase_date_formatted' => $p->purchase_date?->translatedFormat('d M Y') ?? '-',
            'project_code' => $p->project?->resolvedProjectCode() ?? 'KANTOR',
            'project_name' => $p->project?->name ?? 'Gudang Kantor',
            'supplier_name' => $p->supplier_name ?: 'Tanpa Supplier',
            'invoice_number' => $p->invoice_number ?: '-',
            'payment_type' => $p->payment_type,
            'payment_status' => $p->paymentStatus(),
            'items_count' => $p->items->count(),
            'total_amount' => (int) $p->total_amount,
        ])->values()->all();

        $equipmentRentals = ConstructionEquipmentRental::query()
            ->with(['project:id,name,project_code'])
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->where(function ($q) use ($startStr, $endStr): void {
                $q->where('status', 'active')
                    ->orWhere(function ($sub) use ($startStr, $endStr): void {
                        $sub->whereDate('start_date', '>=', $startStr)
                            ->whereDate('start_date', '<=', $endStr);
                    });
            })
            ->orderByDesc('start_date')
            ->get()
            ->map(fn (ConstructionEquipmentRental $r): array => [
                'id' => $r->id,
                'ref_no' => $r->ref_no,
                'project_code' => $r->project?->resolvedProjectCode() ?? '-',
                'project_name' => $r->project?->name ?? '-',
                'equipment_name' => $r->equipment_name,
                'vendor_name' => $r->vendor_name ?: '-',
                'rental_unit' => $r->rental_unit,
                'quantity' => (float) $r->quantity,
                'duration' => (float) $r->duration,
                'total_cost' => (int) $r->total_cost,
                'start_date_formatted' => $r->start_date?->translatedFormat('d M Y') ?? '-',
                'end_date_formatted' => $r->end_date?->translatedFormat('d M Y') ?? '-',
                'status' => $r->status,
            ])
            ->values()
            ->all();

        // --- 7. Stock & Opname Summary ---
        $stockSummary = $this->computeStockSummary($allProjects, $scopedIds, $projectId);

        // --- 8. Workforce, Attendance, Payroll, Kasbon & Subcontracts ---
        $attendanceRaw = ConstructionWorkerAttendance::query()
            ->with(['project:id,name,project_code', 'worker:id,code,name,role_type'])
            ->whereDate('attendance_date', '>=', $startStr)
            ->whereDate('attendance_date', '<=', $endStr)
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->get();

        $attPresent = 0;
        $attHalf = 0;
        $attAbsent = 0;
        $attOvertime = 0.0;
        $attWage = 0;
        $attByProjectMap = [];
        $attByWorkerMap = [];

        foreach ($attendanceRaw as $att) {
            if ($att->status === 'present') {
                $attPresent++;
            } elseif ($att->status === 'half_day') {
                $attHalf++;
            } elseif (in_array($att->status, ['absent', 'alpha'], true)) {
                $attAbsent++;
            }
            $ot = (float) $att->overtime_hours;
            $wage = (int) $att->total_wage;
            $attOvertime += $ot;
            $attWage += $wage;

            $pid = (int) $att->project_id;
            $pCode = $att->project?->resolvedProjectCode() ?? '-';
            $pName = $att->project?->name ?? '-';
            if (! isset($attByProjectMap[$pid])) {
                $attByProjectMap[$pid] = [
                    'project_id' => $pid,
                    'project_code' => $pCode,
                    'project_name' => $pName,
                    'present_count' => 0,
                    'half_day_count' => 0,
                    'overtime_hours' => 0.0,
                    'total_wage' => 0,
                ];
            }
            if ($att->status === 'present') {
                $attByProjectMap[$pid]['present_count']++;
            } elseif ($att->status === 'half_day') {
                $attByProjectMap[$pid]['half_day_count']++;
            }
            $attByProjectMap[$pid]['overtime_hours'] += $ot;
            $attByProjectMap[$pid]['total_wage'] += $wage;

            $wid = (int) $att->worker_id;
            if (! isset($attByWorkerMap[$wid])) {
                $attByWorkerMap[$wid] = [
                    'worker_id' => $wid,
                    'worker_code' => $att->worker?->code ?? '-',
                    'worker_name' => $att->worker?->name ?? 'Pekerja',
                    'role_type' => $att->worker?->role_type ?? 'tukang',
                    'days_present' => 0,
                    'half_days' => 0,
                    'overtime_hours' => 0.0,
                    'total_wage' => 0,
                    'project_codes_set' => [],
                ];
            }
            if ($att->status === 'present') {
                $attByWorkerMap[$wid]['days_present']++;
            } elseif ($att->status === 'half_day') {
                $attByWorkerMap[$wid]['half_days']++;
            }
            $attByWorkerMap[$wid]['overtime_hours'] += $ot;
            $attByWorkerMap[$wid]['total_wage'] += $wage;
            if ($pCode !== '-') {
                $attByWorkerMap[$wid]['project_codes_set'][$pCode] = true;
            }
        }

        $attendanceByWorker = collect($attByWorkerMap)
            ->map(function (array $row): array {
                $codes = array_keys($row['project_codes_set']);
                unset($row['project_codes_set']);
                $row['overtime_hours'] = round((float) $row['overtime_hours'], 1);
                $row['project_codes'] = implode(', ', $codes);

                return $row;
            })
            ->sortByDesc('total_wage')
            ->take(100)
            ->values()
            ->all();

        $payrollsInRange = ConstructionWagePayroll::query()
            ->with(['project:id,name,project_code'])
            ->whereDate('payment_date', '>=', $startStr)
            ->whereDate('payment_date', '<=', $endStr)
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->get();

        $payrollByProject = $payrollsInRange
            ->groupBy('project_id')
            ->map(function (Collection $group): array {
                /** @var ConstructionWagePayroll $first */
                $first = $group->first();

                return [
                    'project_id' => $first->project_id,
                    'project_code' => $first->project?->resolvedProjectCode() ?? '-',
                    'project_name' => $first->project?->name ?? '-',
                    'runs_count' => $group->count(),
                    'gross_total' => (int) $group->sum('gross_total'),
                    'kasbon_deduction_total' => (int) $group->sum('kasbon_deduction_total'),
                    'net_paid_total' => (int) $group->sum('net_paid_total'),
                ];
            })
            ->sortByDesc('net_paid_total')
            ->values()
            ->all();

        $payrollRuns = $payrollsInRange->take(200)->map(fn (ConstructionWagePayroll $p): array => [
            'id' => $p->id,
            'ref_no' => $p->ref_no,
            'payment_date_formatted' => $p->payment_date?->translatedFormat('d M Y') ?? '-',
            'project_code' => $p->project?->resolvedProjectCode() ?? '-',
            'project_name' => $p->project?->name ?? '-',
            'period_label' => ($p->period_start?->translatedFormat('d M') ?? '-').' – '.($p->period_end?->translatedFormat('d M Y') ?? '-'),
            'gross_total' => (int) $p->gross_total,
            'kasbon_deduction_total' => (int) $p->kasbon_deduction_total,
            'net_paid_total' => (int) $p->net_paid_total,
        ])->values()->all();

        $allAdvancesRaw = ConstructionWorkerAdvance::query()
            ->with(['project:id,name,project_code', 'worker:id,name,code'])
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->orderByDesc('advance_date')
            ->orderByDesc('id')
            ->get();

        $openAdvances = $allAdvancesRaw
            ->filter(fn (ConstructionWorkerAdvance $a): bool => $a->remainingAmount() > 0)
            ->map(fn (ConstructionWorkerAdvance $a): array => [
                'id' => $a->id,
                'ref_no' => $a->ref_no,
                'project_code' => $a->project?->resolvedProjectCode() ?? '-',
                'worker_name' => $a->worker?->name ?? '-',
                'advance_date_formatted' => $a->advance_date?->translatedFormat('d M Y') ?? '-',
                'amount' => (int) $a->amount,
                'repaid_amount' => (int) $a->repaid_amount,
                'remaining_amount' => $a->remainingAmount(),
            ])
            ->values()
            ->all();

        $allAdvances = $allAdvancesRaw->take(100)->map(fn (ConstructionWorkerAdvance $a): array => [
            'id' => $a->id,
            'ref_no' => $a->ref_no,
            'project_code' => $a->project?->resolvedProjectCode() ?? '-',
            'project_name' => $a->project?->name ?? '-',
            'worker_name' => $a->worker?->name ?? '-',
            'advance_date_formatted' => $a->advance_date?->translatedFormat('d M Y') ?? '-',
            'amount' => (int) $a->amount,
            'repaid_amount' => (int) $a->repaid_amount,
            'remaining_amount' => $a->remainingAmount(),
            'status' => $a->remainingAmount() <= 0 ? 'paid' : ((int) $a->repaid_amount > 0 ? 'partial' : 'open'),
        ])->values()->all();

        $totalOpenAdvances = (int) collect($openAdvances)->sum('remaining_amount');

        $subcontractsRaw = ConstructionSubcontract::query()
            ->with(['project:id,name,project_code', 'payments'])
            ->when($projectId !== null, fn ($q) => $q->where('project_id', $projectId))
            ->orderByDesc('id')
            ->get();

        $subcontractRetentions = [];
        $totalSubcontractRetention = 0;

        $subcontracts = $subcontractsRaw->map(function (ConstructionSubcontract $s) use (&$subcontractRetentions, &$totalSubcontractRetention): array {
            $retPct = (float) ($s->retention_percent ?? 0);
            $retAmt = (int) round(((int) $s->contract_value) * ($retPct / 100));
            $totalSubcontractRetention += $retAmt;
            if ($retPct > 0 || $retAmt > 0) {
                $subcontractRetentions[] = [
                    'id' => $s->id,
                    'code' => $s->ref_no,
                    'name' => $s->scope_title,
                    'project_code' => $s->project?->resolvedProjectCode() ?? '-',
                    'party_name' => $s->vendor_name,
                    'status' => $s->status,
                    'contract_value' => (int) $s->contract_value,
                    'retention_percent' => $retPct,
                    'retention_amount' => $retAmt,
                    'due_date_formatted' => $s->end_date?->translatedFormat('d M Y') ?? '-',
                ];
            }

            return [
                'id' => $s->id,
                'ref_no' => $s->ref_no,
                'project_id' => $s->project_id,
                'project_code' => $s->project?->resolvedProjectCode() ?? '-',
                'project_name' => $s->project?->name ?? '-',
                'vendor_name' => $s->vendor_name,
                'scope_title' => $s->scope_title,
                'contract_value' => (int) $s->contract_value,
                'progress_percent' => (int) $s->progress_percent,
                'retention_percent' => $retPct,
                'retention_amount' => $retAmt,
                'paid_total' => $s->paidAmount(),
                'remaining_amount' => $s->remainingAmount(),
                'status' => $s->status,
            ];
        })->values()->all();

        // --- 9. Balance Sheet (Neraca) ---
        $bsBankCash = $projectId === null ? (int) $accountBalances['bank_cash'] : max(0, (int) ($projectVirtualBalances[$projectId] ?? 0));
        $bsPettyCash = $projectId === null ? (int) $accountBalances['petty_cash'] : 0;
        $bsTotalCash = $bsBankCash + $bsPettyCash;
        $bsInventoryValue = (int) $stockSummary['total_estimated_value'];
        $bsTotalAssets = $bsTotalCash + $totalClientReceivables + $otherReceivablesTotal + $totalOpenAdvances + $bsInventoryValue;
        $bsTotalLiabilities = (int) $agingBuckets['total_unpaid'] + $totalSubcontractRetention;

        return [
            'filters' => [
                'start_date' => $startStr,
                'end_date' => $endStr,
                'pph_rate' => $pphRate,
                'project_id' => $projectId,
            ],
            'projects' => $allProjects->map(fn (Project $p): array => [
                'id' => $p->id,
                'code' => $p->resolvedProjectCode(),
                'name' => $p->name,
                'client_name' => $p->client_name ?: '-',
                'status' => $p->status,
            ])->values()->all(),
            'pnlCompany' => [
                'client_income' => $periodIncome,
                'other_income' => $otherIncome,
                'total_revenue' => $totalRevenue,
                'total_expense' => $totalExpense,
                'gross_profit' => $grossProfit,
                'pph_rate' => $pphRate,
                'pph_final_estimate' => $pphFinalEstimate,
                'net_profit' => $netProfit,
                'expense_categories' => collect($expenseCategories)
                    ->map(fn (int $amount, string $key): array => [
                        'key' => $key,
                        'label' => ConstructionTransaction::CATEGORIES[$key] ?? $key,
                        'amount' => $amount,
                    ])
                    ->values()
                    ->all(),
                'previous' => [
                    'revenue' => $prevIncome,
                    'expense' => $prevExpenseTotal,
                    'net_profit' => $prevNetProfit,
                ],
            ],
            'pnlProjects' => $pnlProjects,
            'cashAndBank' => [
                'cashflow12m' => $this->finance->computeCashflow12Months($projectId),
                'total_cash' => (int) $accountBalances['total_cash'],
                'bank_cash' => (int) $accountBalances['bank_cash'],
                'petty_cash' => (int) $accountBalances['petty_cash'],
                'company_virtual_balance' => (int) $accountBalances['company_virtual_balance'],
                'accounts' => $accountBalances['accounts'],
                'transactions' => $transactions,
                'projectCashflows' => $projectCashflows,
            ],
            'balanceSheet' => [
                'assets' => [
                    'bank_cash' => $bsBankCash,
                    'petty_cash' => $bsPettyCash,
                    'total_cash' => $bsTotalCash,
                    'client_receivables' => $totalClientReceivables,
                    'other_receivables' => $otherReceivablesTotal,
                    'worker_advances' => $totalOpenAdvances,
                    'inventory_value' => $bsInventoryValue,
                    'total_assets' => $bsTotalAssets,
                ],
                'liabilities' => [
                    'supplier_payables' => $payableByCategory['supplier'],
                    'subcontract_payables' => $payableByCategory['subkon'],
                    'equipment_payables' => $payableByCategory['sewa_alat'],
                    'other_payables' => $payableByCategory['other'],
                    'total_payables' => (int) $agingBuckets['total_unpaid'],
                    'subcontract_retention' => $totalSubcontractRetention,
                    'total_liabilities' => $bsTotalLiabilities,
                ],
                'equity' => [
                    'net_equity' => $bsTotalAssets - $bsTotalLiabilities,
                    'client_retention_held' => $totalClientRetention,
                ],
            ],
            'receivablesAndPayables' => [
                'receivablesByProject' => $receivablesByProject,
                'clientPayments' => $clientPayments,
                'receivableAging' => [
                    ...$receivableAgingBuckets,
                    'items' => array_slice($receivableAgingItems, 0, 100),
                ],
                'retentions' => [
                    'total_client_retention' => $totalClientRetention,
                    'total_subcontract_retention' => $totalSubcontractRetention,
                    'client_retentions' => $clientRetentions,
                    'subcontract_retentions' => $subcontractRetentions,
                ],
                'payableAging' => $agingBuckets,
                'unpaidPayables' => array_slice($unpaidPayablesList, 0, 100),
            ],
            'purchasesAndEquipment' => [
                'total_purchases' => (int) $purchasesInRange->sum('total_amount'),
                'purchases_count' => $purchasesInRange->count(),
                'purchasesByCategory' => $purchasesByCategory,
                'topSuppliers' => $topSuppliers,
                'purchasesList' => $purchasesList,
                'equipmentRentals' => $equipmentRentals,
                'stockSummary' => $stockSummary,
            ],
            'workforceAndSubcontracts' => [
                'payrollByProject' => $payrollByProject,
                'payrollRuns' => $payrollRuns,
                'total_payroll_net' => (int) $payrollsInRange->sum('net_paid_total'),
                'attendanceSummary' => [
                    'total_records' => $attendanceRaw->count(),
                    'present_count' => $attPresent,
                    'half_day_count' => $attHalf,
                    'absent_count' => $attAbsent,
                    'total_overtime_hours' => round($attOvertime, 1),
                    'total_wage' => $attWage,
                    'by_project' => array_values($attByProjectMap),
                    'by_worker' => $attendanceByWorker,
                ],
                'openAdvances' => $openAdvances,
                'allAdvances' => $allAdvances,
                'total_open_advances' => $totalOpenAdvances,
                'subcontracts' => $subcontracts,
            ],
        ];
    }

    /**
     * Compute stock and movement summary across Gudang Kantor and scoped projects.
     *
     * @param  Collection<int, Project>  $allProjects
     * @param  list<int>  $scopedIds
     * @return array{
     *     total_sku: int,
     *     total_estimated_value: int,
     *     opname_count: int,
     *     transfer_count: int,
     *     stocks: list<array<string, mixed>>,
     *     recent_movements: list<array<string, mixed>>
     * }
     */
    private function computeStockSummary(Collection $allProjects, array $scopedIds, ?int $projectId): array
    {
        $projectMap = $allProjects->keyBy('id');
        $buckets = [];

        $ensureBucket = function (?int $projId, string $name, string $unit, string $category = 'Umum') use (&$buckets, $projectMap): string {
            $locKey = $projId === null ? 'office' : (string) $projId;
            $cleanName = trim($name);
            $cleanUnit = trim($unit) !== '' ? trim($unit) : 'pcs';
            $key = $locKey.'|'.mb_strtolower($cleanName).'|'.mb_strtolower($cleanUnit);

            if (! isset($buckets[$key])) {
                /** @var Project|null $proj */
                $proj = $projId !== null ? $projectMap->get($projId) : null;
                $buckets[$key] = [
                    'key' => $key,
                    'project_id' => $projId,
                    'location_code' => $proj ? $proj->resolvedProjectCode() : 'KANTOR',
                    'location_name' => $proj ? $proj->name : 'Gudang Kantor',
                    'material_name' => $cleanName,
                    'category' => $category !== '' ? $category : 'Umum',
                    'unit' => $cleanUnit,
                    'purchased_qty' => 0.0,
                    'transfer_in_qty' => 0.0,
                    'transfer_out_qty' => 0.0,
                    'opname_delta_qty' => 0.0,
                    'total_spend' => 0,
                ];
            }

            return $key;
        };

        $purchaseItems = ConstructionPurchaseItem::query()
            ->with('purchase:id,project_id')
            ->whereHas('purchase', function ($q) use ($scopedIds, $projectId): void {
                if ($projectId !== null) {
                    $q->where('project_id', $projectId);
                } else {
                    $q->whereNull('project_id');
                    if (! empty($scopedIds)) {
                        $q->orWhereIn('project_id', $scopedIds);
                    }
                }
            })
            ->get();

        foreach ($purchaseItems as $it) {
            $key = $ensureBucket($it->purchase?->project_id, $it->material_name, $it->unit ?: 'pcs', $it->category ?: 'Umum');
            $buckets[$key]['purchased_qty'] += (float) $it->quantity;
            $buckets[$key]['total_spend'] += (int) $it->total_price;
        }

        if (! empty($scopedIds)) {
            $existingKeys = array_keys($buckets);
            $imports = ConstructionProjectMaterialImport::query()
                ->whereIn('project_id', $scopedIds)
                ->get();
            foreach ($imports as $imp) {
                $candidateKey = $imp->project_id.'|'.mb_strtolower(trim($imp->name)).'|'.mb_strtolower(trim($imp->unit ?: 'pcs'));
                if (in_array($candidateKey, $existingKeys, true)) {
                    continue;
                }
                $key = $ensureBucket($imp->project_id, $imp->name, $imp->unit ?: 'pcs', $imp->category ?: 'Umum');
                $buckets[$key]['purchased_qty'] += (float) $imp->quantity;
                $buckets[$key]['total_spend'] += (int) $imp->total_value;
            }
        }

        $movementsRaw = ConstructionMaterialMovement::query()
            ->with(['fromProject:id,name,project_code', 'toProject:id,name,project_code', 'creator:id,name'])
            ->when($projectId !== null, function ($q) use ($projectId): void {
                $q->where('to_project_id', $projectId)->orWhere('from_project_id', $projectId);
            })
            ->orderByDesc('movement_date')
            ->orderByDesc('id')
            ->get();

        foreach ($movementsRaw as $mv) {
            if ($mv->movement_type === ConstructionMaterialMovement::TYPE_TRANSFER) {
                $qty = abs((float) $mv->qty_delta);
                if ($projectId === null || $mv->from_project_id === $projectId) {
                    $fromKey = $ensureBucket($mv->from_project_id, $mv->material_name, $mv->unit, $mv->category ?: 'Umum');
                    $buckets[$fromKey]['transfer_out_qty'] += $qty;
                }
                if ($projectId === null || $mv->to_project_id === $projectId) {
                    $toKey = $ensureBucket($mv->to_project_id, $mv->material_name, $mv->unit, $mv->category ?: 'Umum');
                    $buckets[$toKey]['transfer_in_qty'] += $qty;
                }
            } elseif ($mv->movement_type === ConstructionMaterialMovement::TYPE_OPNAME) {
                if ($projectId === null || $mv->to_project_id === $projectId) {
                    $locKey = $ensureBucket($mv->to_project_id, $mv->material_name, $mv->unit, $mv->category ?: 'Umum');
                    $buckets[$locKey]['opname_delta_qty'] += (float) $mv->qty_delta;
                }
            }
        }

        $stocksAll = collect($buckets)
            ->map(function (array $b): array {
                $purchasedQty = round($b['purchased_qty'], 2);
                $currentQty = round($purchasedQty + $b['transfer_in_qty'] - $b['transfer_out_qty'] + $b['opname_delta_qty'], 2);
                $avgPrice = $purchasedQty > 0 ? (int) round($b['total_spend'] / $purchasedQty) : 0;

                return [
                    'key' => $b['key'],
                    'project_id' => $b['project_id'],
                    'location_code' => $b['location_code'],
                    'location_name' => $b['location_name'],
                    'material_name' => $b['material_name'],
                    'category' => $b['category'],
                    'unit' => $b['unit'],
                    'purchased_qty' => $purchasedQty,
                    'opname_delta_qty' => round($b['opname_delta_qty'], 2),
                    'current_qty' => $currentQty,
                    'avg_unit_price' => $avgPrice,
                    'estimated_value' => (int) round(max(0, $currentQty) * $avgPrice),
                ];
            })
            ->sortByDesc('estimated_value')
            ->values();

        $recentMovements = $movementsRaw->take(100)->map(fn (ConstructionMaterialMovement $m): array => [
            'id' => $m->id,
            'ref_no' => $m->ref_no,
            'movement_type' => $m->movement_type,
            'movement_date_formatted' => $m->movement_date?->translatedFormat('d M Y') ?? '-',
            'material_name' => $m->material_name,
            'unit' => $m->unit ?: 'pcs',
            'from_location_code' => $m->fromProject ? $m->fromProject->resolvedProjectCode() : 'KANTOR',
            'to_location_code' => $m->toProject ? $m->toProject->resolvedProjectCode() : 'KANTOR',
            'system_qty' => (float) $m->system_qty,
            'actual_qty' => (float) $m->actual_qty,
            'qty_delta' => (float) $m->qty_delta,
            'notes' => $m->notes ?: '-',
            'creator_name' => $m->creator?->name ?? 'Admin',
        ])->values()->all();

        return [
            'total_sku' => $stocksAll->count(),
            'total_estimated_value' => (int) $stocksAll->sum('estimated_value'),
            'opname_count' => $movementsRaw->where('movement_type', ConstructionMaterialMovement::TYPE_OPNAME)->count(),
            'transfer_count' => $movementsRaw->where('movement_type', ConstructionMaterialMovement::TYPE_TRANSFER)->count(),
            'stocks' => $stocksAll->take(150)->all(),
            'recent_movements' => $recentMovements,
        ];
    }

    /**
     * Build a structured export table (for both DomPDF & UTF-8 BOM CSV) for any of the 20 report types.
     *
     * @param  array<string, mixed>  $payload
     * @return array{
     *     slug: string,
     *     title: string,
     *     subtitle: string,
     *     default_orientation: 'portrait'|'landscape',
     *     summary_cards: list<array{label: string, value: string}>,
     *     columns: list<array{label: string, align: 'left'|'right'|'center'}>,
     *     rows: list<list<string>>,
     *     totals_row: list<string>|null,
     *     csv_headers: list<string>,
     *     csv_rows: list<list<string|int|float>>
     * }
     */
    public function buildExportTable(string $reportType, array $payload): array
    {
        $slug = $this->normalizeReportSlug($reportType);
        $rp = static fn (int|float $n): string => 'Rp '.number_format((float) $n, 0, ',', '.');
        $qty = static fn (float $n): string => rtrim(rtrim(number_format($n, 2, ',', '.'), '0'), ',');

        $pnl = $payload['pnlCompany'];
        $projects = $payload['pnlProjects'];
        $cash = $payload['cashAndBank'];
        $bs = $payload['balanceSheet'];
        $arAp = $payload['receivablesAndPayables'];
        $pur = $payload['purchasesAndEquipment'];
        $wf = $payload['workforceAndSubcontracts'];

        return match ($slug) {
            'ringkasan-bisnis' => [
                'slug' => $slug,
                'title' => 'RINGKASAN BISNIS PERUSAHAAN',
                'subtitle' => 'Ikhtisar kinerja keuangan, portofolio proyek, kas, dan kewajiban berjalan.',
                'default_orientation' => 'portrait',
                'summary_cards' => [
                    ['label' => 'Total Kontrak', 'value' => $rp(collect($projects)->sum('contract_value'))],
                    ['label' => 'Pendapatan Periode', 'value' => $rp($pnl['total_revenue'])],
                    ['label' => 'Total Kas & Bank', 'value' => $rp($cash['total_cash'])],
                    ['label' => 'Laba Bersih (Est.)', 'value' => $rp($pnl['net_profit'])],
                ],
                'columns' => [
                    ['label' => 'Indikator', 'align' => 'left'],
                    ['label' => 'Keterangan', 'align' => 'left'],
                    ['label' => 'Nilai', 'align' => 'right'],
                ],
                'rows' => [
                    ['Total Nilai Kontrak', count($projects).' proyek aktif/tercatat', $rp(collect($projects)->sum('contract_value'))],
                    ['Pendapatan Periode', 'Pembayaran klien + pendapatan lain', $rp($pnl['total_revenue'])],
                    ['Total Pengeluaran Periode', 'Material, upah, subkon, alat, operasional', $rp($pnl['total_expense'])],
                    ['Laba Kotor Periode', 'Pendapatan dikurangi biaya periode', $rp($pnl['gross_profit'])],
                    ['Est. PPh Final 4(2) ('.$pnl['pph_rate'].'%)', 'Estimasi pajak jasa konstruksi', $rp($pnl['pph_final_estimate'])],
                    ['Laba Bersih Periode', 'Setelah estimasi PPh Final', $rp($pnl['net_profit'])],
                    ['Saldo Kas & Bank', 'Bank + kas kecil operasional', $rp($cash['total_cash'])],
                    ['Piutang Klien', 'Sisa tagihan termin belum diterima', $rp($bs['assets']['client_receivables'])],
                    ['Hutang Usaha', 'Kewajiban supplier, subkon, alat belum lunas', $rp($arAp['payableAging']['total_unpaid'])],
                    ['Nilai Stok Material', $pur['stockSummary']['total_sku'].' SKU tercatat lintas lokasi', $rp($pur['stockSummary']['total_estimated_value'])],
                ],
                'totals_row' => null,
                'csv_headers' => ['Indikator', 'Keterangan', 'Nilai'],
                'csv_rows' => [
                    ['Total Nilai Kontrak', count($projects).' proyek', (int) collect($projects)->sum('contract_value')],
                    ['Pendapatan Periode', 'Pembayaran klien + lain', (int) $pnl['total_revenue']],
                    ['Total Pengeluaran Periode', 'Akumulasi beban periode', (int) $pnl['total_expense']],
                    ['Laba Kotor Periode', 'Sebelum PPh Final', (int) $pnl['gross_profit']],
                    ['Estimasi PPh Final', $pnl['pph_rate'].'%', (int) $pnl['pph_final_estimate']],
                    ['Laba Bersih Periode', 'Setelah PPh Final', (int) $pnl['net_profit']],
                    ['Saldo Kas & Bank', 'Bank + Kas Kecil', (int) $cash['total_cash']],
                    ['Piutang Klien', 'Sisa tagihan klien', (int) $bs['assets']['client_receivables']],
                    ['Hutang Usaha', 'Total kewajiban belum lunas', (int) $arAp['payableAging']['total_unpaid']],
                    ['Nilai Stok Material', $pur['stockSummary']['total_sku'].' SKU', (int) $pur['stockSummary']['total_estimated_value']],
                ],
            ],
            'laba-rugi' => [
                'slug' => $slug,
                'title' => 'LAPORAN LABA RUGI PERUSAHAAN',
                'subtitle' => 'Rincian pendapatan, beban operasional per kategori, PPh Final 4(2), dan laba bersih.',
                'default_orientation' => 'portrait',
                'summary_cards' => [
                    ['label' => 'Pendapatan', 'value' => $rp($pnl['total_revenue'])],
                    ['label' => 'Total Biaya', 'value' => $rp($pnl['total_expense'])],
                    ['label' => 'Est. PPh 4(2)', 'value' => $rp($pnl['pph_final_estimate'])],
                    ['label' => 'Laba Bersih', 'value' => $rp($pnl['net_profit'])],
                ],
                'columns' => [
                    ['label' => 'Kelompok', 'align' => 'left'],
                    ['label' => 'Pos / Kategori', 'align' => 'left'],
                    ['label' => 'Jumlah', 'align' => 'right'],
                    ['label' => 'Porsi Biaya', 'align' => 'right'],
                ],
                'rows' => [
                    ['Pendapatan', 'Pembayaran Termin Klien', $rp($pnl['client_income']), '-'],
                    ['Pendapatan', 'Pendapatan Lainnya', $rp($pnl['other_income']), '-'],
                    ...array_map(function (array $cat) use ($rp, $pnl): array {
                        $pct = $pnl['total_expense'] > 0 ? round(($cat['amount'] / $pnl['total_expense']) * 100, 1).'%' : '0%';

                        return ['Beban', $cat['label'], $rp($cat['amount']), $pct];
                    }, $pnl['expense_categories']),
                    ['Pajak', 'Estimasi PPh Final 4(2) ('.$pnl['pph_rate'].'%)', $rp($pnl['pph_final_estimate']), '-'],
                ],
                'totals_row' => ['Laba Bersih', 'Pendapatan − Beban − PPh Final', $rp($pnl['net_profit']), ''],
                'csv_headers' => ['Kelompok', 'Pos / Kategori', 'Jumlah'],
                'csv_rows' => [
                    ['Pendapatan', 'Pembayaran Termin Klien', (int) $pnl['client_income']],
                    ['Pendapatan', 'Pendapatan Lainnya', (int) $pnl['other_income']],
                    ...array_map(fn (array $cat): array => ['Beban', $cat['label'], (int) $cat['amount']], $pnl['expense_categories']),
                    ['Pajak', 'Estimasi PPh Final 4(2) ('.$pnl['pph_rate'].'%)', (int) $pnl['pph_final_estimate']],
                    ['Ringkasan', 'Laba Bersih', (int) $pnl['net_profit']],
                ],
            ],
            'laba-rugi-proyek' => [
                'slug' => $slug,
                'title' => 'LAPORAN LABA RUGI PER PROYEK',
                'subtitle' => 'Perbandingan nilai kontrak, penerimaan klien, realisasi biaya, dan margin per proyek.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total Kontrak', 'value' => $rp(collect($projects)->sum('contract_value'))],
                    ['label' => 'Termin Masuk', 'value' => $rp(collect($projects)->sum('client_paid'))],
                    ['label' => 'Realisasi Biaya', 'value' => $rp(collect($projects)->sum('total_expenses'))],
                    ['label' => 'Est. Margin', 'value' => $rp(collect($projects)->sum('est_margin'))],
                ],
                'columns' => [
                    ['label' => 'Kode', 'align' => 'left'],
                    ['label' => 'Nama Proyek', 'align' => 'left'],
                    ['label' => 'Klien', 'align' => 'left'],
                    ['label' => 'Status', 'align' => 'center'],
                    ['label' => 'Kontrak', 'align' => 'right'],
                    ['label' => 'Masuk', 'align' => 'right'],
                    ['label' => 'Biaya', 'align' => 'right'],
                    ['label' => 'Hutang', 'align' => 'right'],
                    ['label' => 'Est. Margin', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $p): array => [
                    $p['code'],
                    $p['name'],
                    $p['client_name'],
                    strtoupper($p['status']),
                    $rp($p['contract_value']),
                    $rp($p['client_paid']),
                    $rp($p['total_expenses']),
                    $rp($p['unpaid_payables']),
                    $rp($p['est_margin']).' ('.$p['margin_pct'].'%)',
                ], $projects),
                'totals_row' => [
                    '',
                    'TOTAL',
                    '',
                    '',
                    $rp(collect($projects)->sum('contract_value')),
                    $rp(collect($projects)->sum('client_paid')),
                    $rp(collect($projects)->sum('total_expenses')),
                    $rp(collect($projects)->sum('unpaid_payables')),
                    $rp(collect($projects)->sum('est_margin')),
                ],
                'csv_headers' => ['Kode Proyek', 'Nama Proyek', 'Klien', 'Status', 'Progres (%)', 'Nilai Kontrak', 'Termin Masuk', 'Piutang Klien', 'Biaya Terealisasi', 'Hutang Belum Lunas', 'Est. Margin', 'Margin (%)'],
                'csv_rows' => array_map(fn (array $p): array => [
                    $p['code'], $p['name'], $p['client_name'], $p['status'], $p['progress_percent'],
                    $p['contract_value'], $p['client_paid'], $p['client_receivable'], $p['total_expenses'],
                    $p['unpaid_payables'], $p['est_margin'], $p['margin_pct'],
                ], $projects),
            ],
            'margin-proyek' => [
                'slug' => $slug,
                'title' => 'ANALISIS MARGIN PROYEK',
                'subtitle' => 'Evaluasi persentase margin, progres fisik, dan kesehatan biaya tiap proyek.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total Kontrak', 'value' => $rp(collect($projects)->sum('contract_value'))],
                    ['label' => 'Biaya + Hutang', 'value' => $rp(collect($projects)->sum('total_expenses') + collect($projects)->sum('unpaid_payables'))],
                    ['label' => 'Proyeksi Margin', 'value' => $rp(collect($projects)->sum('est_margin'))],
                    ['label' => 'Rata-Rata Margin', 'value' => (count($projects) > 0 ? round(collect($projects)->avg('margin_pct'), 1) : 0).'%'],
                ],
                'columns' => [
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Progres', 'align' => 'center'],
                    ['label' => 'Kontrak', 'align' => 'right'],
                    ['label' => 'Biaya + Hutang', 'align' => 'right'],
                    ['label' => 'Margin (Rp)', 'align' => 'right'],
                    ['label' => 'Margin (%)', 'align' => 'right'],
                    ['label' => 'Kesehatan', 'align' => 'center'],
                ],
                'rows' => array_map(fn (array $p): array => [
                    $p['code'].' · '.$p['name'],
                    $p['progress_percent'].'%',
                    $rp($p['contract_value']),
                    $rp($p['total_expenses'] + $p['unpaid_payables']),
                    $rp($p['est_margin']),
                    $p['margin_pct'].'%',
                    strtoupper($p['health']),
                ], $projects),
                'totals_row' => null,
                'csv_headers' => ['Kode', 'Nama Proyek', 'Progres (%)', 'Kontrak', 'Biaya + Hutang', 'Est. Margin', 'Margin (%)', 'Kesehatan'],
                'csv_rows' => array_map(fn (array $p): array => [
                    $p['code'], $p['name'], $p['progress_percent'], $p['contract_value'],
                    $p['total_expenses'] + $p['unpaid_payables'], $p['est_margin'], $p['margin_pct'], $p['health'],
                ], $projects),
            ],
            'arus-kas' => [
                'slug' => $slug,
                'title' => 'LAPORAN ARUS KAS (12 BULAN)',
                'subtitle' => 'Aliran kas masuk, kas keluar, dan arus kas bersih bulanan.',
                'default_orientation' => 'portrait',
                'summary_cards' => [
                    ['label' => 'Total Kas Masuk', 'value' => $rp(collect($cash['cashflow12m'])->sum('inflow'))],
                    ['label' => 'Total Kas Keluar', 'value' => $rp(collect($cash['cashflow12m'])->sum('outflow'))],
                    ['label' => 'Arus Kas Bersih', 'value' => $rp(collect($cash['cashflow12m'])->sum('net'))],
                    ['label' => 'Saldo Kas Saat Ini', 'value' => $rp($cash['total_cash'])],
                ],
                'columns' => [
                    ['label' => 'Bulan', 'align' => 'left'],
                    ['label' => 'Kas Masuk', 'align' => 'right'],
                    ['label' => 'Kas Keluar', 'align' => 'right'],
                    ['label' => 'Net Cashflow', 'align' => 'right'],
                    ['label' => 'Status', 'align' => 'center'],
                ],
                'rows' => array_map(fn (array $m): array => [
                    $m['label'], $rp($m['inflow']), $rp($m['outflow']), $rp($m['net']), $m['status'],
                ], $cash['cashflow12m']),
                'totals_row' => [
                    'TOTAL 12 BLN',
                    $rp(collect($cash['cashflow12m'])->sum('inflow')),
                    $rp(collect($cash['cashflow12m'])->sum('outflow')),
                    $rp(collect($cash['cashflow12m'])->sum('net')),
                    '',
                ],
                'csv_headers' => ['Bulan', 'Kas Masuk', 'Kas Keluar', 'Net Cashflow', 'Status'],
                'csv_rows' => array_map(fn (array $m): array => [
                    $m['label'], $m['inflow'], $m['outflow'], $m['net'], $m['status'],
                ], $cash['cashflow12m']),
            ],
            'mutasi-bank' => [
                'slug' => $slug,
                'title' => 'LAPORAN MUTASI REKENING BANK & KAS',
                'subtitle' => 'Rincian transaksi kas masuk, keluar, dan transfer per rekening pada periode terpilih.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total Saldo', 'value' => $rp($cash['total_cash'])],
                    ['label' => 'Saldo Bank', 'value' => $rp($cash['bank_cash'])],
                    ['label' => 'Kas Kecil', 'value' => $rp($cash['petty_cash'])],
                    ['label' => 'Jumlah Mutasi', 'value' => (string) count($cash['transactions'])],
                ],
                'columns' => [
                    ['label' => 'No. Ref', 'align' => 'left'],
                    ['label' => 'Tanggal', 'align' => 'left'],
                    ['label' => 'Rekening', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Kategori', 'align' => 'left'],
                    ['label' => 'Keterangan', 'align' => 'left'],
                    ['label' => 'Nominal', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $t): array => [
                    $t['ref_no'], $t['date_formatted'], $t['account_name'], $t['project_code'],
                    $t['category_label'], $t['description'],
                    ($t['type'] === 'expense' ? '-' : '+').$rp($t['amount']),
                ], $cash['transactions']),
                'totals_row' => null,
                'csv_headers' => ['No Ref', 'Tanggal', 'Rekening', 'Proyek', 'Tipe', 'Kategori', 'Keterangan', 'Nominal'],
                'csv_rows' => array_map(fn (array $t): array => [
                    $t['ref_no'], $t['date'], $t['account_name'], $t['project_code'],
                    $t['type'], $t['category_label'], $t['description'], $t['amount'],
                ], $cash['transactions']),
            ],
            'arus-kas-proyek' => [
                'slug' => $slug,
                'title' => 'LAPORAN ARUS KAS PER PROYEK',
                'subtitle' => 'Perbandingan kas masuk, kas keluar, dan saldo virtual tiap proyek.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Masuk Periode', 'value' => $rp(collect($cash['projectCashflows'])->sum('inflow'))],
                    ['label' => 'Keluar Periode', 'value' => $rp(collect($cash['projectCashflows'])->sum('outflow'))],
                    ['label' => 'Net Periode', 'value' => $rp(collect($cash['projectCashflows'])->sum('net'))],
                    ['label' => 'Dana CMPNY', 'value' => $rp($cash['company_virtual_balance'])],
                ],
                'columns' => [
                    ['label' => 'Kode', 'align' => 'left'],
                    ['label' => 'Nama Proyek', 'align' => 'left'],
                    ['label' => 'Klien', 'align' => 'left'],
                    ['label' => 'Kas Masuk', 'align' => 'right'],
                    ['label' => 'Kas Keluar', 'align' => 'right'],
                    ['label' => 'Net Periode', 'align' => 'right'],
                    ['label' => 'Saldo Virtual', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $pc): array => [
                    $pc['code'], $pc['name'], $pc['client_name'], $rp($pc['inflow']),
                    $rp($pc['outflow']), $rp($pc['net']), $rp($pc['virtual_balance']),
                ], $cash['projectCashflows']),
                'totals_row' => null,
                'csv_headers' => ['Kode Proyek', 'Nama Proyek', 'Klien', 'Kas Masuk', 'Kas Keluar', 'Net Periode', 'Saldo Virtual'],
                'csv_rows' => array_map(fn (array $pc): array => [
                    $pc['code'], $pc['name'], $pc['client_name'], $pc['inflow'], $pc['outflow'], $pc['net'], $pc['virtual_balance'],
                ], $cash['projectCashflows']),
            ],
            'neraca' => [
                'slug' => $slug,
                'title' => 'LAPORAN NERACA (POSISI KEUANGAN)',
                'subtitle' => 'Ringkasan posisi aset, kewajiban, dan ekuitas bersih usaha konstruksi.',
                'default_orientation' => 'portrait',
                'summary_cards' => [
                    ['label' => 'Total Aset', 'value' => $rp($bs['assets']['total_assets'])],
                    ['label' => 'Total Kewajiban', 'value' => $rp($bs['liabilities']['total_liabilities'])],
                    ['label' => 'Ekuitas Bersih', 'value' => $rp($bs['equity']['net_equity'])],
                    ['label' => 'Retensi Klien (Info)', 'value' => $rp($bs['equity']['client_retention_held'])],
                ],
                'columns' => [
                    ['label' => 'Klasifikasi', 'align' => 'left'],
                    ['label' => 'Akun Neraca', 'align' => 'left'],
                    ['label' => 'Saldo', 'align' => 'right'],
                ],
                'rows' => [
                    ['ASET LANCAR', 'Saldo Bank', $rp($bs['assets']['bank_cash'])],
                    ['ASET LANCAR', 'Kas Kecil / Tunai', $rp($bs['assets']['petty_cash'])],
                    ['ASET LANCAR', 'Piutang Klien (Sisa Kontrak)', $rp($bs['assets']['client_receivables'])],
                    ['ASET LANCAR', 'Piutang Lainnya', $rp($bs['assets']['other_receivables'])],
                    ['ASET LANCAR', 'Kasbon Pekerja Aktif', $rp($bs['assets']['worker_advances'])],
                    ['PERSEDIAAN', 'Nilai Stok Material Aktual', $rp($bs['assets']['inventory_value'])],
                    ['KEWAJIBAN', 'Hutang Supplier Material', $rp($bs['liabilities']['supplier_payables'])],
                    ['KEWAJIBAN', 'Hutang Subkontraktor (SPK)', $rp($bs['liabilities']['subcontract_payables'])],
                    ['KEWAJIBAN', 'Hutang Sewa Alat', $rp($bs['liabilities']['equipment_payables'])],
                    ['KEWAJIBAN', 'Hutang Lainnya', $rp($bs['liabilities']['other_payables'])],
                    ['KEWAJIBAN', 'Retensi Subkontraktor Ditahan', $rp($bs['liabilities']['subcontract_retention'])],
                    ['EKUITAS', 'Ekuitas Bersih (Aset − Kewajiban)', $rp($bs['equity']['net_equity'])],
                ],
                'totals_row' => ['TOTAL ASET', '', $rp($bs['assets']['total_assets'])],
                'csv_headers' => ['Klasifikasi', 'Akun Neraca', 'Saldo'],
                'csv_rows' => [
                    ['ASET', 'Saldo Bank', (int) $bs['assets']['bank_cash']],
                    ['ASET', 'Kas Kecil / Tunai', (int) $bs['assets']['petty_cash']],
                    ['ASET', 'Piutang Klien', (int) $bs['assets']['client_receivables']],
                    ['ASET', 'Piutang Lainnya', (int) $bs['assets']['other_receivables']],
                    ['ASET', 'Kasbon Pekerja', (int) $bs['assets']['worker_advances']],
                    ['ASET', 'Nilai Stok Material', (int) $bs['assets']['inventory_value']],
                    ['TOTAL', 'Total Aset', (int) $bs['assets']['total_assets']],
                    ['KEWAJIBAN', 'Hutang Supplier', (int) $bs['liabilities']['supplier_payables']],
                    ['KEWAJIBAN', 'Hutang Subkontraktor', (int) $bs['liabilities']['subcontract_payables']],
                    ['KEWAJIBAN', 'Hutang Sewa Alat', (int) $bs['liabilities']['equipment_payables']],
                    ['KEWAJIBAN', 'Hutang Lainnya', (int) $bs['liabilities']['other_payables']],
                    ['KEWAJIBAN', 'Retensi Subkontraktor', (int) $bs['liabilities']['subcontract_retention']],
                    ['TOTAL', 'Total Kewajiban', (int) $bs['liabilities']['total_liabilities']],
                    ['EKUITAS', 'Ekuitas Bersih', (int) $bs['equity']['net_equity']],
                ],
            ],
            'pembayaran-klien' => [
                'slug' => $slug,
                'title' => 'LAPORAN PEMBAYARAN KLIEN',
                'subtitle' => 'Daftar penerimaan pembayaran termin proyek pada periode terpilih.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total Diterima', 'value' => $rp(collect($arAp['clientPayments'])->sum('amount'))],
                    ['label' => 'Jumlah Kwitansi', 'value' => (string) count($arAp['clientPayments'])],
                    ['label' => 'Total Piutang', 'value' => $rp($arAp['receivableAging']['total_receivable'])],
                    ['label' => 'Jumlah Proyek', 'value' => (string) count($projects)],
                ],
                'columns' => [
                    ['label' => 'No. Kwitansi', 'align' => 'left'],
                    ['label' => 'Tanggal', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Klien', 'align' => 'left'],
                    ['label' => 'Termin', 'align' => 'left'],
                    ['label' => 'Rekening', 'align' => 'left'],
                    ['label' => 'Nominal', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $cp): array => [
                    $cp['ref_no'], $cp['payment_date_formatted'], $cp['project_code'].' · '.$cp['project_name'],
                    $cp['client_name'], $cp['term_name'], $cp['account_name'], $rp($cp['amount']),
                ], $arAp['clientPayments']),
                'totals_row' => ['', '', 'TOTAL PENERIMAAN', '', '', '', $rp(collect($arAp['clientPayments'])->sum('amount'))],
                'csv_headers' => ['No Kwitansi', 'Tanggal', 'Kode Proyek', 'Nama Proyek', 'Klien', 'Termin', 'Rekening', 'Referensi', 'Nominal'],
                'csv_rows' => array_map(fn (array $cp): array => [
                    $cp['ref_no'], $cp['payment_date'], $cp['project_code'], $cp['project_name'],
                    $cp['client_name'], $cp['term_name'], $cp['account_name'], $cp['reference_number'], $cp['amount'],
                ], $arAp['clientPayments']),
            ],
            'aging-piutang' => [
                'slug' => $slug,
                'title' => 'LAPORAN AGING PIUTANG KLIEN',
                'subtitle' => 'Analisis umur piutang termin klien berdasarkan target jatuh tempo.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => '0–30 Hari', 'value' => $rp($arAp['receivableAging']['current_0_30'])],
                    ['label' => '31–60 Hari', 'value' => $rp($arAp['receivableAging']['days_31_60'])],
                    ['label' => '61–90 Hari', 'value' => $rp($arAp['receivableAging']['days_61_90'])],
                    ['label' => '> 90 Hari', 'value' => $rp($arAp['receivableAging']['over_90'])],
                ],
                'columns' => [
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Klien', 'align' => 'left'],
                    ['label' => 'Termin', 'align' => 'left'],
                    ['label' => 'Target', 'align' => 'left'],
                    ['label' => 'Umur (Hr)', 'align' => 'center'],
                    ['label' => 'Nilai Termin', 'align' => 'right'],
                    ['label' => 'Sisa Piutang', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $it): array => [
                    $it['project_code'].' · '.$it['project_name'],
                    $it['client_name'], $it['term_name'], $it['target_date_formatted'],
                    (string) $it['age_days'], $rp($it['amount']), $rp($it['remaining_amount']),
                ], $arAp['receivableAging']['items']),
                'totals_row' => ['', '', 'TOTAL PIUTANG', '', '', '', $rp($arAp['receivableAging']['total_receivable'])],
                'csv_headers' => ['Kode Proyek', 'Nama Proyek', 'Klien', 'Termin', 'Target Tanggal', 'Umur (Hari)', 'Nilai Termin', 'Terbayar', 'Sisa Piutang'],
                'csv_rows' => array_map(fn (array $it): array => [
                    $it['project_code'], $it['project_name'], $it['client_name'], $it['term_name'],
                    $it['target_date_formatted'], $it['age_days'], $it['amount'], $it['paid_amount'], $it['remaining_amount'],
                ], $arAp['receivableAging']['items']),
            ],
            'retensi' => [
                'slug' => $slug,
                'title' => 'LAPORAN RETENSI KLIEN & SUBKONTRAKTOR',
                'subtitle' => 'Rekap dana jaminan pemeliharaan (retensi) dari kontrak klien maupun SPK subkon.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Retensi Klien', 'value' => $rp($arAp['retentions']['total_client_retention'])],
                    ['label' => 'Proyek Beretensi', 'value' => (string) count($arAp['retentions']['client_retentions'])],
                    ['label' => 'Retensi Subkon', 'value' => $rp($arAp['retentions']['total_subcontract_retention'])],
                    ['label' => 'SPK Beretensi', 'value' => (string) count($arAp['retentions']['subcontract_retentions'])],
                ],
                'columns' => [
                    ['label' => 'Jenis', 'align' => 'left'],
                    ['label' => 'Kode / Ref', 'align' => 'left'],
                    ['label' => 'Nama / Lingkup', 'align' => 'left'],
                    ['label' => 'Pihak', 'align' => 'left'],
                    ['label' => 'Kontrak', 'align' => 'right'],
                    ['label' => 'Retensi (%)', 'align' => 'center'],
                    ['label' => 'Nilai Retensi', 'align' => 'right'],
                ],
                'rows' => [
                    ...array_map(fn (array $r): array => [
                        'Klien', $r['code'], $r['name'], $r['party_name'],
                        $rp($r['contract_value']), $r['retention_percent'].'%', $rp($r['retention_amount']),
                    ], $arAp['retentions']['client_retentions']),
                    ...array_map(fn (array $r): array => [
                        'Subkon', $r['code'], $r['name'], $r['party_name'],
                        $rp($r['contract_value']), $r['retention_percent'].'%', $rp($r['retention_amount']),
                    ], $arAp['retentions']['subcontract_retentions']),
                ],
                'totals_row' => null,
                'csv_headers' => ['Jenis', 'Kode/Ref', 'Nama/Lingkup', 'Pihak', 'Nilai Kontrak', 'Retensi (%)', 'Nilai Retensi'],
                'csv_rows' => [
                    ...array_map(fn (array $r): array => ['Klien', $r['code'], $r['name'], $r['party_name'], $r['contract_value'], $r['retention_percent'], $r['retention_amount']], $arAp['retentions']['client_retentions']),
                    ...array_map(fn (array $r): array => ['Subkon', $r['code'], $r['name'], $r['party_name'], $r['contract_value'], $r['retention_percent'], $r['retention_amount']], $arAp['retentions']['subcontract_retentions']),
                ],
            ],
            'aging-hutang' => [
                'slug' => $slug,
                'title' => 'LAPORAN AGING HUTANG USAHA',
                'subtitle' => 'Analisis umur hutang supplier, subkontraktor, dan sewa alat yang belum lunas.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => '0–30 Hari', 'value' => $rp($arAp['payableAging']['current_0_30'])],
                    ['label' => '31–60 Hari', 'value' => $rp($arAp['payableAging']['days_31_60'])],
                    ['label' => '61–90 Hari', 'value' => $rp($arAp['payableAging']['days_61_90'])],
                    ['label' => '> 90 Hari', 'value' => $rp($arAp['payableAging']['over_90'])],
                ],
                'columns' => [
                    ['label' => 'No. Ref', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Supplier / Pihak', 'align' => 'left'],
                    ['label' => 'Kategori', 'align' => 'left'],
                    ['label' => 'Jatuh Tempo', 'align' => 'left'],
                    ['label' => 'Umur (Hr)', 'align' => 'center'],
                    ['label' => 'Sisa Hutang', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $d): array => [
                    $d['ref_no'], $d['project_code'].' · '.$d['project_name'], $d['counterparty_name'],
                    strtoupper($d['category']), $d['due_date_formatted'], (string) $d['age_days'], $rp($d['remaining_amount']),
                ], $arAp['unpaidPayables']),
                'totals_row' => ['', '', 'TOTAL HUTANG', '', '', '', $rp($arAp['payableAging']['total_unpaid'])],
                'csv_headers' => ['No Ref', 'Proyek', 'Supplier / Pihak', 'Kategori', 'Jatuh Tempo', 'Umur (Hari)', 'Total Hutang', 'Sisa Belum Lunas'],
                'csv_rows' => array_map(fn (array $d): array => [
                    $d['ref_no'], $d['project_code'].' - '.$d['project_name'], $d['counterparty_name'],
                    $d['category'], $d['due_date_formatted'], $d['age_days'], $d['total_amount'], $d['remaining_amount'],
                ], $arAp['unpaidPayables']),
            ],
            'laporan-pembelian' => [
                'slug' => $slug,
                'title' => 'LAPORAN PEMBELIAN MATERIAL',
                'subtitle' => 'Seluruh transaksi pembelian material lintas proyek dan gudang kantor.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total Belanja', 'value' => $rp($pur['total_purchases'])],
                    ['label' => 'Jumlah Nota', 'value' => (string) $pur['purchases_count']],
                    ['label' => 'Jumlah Supplier', 'value' => (string) count($pur['topSuppliers'])],
                    ['label' => 'Kategori Material', 'value' => (string) count($pur['purchasesByCategory'])],
                ],
                'columns' => [
                    ['label' => 'No. Ref', 'align' => 'left'],
                    ['label' => 'Tanggal', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Supplier', 'align' => 'left'],
                    ['label' => 'No. Nota', 'align' => 'left'],
                    ['label' => 'Metode', 'align' => 'center'],
                    ['label' => 'Total', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $p): array => [
                    $p['ref_no'], $p['purchase_date_formatted'], $p['project_code'],
                    $p['supplier_name'], $p['invoice_number'], strtoupper($p['payment_type']), $rp($p['total_amount']),
                ], $pur['purchasesList']),
                'totals_row' => ['', '', 'TOTAL PEMBELIAN', '', '', '', $rp($pur['total_purchases'])],
                'csv_headers' => ['No Ref', 'Tanggal', 'Proyek', 'Supplier', 'No Nota', 'Metode', 'Status', 'Total'],
                'csv_rows' => array_map(fn (array $p): array => [
                    $p['ref_no'], $p['purchase_date'], $p['project_code'].' - '.$p['project_name'],
                    $p['supplier_name'], $p['invoice_number'], $p['payment_type'], $p['payment_status'], $p['total_amount'],
                ], $pur['purchasesList']),
            ],
            'laporan-supplier' => [
                'slug' => $slug,
                'title' => 'LAPORAN TRANSAKSI SUPPLIER',
                'subtitle' => 'Peringkat volume belanja, jumlah nota, dan sisa hutang per supplier.',
                'default_orientation' => 'portrait',
                'summary_cards' => [
                    ['label' => 'Total Supplier', 'value' => (string) count($pur['topSuppliers'])],
                    ['label' => 'Total Belanja', 'value' => $rp($pur['total_purchases'])],
                    ['label' => 'Total Nota', 'value' => (string) $pur['purchases_count']],
                    ['label' => 'Hutang Supplier', 'value' => $rp($bs['liabilities']['supplier_payables'])],
                ],
                'columns' => [
                    ['label' => 'Supplier', 'align' => 'left'],
                    ['label' => 'Nota', 'align' => 'center'],
                    ['label' => 'Kredit', 'align' => 'center'],
                    ['label' => 'Total Belanja', 'align' => 'right'],
                    ['label' => 'Sisa Hutang', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $s): array => [
                    $s['supplier_name'], (string) $s['invoices_count'], (string) $s['credit_count'],
                    $rp($s['total']), $rp($s['unpaid_amount']),
                ], $pur['topSuppliers']),
                'totals_row' => null,
                'csv_headers' => ['Supplier', 'Jumlah Nota', 'Nota Kredit', 'Total Belanja', 'Sisa Hutang'],
                'csv_rows' => array_map(fn (array $s): array => [
                    $s['supplier_name'], $s['invoices_count'], $s['credit_count'], $s['total'], $s['unpaid_amount'],
                ], $pur['topSuppliers']),
            ],
            'sewa-alat' => [
                'slug' => $slug,
                'title' => 'LAPORAN SEWA ALAT PROYEK',
                'subtitle' => 'Daftar penyewaan alat, durasi, biaya sewa, dan status pengembalian.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total Rental', 'value' => (string) count($pur['equipmentRentals'])],
                    ['label' => 'Masih Aktif', 'value' => (string) collect($pur['equipmentRentals'])->where('status', 'active')->count()],
                    ['label' => 'Total Biaya', 'value' => $rp(collect($pur['equipmentRentals'])->sum('total_cost'))],
                    ['label' => 'Hutang Sewa', 'value' => $rp($bs['liabilities']['equipment_payables'])],
                ],
                'columns' => [
                    ['label' => 'No. Ref', 'align' => 'left'],
                    ['label' => 'Alat', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Vendor', 'align' => 'left'],
                    ['label' => 'Periode', 'align' => 'left'],
                    ['label' => 'Status', 'align' => 'center'],
                    ['label' => 'Biaya', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $r): array => [
                    $r['ref_no'], $r['equipment_name'], $r['project_code'], $r['vendor_name'],
                    $r['start_date_formatted'].' – '.$r['end_date_formatted'], strtoupper($r['status']), $rp($r['total_cost']),
                ], $pur['equipmentRentals']),
                'totals_row' => ['', '', 'TOTAL BIAYA SEWA', '', '', '', $rp(collect($pur['equipmentRentals'])->sum('total_cost'))],
                'csv_headers' => ['No Ref', 'Alat', 'Proyek', 'Vendor', 'Mulai', 'Selesai', 'Status', 'Total Biaya'],
                'csv_rows' => array_map(fn (array $r): array => [
                    $r['ref_no'], $r['equipment_name'], $r['project_code'].' - '.$r['project_name'],
                    $r['vendor_name'], $r['start_date_formatted'], $r['end_date_formatted'], $r['status'], $r['total_cost'],
                ], $pur['equipmentRentals']),
            ],
            'stok-opname' => [
                'slug' => $slug,
                'title' => 'LAPORAN STOK & OPNAME MATERIAL',
                'subtitle' => 'Posisi stok aktual lintas gudang kantor dan proyek beserta selisih hasil stok opname.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total SKU', 'value' => (string) $pur['stockSummary']['total_sku']],
                    ['label' => 'Estimasi Nilai Stok', 'value' => $rp($pur['stockSummary']['total_estimated_value'])],
                    ['label' => 'Total Opname', 'value' => (string) $pur['stockSummary']['opname_count']],
                    ['label' => 'Total Transfer', 'value' => (string) $pur['stockSummary']['transfer_count']],
                ],
                'columns' => [
                    ['label' => 'Material', 'align' => 'left'],
                    ['label' => 'Lokasi', 'align' => 'left'],
                    ['label' => 'Kategori', 'align' => 'left'],
                    ['label' => 'Masuk', 'align' => 'right'],
                    ['label' => 'Selisih Opname', 'align' => 'right'],
                    ['label' => 'Stok Aktual', 'align' => 'right'],
                    ['label' => 'Estimasi Nilai', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $s): array => [
                    $s['material_name'], $s['location_code'].' · '.$s['location_name'], $s['category'],
                    $qty($s['purchased_qty']).' '.$s['unit'],
                    ($s['opname_delta_qty'] > 0 ? '+' : '').$qty($s['opname_delta_qty']).' '.$s['unit'],
                    $qty($s['current_qty']).' '.$s['unit'],
                    $rp($s['estimated_value']),
                ], $pur['stockSummary']['stocks']),
                'totals_row' => ['', '', 'TOTAL NILAI STOK', '', '', '', $rp($pur['stockSummary']['total_estimated_value'])],
                'csv_headers' => ['Material', 'Kode Lokasi', 'Lokasi', 'Kategori', 'Satuan', 'Qty Masuk', 'Selisih Opname', 'Stok Aktual', 'Estimasi Nilai'],
                'csv_rows' => array_map(fn (array $s): array => [
                    $s['material_name'], $s['location_code'], $s['location_name'], $s['category'], $s['unit'],
                    $s['purchased_qty'], $s['opname_delta_qty'], $s['current_qty'], $s['estimated_value'],
                ], $pur['stockSummary']['stocks']),
            ],
            'laporan-absensi' => [
                'slug' => $slug,
                'title' => 'LAPORAN ABSENSI PEKERJA PROYEK',
                'subtitle' => 'Rekap kehadiran harian, jam lembur, dan estimasi upah tukang lintas proyek.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Hadir Penuh', 'value' => $wf['attendanceSummary']['present_count'].' hari'],
                    ['label' => 'Setengah Hari', 'value' => $wf['attendanceSummary']['half_day_count'].' hari'],
                    ['label' => 'Total Lembur', 'value' => $wf['attendanceSummary']['total_overtime_hours'].' jam'],
                    ['label' => 'Est. Upah Absensi', 'value' => $rp($wf['attendanceSummary']['total_wage'])],
                ],
                'columns' => [
                    ['label' => 'Kode', 'align' => 'left'],
                    ['label' => 'Nama Pekerja', 'align' => 'left'],
                    ['label' => 'Peran', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Hadir', 'align' => 'center'],
                    ['label' => '1/2 Hr', 'align' => 'center'],
                    ['label' => 'Lembur', 'align' => 'center'],
                    ['label' => 'Total Upah', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $w): array => [
                    $w['worker_code'], $w['worker_name'], ucfirst($w['role_type']), $w['project_codes'],
                    (string) $w['days_present'], (string) $w['half_days'], $w['overtime_hours'].' j', $rp($w['total_wage']),
                ], $wf['attendanceSummary']['by_worker']),
                'totals_row' => null,
                'csv_headers' => ['Kode', 'Nama Pekerja', 'Peran', 'Proyek', 'Hadir Penuh', 'Setengah Hari', 'Lembur (Jam)', 'Total Upah'],
                'csv_rows' => array_map(fn (array $w): array => [
                    $w['worker_code'], $w['worker_name'], $w['role_type'], $w['project_codes'],
                    $w['days_present'], $w['half_days'], $w['overtime_hours'], $w['total_wage'],
                ], $wf['attendanceSummary']['by_worker']),
            ],
            'laporan-payroll' => [
                'slug' => $slug,
                'title' => 'LAPORAN PAYROLL UPAH PEKERJA',
                'subtitle' => 'Rekap pencairan upah, potongan kasbon, dan pembayaran bersih pekerja.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Jumlah Payroll', 'value' => (string) count($wf['payrollRuns'])],
                    ['label' => 'Total Bruto', 'value' => $rp(collect($wf['payrollRuns'])->sum('gross_total'))],
                    ['label' => 'Potongan Kasbon', 'value' => $rp(collect($wf['payrollRuns'])->sum('kasbon_deduction_total'))],
                    ['label' => 'Total Netto', 'value' => $rp($wf['total_payroll_net'])],
                ],
                'columns' => [
                    ['label' => 'No. Ref', 'align' => 'left'],
                    ['label' => 'Tgl Bayar', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Periode', 'align' => 'left'],
                    ['label' => 'Bruto', 'align' => 'right'],
                    ['label' => 'Pot. Kasbon', 'align' => 'right'],
                    ['label' => 'Netto', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $p): array => [
                    $p['ref_no'], $p['payment_date_formatted'], $p['project_code'].' · '.$p['project_name'],
                    $p['period_label'], $rp($p['gross_total']), $rp($p['kasbon_deduction_total']), $rp($p['net_paid_total']),
                ], $wf['payrollRuns']),
                'totals_row' => ['', '', 'TOTAL', '', $rp(collect($wf['payrollRuns'])->sum('gross_total')), $rp(collect($wf['payrollRuns'])->sum('kasbon_deduction_total')), $rp($wf['total_payroll_net'])],
                'csv_headers' => ['No Ref', 'Tanggal Bayar', 'Kode Proyek', 'Nama Proyek', 'Periode', 'Total Bruto', 'Potongan Kasbon', 'Total Netto Dibayar'],
                'csv_rows' => array_map(fn (array $p): array => [
                    $p['ref_no'], $p['payment_date_formatted'], $p['project_code'], $p['project_name'],
                    $p['period_label'], $p['gross_total'], $p['kasbon_deduction_total'], $p['net_paid_total'],
                ], $wf['payrollRuns']),
            ],
            'laporan-kasbon' => [
                'slug' => $slug,
                'title' => 'LAPORAN KASBON PEKERJA',
                'subtitle' => 'Monitoring pinjaman/kasbon pekerja, cicilan pengembalian, dan saldo tersisa.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Kasbon Aktif', 'value' => (string) count($wf['openAdvances'])],
                    ['label' => 'Total Dicairkan', 'value' => $rp(collect($wf['allAdvances'])->sum('amount'))],
                    ['label' => 'Sudah Kembali', 'value' => $rp(collect($wf['allAdvances'])->sum('repaid_amount'))],
                    ['label' => 'Sisa Belum Lunas', 'value' => $rp($wf['total_open_advances'])],
                ],
                'columns' => [
                    ['label' => 'No. Ref', 'align' => 'left'],
                    ['label' => 'Tanggal', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Pekerja', 'align' => 'left'],
                    ['label' => 'Jumlah', 'align' => 'right'],
                    ['label' => 'Terbayar', 'align' => 'right'],
                    ['label' => 'Sisa', 'align' => 'right'],
                    ['label' => 'Status', 'align' => 'center'],
                ],
                'rows' => array_map(fn (array $a): array => [
                    $a['ref_no'], $a['advance_date_formatted'], $a['project_code'], $a['worker_name'],
                    $rp($a['amount']), $rp($a['repaid_amount']), $rp($a['remaining_amount']), strtoupper($a['status']),
                ], $wf['allAdvances']),
                'totals_row' => null,
                'csv_headers' => ['No Ref', 'Tanggal', 'Proyek', 'Pekerja', 'Jumlah', 'Terbayar', 'Sisa', 'Status'],
                'csv_rows' => array_map(fn (array $a): array => [
                    $a['ref_no'], $a['advance_date_formatted'], $a['project_code'], $a['worker_name'],
                    $a['amount'], $a['repaid_amount'], $a['remaining_amount'], $a['status'],
                ], $wf['allAdvances']),
            ],
            default => [
                'slug' => 'subkontraktor',
                'title' => 'LAPORAN SUBKONTRAKTOR (SPK)',
                'subtitle' => 'Kontrak kerja borongan/subkontraktor, progres fisik, pembayaran, dan sisa kewajiban.',
                'default_orientation' => 'landscape',
                'summary_cards' => [
                    ['label' => 'Total SPK', 'value' => (string) count($wf['subcontracts'])],
                    ['label' => 'Nilai Kontrak', 'value' => $rp(collect($wf['subcontracts'])->sum('contract_value'))],
                    ['label' => 'Sudah Dibayar', 'value' => $rp(collect($wf['subcontracts'])->sum('paid_total'))],
                    ['label' => 'Sisa Kewajiban', 'value' => $rp(collect($wf['subcontracts'])->sum('remaining_amount'))],
                ],
                'columns' => [
                    ['label' => 'No. SPK', 'align' => 'left'],
                    ['label' => 'Proyek', 'align' => 'left'],
                    ['label' => 'Subkontraktor', 'align' => 'left'],
                    ['label' => 'Lingkup Pekerjaan', 'align' => 'left'],
                    ['label' => 'Progres', 'align' => 'center'],
                    ['label' => 'Kontrak', 'align' => 'right'],
                    ['label' => 'Terbayar', 'align' => 'right'],
                    ['label' => 'Sisa', 'align' => 'right'],
                ],
                'rows' => array_map(fn (array $s): array => [
                    $s['ref_no'], $s['project_code'], $s['vendor_name'], $s['scope_title'],
                    $s['progress_percent'].'%', $rp($s['contract_value']), $rp($s['paid_total']), $rp($s['remaining_amount']),
                ], $wf['subcontracts']),
                'totals_row' => ['', '', 'TOTAL SPK', '', '', $rp(collect($wf['subcontracts'])->sum('contract_value')), $rp(collect($wf['subcontracts'])->sum('paid_total')), $rp(collect($wf['subcontracts'])->sum('remaining_amount'))],
                'csv_headers' => ['No SPK', 'Proyek', 'Subkontraktor', 'Lingkup Pekerjaan', 'Nilai Kontrak', 'Progres (%)', 'Sudah Dibayar', 'Sisa', 'Status'],
                'csv_rows' => array_map(fn (array $s): array => [
                    $s['ref_no'], $s['project_code'].' - '.$s['project_name'], $s['vendor_name'], $s['scope_title'],
                    $s['contract_value'], $s['progress_percent'], $s['paid_total'], $s['remaining_amount'], $s['status'],
                ], $wf['subcontracts']),
            ],
        };
    }
}
